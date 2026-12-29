import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export type DispatchCategory = 'ACADEMIC' | 'FEE' | 'ADMISSION' | 'SECURITY' | 'SYSTEM' | 'GENERAL' | 'MARKETING';
export type DispatchPriority = 'NORMAL' | 'IMPORTANT' | 'EMERGENCY';

const CHANNEL_COST_PAISE: Record<string, number> = {
  IN_APP: 0,
  PUSH: 0,
  EMAIL: 2,
  WHATSAPP: 78,
  SMS: 20,
};

function maskRecipient(val: string): string {
  if (!val) return '***';
  if (val.includes('@')) {
    const [u, d] = val.split('@');
    return `${u.slice(0, 2)}***@${d}`;
  }
  return `***${val.slice(-4)}`;
}

function currentMonthKey(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

@Injectable()
export class CommunicationEngineService {
  constructor(private prisma: PrismaService) {}

  async dispatch(params: {
    institutionId: string;
    userId: string;
    category: DispatchCategory;
    title: string;
    body: string;
    actionUrl?: string;
    priority?: DispatchPriority;
    idempotencyKey?: string;
    requestedChannels?: string[];
  }) {
    const { institutionId, userId, category, title, body, actionUrl } = params;
    const priority: DispatchPriority = params.priority ?? 'NORMAL';
    const idempotencyKey = params.idempotencyKey || `${userId}:${category}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`;

    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const [user, contact, budget] = await Promise.all([
        tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true } }),
        tx.userContactProfile.findUnique({ where: { institutionId_userId: { institutionId, userId } } }),
        tx.communicationBudget.findUnique({
          where: { institutionId_departmentCode_monthKey: { institutionId, departmentCode: 'ALL', monthKey: currentMonthKey() } },
        }),
      ]);
      if (!user) throw new NotFoundException('Recipient user not found');

      if (category === 'MARKETING' && contact && !contact.marketingConsent) {
        return { skipped: true, reason: 'MARKETING_OPT_OUT' };
      }

      // Always check idempotency first to prevent duplicate sends
      const existingDup = await tx.communicationDeliveryLog.findUnique({
        where: { institutionId_idempotencyKey: { institutionId, idempotencyKey: `${idempotencyKey}:IN_APP` } },
      });
      if (existingDup) {
        return { deduplicated: true, logId: existingDup.id };
      }

      // Evaluate cost-efficient priority: IN_APP -> PUSH -> EMAIL -> WHATSAPP -> SMS
      const channelPriority = budget?.channelPriority?.length
        ? budget.channelPriority
        : ['IN_APP', 'PUSH', 'EMAIL', 'WHATSAPP', 'SMS'];

      const selectedChannels = params.requestedChannels?.length
        ? channelPriority.filter((ch) => params.requestedChannels?.includes(ch))
        : priority === 'EMERGENCY'
          ? ['IN_APP', 'EMAIL']
          : ['IN_APP'];

      if (selectedChannels.length === 0) selectedChannels.push('IN_APP');

      let notificationId: string | null = null;
      if (selectedChannels.includes('IN_APP')) {
        const notif = await tx.notification.create({
          data: {
            institutionId,
            userId,
            category,
            priority,
            title,
            body,
            actionUrl: actionUrl ?? null,
          },
        });
        notificationId = notif.id;
      }

      const monthKey = currentMonthKey();
      const budgetRow =
        budget ??
        (await tx.communicationBudget.create({
          data: { institutionId, departmentCode: 'ALL', monthKey, monthlyLimitInr: 10000, spentInrEst: 0 },
        }));

      const logs: Array<{ id: string; channel: string; status: string }> = [];
      for (const ch of selectedChannels) {
        const estPaise = CHANNEL_COST_PAISE[ch] ?? 0;
        const estInr = estPaise / 100;
        const overBudget = ch !== 'IN_APP' && budgetRow.spentInrEst + estInr > budgetRow.monthlyLimitInr;
        const providerConfigured =
          ch === 'IN_APP' ||
          (ch === 'EMAIL' && Boolean(process.env.SMTP_HOST)) ||
          (ch === 'SMS' && Boolean(process.env.SMS_API_KEY)) ||
          (ch === 'WHATSAPP' && Boolean(process.env.WHATSAPP_API_TOKEN)) ||
          (ch === 'PUSH' && Boolean(process.env.FCM_PROJECT_ID));

        const status =
          ch === 'IN_APP'
            ? 'DELIVERED'
            : overBudget
              ? 'CANCELLED'
              : providerConfigured
                ? 'QUEUED'
                : 'QUEUED';

        const recipientRaw =
          ch === 'SMS'
            ? contact?.smsNumber || contact?.mobileNumber || user.email
            : ch === 'WHATSAPP'
              ? contact?.whatsappNumber || contact?.mobileNumber || user.email
              : contact?.primaryEmail || user.email;

        const log = await tx.communicationDeliveryLog.create({
          data: {
            institutionId,
            userId,
            category,
            channel: ch,
            recipientMasked: maskRecipient(recipientRaw),
            idempotencyKey: `${idempotencyKey}:${ch}`,
            status,
            provider: ch === 'IN_APP' ? 'INTERNAL_DB' : providerConfigured ? `${ch}_ADAPTER` : 'SANDBOX_QUEUE',
            costPaiseEst: overBudget ? 0 : estPaise,
            errorReason: overBudget
              ? 'Monthly communication budget reached'
              : !providerConfigured && ch !== 'IN_APP'
                ? 'Awaiting external provider credentials (pending)'
                : null,
            sentAt: ch === 'IN_APP' ? new Date() : null,
          },
        });
        logs.push({ id: log.id, channel: ch, status: log.status });

        if (!overBudget && estPaise > 0) {
          await tx.communicationBudget.update({
            where: { id: budgetRow.id },
            data: { spentInrEst: { increment: estInr } },
          });
        }
      }

      return { notificationId, logs };
    });
  }

  async listInbox(
    institutionId: string,
    userId: string,
    filters: { category?: string; unreadOnly?: boolean; archived?: boolean; q?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const where: Prisma.NotificationWhereInput = {
        institutionId,
        userId,
        archived: filters.archived ?? false,
        ...(filters.category && filters.category !== 'ALL' ? { category: filters.category } : {}),
        ...(filters.unreadOnly ? { read: false } : {}),
        ...(filters.q
          ? {
              OR: [
                { title: { contains: filters.q, mode: 'insensitive' } },
                { body: { contains: filters.q, mode: 'insensitive' } },
              ],
            }
          : {}),
      };
      const [items, unreadCount] = await Promise.all([
        tx.notification.findMany({ where, orderBy: { createdAt: 'desc' }, take: 80 }),
        tx.notification.count({ where: { institutionId, userId, read: false, archived: false } }),
      ]);
      return { items, unreadCount };
    });
  }

  async markRead(institutionId: string, userId: string, id: string, read = true) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const existing = await tx.notification.findFirst({ where: { id, institutionId, userId } });
      if (!existing) throw new NotFoundException('Notification not found');
      return tx.notification.update({ where: { id }, data: { read } });
    });
  }

  async archiveNotification(institutionId: string, userId: string, id: string, archived = true) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const existing = await tx.notification.findFirst({ where: { id, institutionId, userId } });
      if (!existing) throw new NotFoundException('Notification not found');
      return tx.notification.update({ where: { id }, data: { archived, read: true } });
    });
  }

  async markAllRead(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const res = await tx.notification.updateMany({
        where: { institutionId, userId, read: false, archived: false },
        data: { read: true },
      });
      return { updated: res.count };
    });
  }

  async getContactProfile(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
      const existing = await tx.userContactProfile.findUnique({
        where: { institutionId_userId: { institutionId, userId } },
      });
      return (
        existing ?? {
          institutionId,
          userId,
          primaryEmail: user?.email ?? '',
          alternativeEmail: '',
          countryCode: '+91',
          mobileNumber: '',
          smsNumber: '',
          whatsappNumber: '',
          sameAsMobile: true,
          emailVerified: true,
          mobileVerified: false,
          preferredLang: 'en',
          preferredChannel: 'IN_APP',
          transactionalConsent: true,
          marketingConsent: false,
          quietHoursStart: '22:00',
          quietHoursEnd: '07:00',
          emergencyOverride: true,
        }
      );
    });
  }

  async updateContactProfile(
    institutionId: string,
    userId: string,
    dto: {
      alternativeEmail?: string;
      countryCode?: string;
      mobileNumber?: string;
      smsNumber?: string;
      whatsappNumber?: string;
      sameAsMobile?: boolean;
      preferredLang?: string;
      preferredChannel?: string;
      transactionalConsent?: boolean;
      marketingConsent?: boolean;
      quietHoursStart?: string;
      quietHoursEnd?: string;
      emergencyOverride?: boolean;
    },
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { email: true } });
      if (!user) throw new NotFoundException('User not found');

      const mobile = dto.mobileNumber?.trim() || null;
      const sameAsMobile = dto.sameAsMobile ?? true;
      const smsNumber = sameAsMobile ? mobile : dto.smsNumber?.trim() || null;
      const whatsappNumber = sameAsMobile ? mobile : dto.whatsappNumber?.trim() || null;

      const row = await tx.userContactProfile.upsert({
        where: { institutionId_userId: { institutionId, userId } },
        update: {
          alternativeEmail: dto.alternativeEmail?.trim() || null,
          countryCode: dto.countryCode || '+91',
          mobileNumber: mobile,
          smsNumber,
          whatsappNumber,
          sameAsMobile,
          preferredLang: dto.preferredLang || 'en',
          preferredChannel: dto.preferredChannel || 'IN_APP',
          transactionalConsent: dto.transactionalConsent ?? true,
          marketingConsent: dto.marketingConsent ?? false,
          quietHoursStart: dto.quietHoursStart || null,
          quietHoursEnd: dto.quietHoursEnd || null,
          emergencyOverride: dto.emergencyOverride ?? true,
        },
        create: {
          institutionId,
          userId,
          primaryEmail: user.email,
          alternativeEmail: dto.alternativeEmail?.trim() || null,
          countryCode: dto.countryCode || '+91',
          mobileNumber: mobile,
          smsNumber,
          whatsappNumber,
          sameAsMobile,
          preferredLang: dto.preferredLang || 'en',
          preferredChannel: dto.preferredChannel || 'IN_APP',
          transactionalConsent: dto.transactionalConsent ?? true,
          marketingConsent: dto.marketingConsent ?? false,
          quietHoursStart: dto.quietHoursStart || null,
          quietHoursEnd: dto.quietHoursEnd || null,
          emergencyOverride: dto.emergencyOverride ?? true,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: userId,
          action: 'CONTACT_PROFILE_UPDATED',
          entity: 'UserContactProfile',
          entityId: row.id,
          metadata: { preferredChannel: row.preferredChannel, marketingConsent: row.marketingConsent },
        },
      });
      return row;
    });
  }

  async getAdminOverview(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const monthKey = currentMonthKey();
      const [templates, logs, budgets] = await Promise.all([
        tx.communicationTemplate.findMany({ where: { institutionId }, orderBy: { code: 'asc' } }),
        tx.communicationDeliveryLog.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' }, take: 50 }),
        tx.communicationBudget.findMany({ where: { institutionId, monthKey } }),
      ]);
      const providers = [
        { key: 'IN_APP', name: 'In-App Notifications & Inbox', configured: true, status: 'LIVE_LOCAL', unitCostInr: 0 },
        { key: 'PUSH', name: 'FCM / APNs Mobile Push', configured: Boolean(process.env.FCM_PROJECT_ID), status: process.env.FCM_PROJECT_ID ? 'CONFIGURED' : 'MISSING_CREDENTIALS', unitCostInr: 0 },
        { key: 'EMAIL', name: 'Institutional SMTP / SES', configured: Boolean(process.env.SMTP_HOST), status: process.env.SMTP_HOST ? 'CONFIGURED' : 'MISSING_CREDENTIALS', unitCostInr: 0.02 },
        { key: 'WHATSAPP', name: 'Official WhatsApp Business', configured: Boolean(process.env.WHATSAPP_API_TOKEN), status: process.env.WHATSAPP_API_TOKEN ? 'CONFIGURED' : 'MISSING_CREDENTIALS', unitCostInr: 0.78 },
        { key: 'SMS', name: 'Indian DLT Enterprise SMS', configured: Boolean(process.env.SMS_API_KEY), status: process.env.SMS_API_KEY ? 'CONFIGURED' : 'MISSING_CREDENTIALS', unitCostInr: 0.2 },
      ];
      return { templates, logs, budgets, providers, monthKey };
    });
  }

  async upsertBudget(
    institutionId: string,
    actorId: string,
    dto: { departmentCode?: string; monthlyLimitInr: number; channelPriority?: string[] },
  ) {
    if (dto.monthlyLimitInr < 0) throw new BadRequestException('Budget limit cannot be negative');
    const departmentCode = dto.departmentCode?.trim() || 'ALL';
    const monthKey = currentMonthKey();
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const budget = await tx.communicationBudget.upsert({
        where: { institutionId_departmentCode_monthKey: { institutionId, departmentCode, monthKey } },
        update: {
          monthlyLimitInr: dto.monthlyLimitInr,
          ...(dto.channelPriority?.length ? { channelPriority: dto.channelPriority } : {}),
        },
        create: {
          institutionId,
          departmentCode,
          monthKey,
          monthlyLimitInr: dto.monthlyLimitInr,
          channelPriority: dto.channelPriority?.length ? dto.channelPriority : ['IN_APP', 'PUSH', 'EMAIL', 'WHATSAPP', 'SMS'],
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'COMM_BUDGET_UPDATED',
          entity: 'CommunicationBudget',
          entityId: budget.id,
          metadata: { departmentCode, monthlyLimitInr: dto.monthlyLimitInr },
        },
      });
      return budget;
    });
  }

  async upsertTemplate(
    institutionId: string,
    actorId: string,
    dto: { code: string; category: string; channel: string; subject: string; bodyTemplate: string; providerTemplateId?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const tpl = await tx.communicationTemplate.upsert({
        where: { institutionId_code: { institutionId, code: dto.code.trim().toUpperCase() } },
        update: {
          category: dto.category,
          channel: dto.channel,
          subject: dto.subject,
          bodyTemplate: dto.bodyTemplate,
          providerTemplateId: dto.providerTemplateId ?? null,
        },
        create: {
          institutionId,
          code: dto.code.trim().toUpperCase(),
          category: dto.category,
          channel: dto.channel,
          subject: dto.subject,
          bodyTemplate: dto.bodyTemplate,
          providerTemplateId: dto.providerTemplateId ?? null,
          approvalStatus: dto.channel === 'IN_APP' ? 'APPROVED' : 'PENDING_PROVIDER_APPROVAL',
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'COMM_TEMPLATE_SAVED',
          entity: 'CommunicationTemplate',
          entityId: tpl.id,
          metadata: { code: tpl.code, channel: tpl.channel },
        },
      });
      return tpl;
    });
  }
}
