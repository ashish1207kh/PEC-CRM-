import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import * as dns from 'node:dns/promises';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Prisma } from '@prisma/client';
import { JwtPayload, Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { provision } from '../auth/provision';
import { RedisService } from '../common/redis/redis.service';
import {
  ALL_ENTITLEMENT_MODULES,
  ALWAYS_ENABLED_CORE_MODULES,
  buildForecastTrajectory,
  computeRecommendedPricePaise,
  DEFAULT_ADDONS,
  DEFAULT_PLAN_BLUEPRINTS,
  DEFAULT_PROVIDER_COSTS,
} from './saas-catalog';

const LIFECYCLE_SET = new Set(['DRAFT', 'ONBOARDING', 'TRIAL', 'ACTIVE', 'GRACE_PERIOD', 'SUSPENDED', 'ARCHIVED']);
const ACCESS_POLICY_SET = new Set(['FULL', 'RESTRICTED', 'READ_ONLY', 'BILLING_ONLY', 'SUSPENDED']);
const BILLING_CYCLES = new Set(['MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'ANNUAL', 'MULTI_YEAR', 'CUSTOM']);
const SUBSCRIPTION_STATES = new Set(['DRAFT', 'TRIALING', 'ACTIVE', 'PAST_DUE', 'GRACE_PERIOD', 'SUSPENDED', 'CANCELLED', 'EXPIRED']);

@Injectable()
export class SaasService {
  constructor(
    private prisma: PrismaService,
    private redis: RedisService,
  ) {}

  assertPlatformOwner(user: JwtPayload) {
    if (user.role !== Role.PLATFORM_OWNER) {
      throw new ForbiddenException('Platform Owner access required');
    }
    const configuredOwner = process.env.CAMPUSONE_OWNER_ID?.trim();
    if (configuredOwner && user.sub !== configuredOwner) {
      throw new ForbiddenException('Platform Owner identity mismatch (CAMPUSONE_OWNER_ID)');
    }
  }

  private getVaultDir(): string {
    const dir = process.env.STORAGE_VAULT_DIR?.trim() || path.resolve(process.cwd(), 'storage_vault');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  private getFinancialYear(d = new Date()): string {
    const yr = d.getFullYear();
    const start = d.getMonth() >= 3 ? yr : yr - 1;
    return `FY${String(start).slice(-2)}${String(start + 1).slice(-2)}`;
  }

  private currentPeriodMonth(d = new Date()): string {
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
  }

  async ensureBaselineCatalog() {
    const companyCount = await this.prisma.platformCompany.count();
    if (companyCount === 0) {
      await this.prisma.platformCompany.create({
        data: {
          legalName: 'Campusone Institutional Systems (Draft Profile — Confirm Legal Registration)',
          brandName: 'Campusone',
          registeredAddress: 'Chennai, Tamil Nadu, India (Update in Platform Settings)',
          defaultGstBps: 1800,
          targetMarginBps: 8000,
          supportEmail: 'support@campusone.local',
          salesEmail: 'sales@campusone.local',
        },
      });
    }

    const planCount = await this.prisma.subscriptionPlan.count();
    if (planCount === 0) {
      for (const bp of DEFAULT_PLAN_BLUEPRINTS) {
        const plan = await this.prisma.subscriptionPlan.create({
          data: {
            code: bp.code,
            name: bp.name,
            description: bp.description,
            monthlyPricePaise: bp.monthlyPricePaise,
            annualPricePaise: bp.annualPricePaise,
            perStudentPaise: bp.perStudentPaise,
            studentLimit: bp.studentLimit,
            staffLimit: bp.staffLimit,
            storageQuotaGb: bp.storageQuotaGb,
            apiMonthlyLimit: bp.apiMonthlyLimit,
            aiMonthlyQueries: bp.aiMonthlyQueries,
            emailAllowance: bp.emailAllowance,
            smsAllowance: bp.smsAllowance,
            whatsappAllowance: bp.whatsappAllowance,
            customDomainAllowed: bp.customDomainAllowed,
            trialDays: bp.trialDays,
            gracePeriodDays: bp.gracePeriodDays,
            supportPriority: bp.supportPriority,
            isPublished: false,
            status: 'DRAFT',
          },
        });
        await this.prisma.subscriptionPlanVersion.create({
          data: {
            planId: plan.id,
            versionNumber: 1,
            monthlyPricePaise: bp.monthlyPricePaise,
            annualPricePaise: bp.annualPricePaise,
            perStudentPaise: bp.perStudentPaise,
            termsSnapshotJson: bp as unknown as object,
          },
        });
        await this.prisma.planEntitlement.createMany({
          data: ALL_ENTITLEMENT_MODULES.map((m) => ({
            planId: plan.id,
            moduleKey: m,
            enabled: bp.modules.includes(m),
          })),
        });
      }
    }

    if ((await this.prisma.saaSAddOn.count()) === 0) {
      await this.prisma.saaSAddOn.createMany({ data: DEFAULT_ADDONS });
    }

    if ((await this.prisma.providerCostRate.count()) === 0) {
      await this.prisma.providerCostRate.createMany({ data: DEFAULT_PROVIDER_COSTS });
    }
  }

  // ---------- CENTRALIZED GUARD & TENANT ENTITLEMENTS ----------

  async evaluateModuleAccess(institutionId: string, moduleKey: string): Promise<{ allowed: boolean; reason?: string }> {
    const cleanMod = moduleKey.trim().toLowerCase();
    if (ALWAYS_ENABLED_CORE_MODULES.has(cleanMod)) {
      return { allowed: true };
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const [inst, sub, ent] = await Promise.all([
        tx.institution.findUnique({ where: { id: institutionId }, select: { isActive: true, lifecycleStatus: true, accessPolicy: true } }),
        tx.tenantSubscription.findUnique({ where: { institutionId }, select: { status: true } }),
        tx.tenantEntitlement.findUnique({ where: { institutionId_moduleKey: { institutionId, moduleKey: cleanMod } }, select: { enabled: true } }),
      ]);

      if (!inst || !inst.isActive || inst.lifecycleStatus === 'SUSPENDED' || inst.accessPolicy === 'SUSPENDED') {
        return {
          allowed: false,
          reason: "Your institution's subscription requires attention. Please contact your college administrator.",
        };
      }

      if (sub && ['SUSPENDED', 'CANCELLED', 'EXPIRED'].includes(sub.status)) {
        return {
          allowed: false,
          reason: "Your institution's subscription requires attention. Please contact your college administrator.",
        };
      }

      // If no TenantEntitlement row exists yet (e.g. legacy/PEC01 baseline), preserve existing full access until customized
      if (ent && !ent.enabled) {
        return {
          allowed: false,
          reason: 'This feature is not included in your current plan. Contact your college administrator.',
        };
      }

      return { allowed: true };
    });
  }

  // ---------- PUBLIC COMPANY ENDPOINTS ----------

  async getPublicPlans() {
    await this.ensureBaselineCatalog();
    const published = await this.prisma.subscriptionPlan.findMany({
      where: { isPublished: true, status: 'ACTIVE' },
      include: { entitlements: true },
      orderBy: { monthlyPricePaise: 'asc' },
    });
    const drafts =
      published.length > 0
        ? published
        : await this.prisma.subscriptionPlan.findMany({
            include: { entitlements: true },
            orderBy: { studentLimit: 'asc' },
          });
    return {
      pricingApproved: published.length > 0,
      note:
        published.length > 0
          ? 'Published institutional plans'
          : 'Commercial pricing is configurable by Campusone Platform Admin (Unpublished draft tiers shown without binding quotes).',
      plans: drafts.map((p) => ({
        id: p.id,
        code: p.code,
        name: p.name,
        description: p.description,
        isPublished: p.isPublished,
        monthlyPricePaise: p.isPublished ? p.monthlyPricePaise : null,
        annualPricePaise: p.isPublished ? p.annualPricePaise : null,
        studentLimit: p.studentLimit,
        staffLimit: p.staffLimit,
        storageQuotaGb: p.storageQuotaGb,
        aiMonthlyQueries: p.aiMonthlyQueries,
        customDomainAllowed: p.customDomainAllowed,
        trialDays: p.trialDays,
        supportPriority: p.supportPriority,
        modules: p.entitlements.filter((e) => e.enabled).map((e) => e.moduleKey),
      })),
    };
  }

  async getShowcaseClients() {
    const rows = await this.prisma.institution.findMany({
      where: {
        isActive: true,
        isDemo: false,
        OR: [{ code: 'PEC01' }, { isShowcaseApproved: true }],
      },
      select: {
        code: true,
        name: true,
        subtitle: true,
        accreditation: true,
        brandColor: true,
        brandLogo: true,
        website: true,
      },
      orderBy: { name: 'asc' },
    });
    return rows;
  }

  async resolveInstitutionDiscovery(rawQuery: string) {
    const cleaned = (rawQuery || '').trim();
    if (!cleaned || cleaned.length > 120) {
      throw new BadRequestException('Enter a valid college code or registered institutional domain');
    }
    const upperCode = cleaned.toUpperCase();
    if (/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(upperCode)) {
      const byCode = await this.prisma.institution.findFirst({
        where: { code: upperCode, isActive: true },
        select: { id: true, code: true, name: true, brandColor: true, brandLogo: true, subtitle: true },
      });
      if (byCode) {
        const tb = await this.prisma.withTenant(byCode.id, (tx) =>
          tx.tenantBranding.findUnique({ where: { institutionId: byCode.id }, select: { shortName: true, logoDataUrl: true, primaryColor: true } }),
        );
        return {
          found: true,
          code: byCode.code,
          name: byCode.name,
          shortName: tb?.shortName || byCode.code,
          brandColor: tb?.primaryColor || byCode.brandColor,
          brandLogo: tb?.logoDataUrl || byCode.brandLogo,
          loginPath: `/college/${byCode.code}/login`,
          erpPath: `/college/${byCode.code}/erp`,
          crmPath: `/college/${byCode.code}/crm`,
        };
      }
    }

    const domMatch = await this.resolveVerifiedDomain(cleaned);
    if (domMatch.matched && domMatch.institutionCode) {
      return {
        found: true,
        code: domMatch.institutionCode,
        name: domMatch.institutionName,
        shortName: domMatch.institutionCode,
        brandColor: domMatch.brandColor,
        brandLogo: domMatch.brandLogo,
        loginPath: `/college/${domMatch.institutionCode}/login`,
        erpPath: `/college/${domMatch.institutionCode}/erp`,
        crmPath: `/college/${domMatch.institutionCode}/crm`,
      };
    }

    throw new NotFoundException('Institution code or registered domain not found');
  }

  async listBetaColleges() {
    const rows = await this.prisma.institution.findMany({
      where: { isDemo: true, isActive: true },
      select: { id: true, code: true, name: true, subtitle: true, brandColor: true, brandLogo: true, email: true, phone: true },
      orderBy: { code: 'asc' },
    });
    return Promise.all(
      rows.map(async (inst) => {
        const tb = await this.prisma.withTenant(inst.id, (tx) =>
          tx.tenantBranding.findUnique({
            where: { institutionId: inst.id },
            select: { shortName: true, primaryColor: true, accentColor: true, logoDataUrl: true, welcomeMessage: true },
          }),
        );
        return {
          code: inst.code,
          name: inst.name,
          shortName: tb?.shortName || inst.code,
          primaryColor: tb?.primaryColor || inst.brandColor,
          accentColor: tb?.accentColor || '#EB8240',
          logoDataUrl: tb?.logoDataUrl || inst.brandLogo,
          welcomeMessage: tb?.welcomeMessage || inst.subtitle,
          sandboxRoles: [
            { role: 'INSTITUTION_SUPER_ADMIN', label: 'College Admin (ERP + CRM)' },
            { role: 'FACULTY', label: 'Faculty (ERP)' },
            { role: 'ADMISSION_OFFICER', label: 'Admission Officer (CRM)' },
            { role: 'STUDENT', label: 'Student (ERP)' },
          ],
        };
      }),
    );
  }

  async submitFeedback(dto: {
    surface?: string;
    routePath?: string;
    rating?: number;
    category?: string;
    comment: string;
    institutionCode?: string;
    actorRole?: string;
  }) {
    const comment = (dto.comment || '').trim();
    if (!comment || comment.length > 2000) {
      throw new BadRequestException('Feedback comment is required (max 2000 chars)');
    }
    const rating = Math.max(1, Math.min(5, Math.round(Number(dto.rating || 5))));
    let targetInstitutionId: string | null = null;
    if (dto.institutionCode?.trim()) {
      const inst = await this.prisma.institution.findUnique({
        where: { code: dto.institutionCode.trim().toUpperCase() },
        select: { id: true },
      });
      targetInstitutionId = inst?.id || null;
    }
    return this.prisma.userFeedback.create({
      data: {
        surface: (dto.surface || 'CORPORATE').trim().toUpperCase(),
        routePath: (dto.routePath || '/').trim().slice(0, 200),
        rating,
        category: (dto.category || 'USABILITY').trim().toUpperCase(),
        comment,
        institutionCode: dto.institutionCode?.trim().toUpperCase() || null,
        targetInstitutionId,
        actorRole: dto.actorRole?.trim().toUpperCase() || null,
      },
    });
  }

  async listFeedback(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    const items = await this.prisma.userFeedback.findMany({
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const avgRating = items.length > 0 ? Number((items.reduce((s, i) => s + i.rating, 0) / items.length).toFixed(2)) : 0;
    return {
      total: items.length,
      avgRating,
      items,
    };
  }

  async getSystemStatus() {
    let database: 'ok' | 'error' = 'error';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'ok';
    } catch {
      database = 'error';
    }
    const redis = await this.redis.ping();
    const announcements = await this.prisma.platformAnnouncement.findMany({
      where: { isActive: true },
      orderBy: { publishedAt: 'desc' },
      take: 10,
    });
    return {
      status: database === 'ok' ? 'OPERATIONAL' : 'DEGRADED',
      services: { api: 'ok', database, redis },
      announcements,
      checkedAt: new Date().toISOString(),
    };
  }

  async resolveVerifiedDomain(rawHost: string) {
    const host = rawHost.trim().toLowerCase().replace(/:\d+$/, '');
    if (!host || host === 'localhost' || host === '127.0.0.1') {
      return { matched: false, host };
    }
    const activeInstitutions = await this.prisma.institution.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true, brandColor: true, brandLogo: true },
    });
    const matches = await Promise.all(
      activeInstitutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const dom = await tx.tenantDomain.findFirst({
            where: { institutionId: inst.id, domain: host, status: { in: ['VERIFIED', 'ACTIVE'] } },
          });
          return dom ? { inst, dom } : null;
        }),
      ),
    );
    const hit = matches.find((m) => m !== null);
    if (!hit) return { matched: false, host };
    return {
      matched: true,
      host,
      institutionCode: hit.inst.code,
      institutionName: hit.inst.name,
      brandColor: hit.inst.brandColor,
      brandLogo: hit.inst.brandLogo,
    };
  }

  async submitSalesLead(dto: {
    sourceType?: string;
    collegeName: string;
    city?: string;
    contactPerson: string;
    designation?: string;
    email: string;
    phone: string;
    estimatedStudents?: number;
    requiredModules?: string[];
    expectedPlanCode?: string;
    notes?: string;
  }) {
    if (!dto.collegeName?.trim() || !dto.contactPerson?.trim() || !dto.email?.trim() || !dto.phone?.trim()) {
      throw new BadRequestException('College name, contact person, email, and phone are required');
    }
    const lead = await this.prisma.salesLead.create({
      data: {
        sourceType: dto.sourceType || 'WEBSITE_DEMO',
        collegeName: dto.collegeName.trim(),
        city: dto.city?.trim() || null,
        contactPerson: dto.contactPerson.trim(),
        designation: dto.designation?.trim() || null,
        email: dto.email.trim().toLowerCase(),
        phone: dto.phone.trim(),
        estimatedStudents: Math.max(50, Number(dto.estimatedStudents || 1000)),
        requiredModules: Array.isArray(dto.requiredModules) ? dto.requiredModules : [],
        expectedPlanCode: dto.expectedPlanCode?.trim() || null,
        notes: dto.notes?.trim() || null,
        stage: 'WEBSITE_ENQUIRY',
      },
    });
    return { submitted: true, leadId: lead.id, stage: lead.stage };
  }

  // ---------- PLATFORM OWNER DASHBOARD & ONBOARDING WIZARD ----------

  async getPlatformDashboard(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    await this.ensureBaselineCatalog();

    const [institutions, salesLeads, health, recentAudit] = await Promise.all([
      this.prisma.institution.findMany({
        select: { id: true, code: true, name: true, isActive: true, lifecycleStatus: true, brandColor: true, createdAt: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.salesLead.findMany({ orderBy: { createdAt: 'desc' }, take: 10 }),
      this.getSystemStatus(),
      this.prisma.platformAuditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 15 }),
    ]);

    const perTenant = await Promise.all(
      institutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const [sub, invs, openTicketsCount, usageRows] = await Promise.all([
            tx.tenantSubscription.findUnique({ where: { institutionId: inst.id } }),
            tx.subscriptionInvoice.findMany({
              where: { institutionId: inst.id },
              select: { status: true, totalAmountPaise: true, paidAmountPaise: true },
            }),
            tx.tenantSupportRequest.count({
              where: { institutionId: inst.id, status: { in: ['OPEN', 'IN_PROGRESS', 'ESCALATED'] } },
            }),
            tx.usageRecord.findMany({
              where: { institutionId: inst.id },
              select: { metricKey: true, quantity: true, providerCostPaise: true },
            }),
          ]);
          return { sub, invs, openTicketsCount, usageRows };
        }),
      ),
    );

    const subscriptions = perTenant.flatMap((t) => (t.sub ? [t.sub] : []));
    const invoices = perTenant.flatMap((t) => t.invs);
    const openTicketsCount = perTenant.reduce((sum, t) => sum + t.openTicketsCount, 0);
    const usageByMetric = new Map<string, { quantity: number; providerCostPaise: number }>();
    for (const u of perTenant.flatMap((t) => t.usageRows)) {
      const prev = usageByMetric.get(u.metricKey) || { quantity: 0, providerCostPaise: 0 };
      prev.quantity += Number(u.quantity || 0);
      prev.providerCostPaise += Number(u.providerCostPaise || 0);
      usageByMetric.set(u.metricKey, prev);
    }

    const now = Date.now();
    const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;

    let mrrPaise = 0;
    let upcomingRenewals = 0;
    let expiredSubscriptions = 0;
    const planDistribution: Record<string, number> = {};

    for (const s of subscriptions) {
      planDistribution[s.planCode] = (planDistribution[s.planCode] || 0) + 1;
      if (s.status === 'ACTIVE' || s.status === 'TRIALING') {
        const monthlyEq =
          s.billingCycle === 'ANNUAL'
            ? Math.round(s.contractPricePaise / 12)
            : s.billingCycle === 'QUARTERLY'
              ? Math.round(s.contractPricePaise / 3)
              : s.billingCycle === 'HALF_YEARLY'
                ? Math.round(s.contractPricePaise / 6)
                : s.contractPricePaise;
        mrrPaise += monthlyEq;
        const endMs = new Date(s.currentPeriodEnd).getTime();
        if (endMs > now && endMs - now <= thirtyDaysMs) upcomingRenewals++;
      }
      if (s.status === 'EXPIRED' || s.status === 'PAST_DUE') expiredSubscriptions++;
    }

    let outstandingInvoicesPaise = 0;
    let outstandingCount = 0;
    let cashCollectedPaise = 0;
    for (const inv of invoices) {
      cashCollectedPaise += Number(inv.paidAmountPaise || 0);
      const due = Math.max(0, Number(inv.totalAmountPaise || 0) - Number(inv.paidAmountPaise || 0));
      if (due > 0 && inv.status !== 'CANCELLED') {
        outstandingInvoicesPaise += due;
        outstandingCount++;
      }
    }

    return {
      metrics: {
        totalColleges: institutions.length,
        activeColleges: institutions.filter((i) => i.lifecycleStatus === 'ACTIVE' && i.isActive).length,
        trialColleges: institutions.filter((i) => i.lifecycleStatus === 'TRIAL' || subscriptions.some((s) => s.institutionId === i.id && s.status === 'TRIALING')).length,
        suspendedColleges: institutions.filter((i) => i.lifecycleStatus === 'SUSPENDED' || !i.isActive).length,
        expiredSubscriptions,
        upcomingRenewals,
        mrrPaise,
        arrPaise: mrrPaise * 12,
        cashCollectedPaise,
        outstandingInvoicesPaise,
        outstandingCount,
        openSupportTickets: openTicketsCount,
        salesPipelineLeads: salesLeads.length,
      },
      planDistribution,
      usageSummary: Array.from(usageByMetric.entries()).map(([metricKey, v]) => ({
        metricKey,
        quantity: v.quantity,
        providerCostPaise: v.providerCostPaise,
      })),
      serviceAvailability: health.services,
      colleges: institutions,
      recentSalesLeads: salesLeads,
      recentActivity: recentAudit,
    };
  }

  async onboardCollege(
    actor: JwtPayload,
    dto: {
      idempotencyKey?: string;
      collegeName: string;
      shortName?: string;
      code: string;
      institutionType?: string;
      affiliation?: string;
      isAutonomous?: boolean;
      address?: string;
      city?: string;
      state?: string;
      country?: string;
      postalCode?: string;
      website?: string;
      contactEmail?: string;
      contactPhone?: string;
      primaryColor?: string;
      secondaryColor?: string;
      accentColor?: string;
      logoDataUrl?: string;
      tagline?: string;
      subdomain?: string;
      customDomain?: string;
      planCode?: string;
      billingCycle?: string;
      trialDays?: number;
      enabledModules?: string[];
      adminName: string;
      adminDesignation?: string;
      adminEmail: string;
      adminPhone?: string;
      leadId?: string;
    },
  ) {
    this.assertPlatformOwner(actor);
    await this.ensureBaselineCatalog();

    const code = (dto.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(code)) {
      throw new BadRequestException('College code must be 2-20 alphanumeric/hyphen uppercase characters');
    }
    if (!dto.collegeName?.trim() || !dto.adminName?.trim() || !dto.adminEmail?.trim()) {
      throw new BadRequestException('College name, administrator name, and administrator email are required');
    }
    if (dto.logoDataUrl && dto.logoDataUrl.length > 85000) {
      throw new BadRequestException('Logo size must be under 60 KB');
    }

    if (dto.idempotencyKey) {
      const byCode = await this.prisma.institution.findUnique({ where: { code } });
      if (byCode) {
        const ob = await this.prisma.withTenant(byCode.id, (tx) =>
          tx.tenantOnboarding.findUnique({ where: { institutionId: byCode.id } }),
        );
        if (ob?.idempotencyKey === dto.idempotencyKey) {
          return { idempotentReplay: true, code: byCode.code, institutionId: byCode.id };
        }
      } else {
        const allInst = await this.prisma.institution.findMany({ select: { id: true, code: true } });
        for (const candidate of allInst) {
          const ob = await this.prisma.withTenant(candidate.id, (tx) =>
            tx.tenantOnboarding.findUnique({ where: { institutionId: candidate.id } }),
          );
          if (ob?.idempotencyKey === dto.idempotencyKey) {
            return { idempotentReplay: true, code: candidate.code, institutionId: candidate.id };
          }
        }
      }
    }

    const planCode = (dto.planCode || 'TRIAL').trim().toUpperCase();
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: planCode },
      include: { entitlements: true, versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!plan) throw new BadRequestException(`Unknown subscription plan: ${planCode}`);

    const billingCycle = BILLING_CYCLES.has((dto.billingCycle || '').toUpperCase())
      ? (dto.billingCycle || 'ANNUAL').toUpperCase()
      : 'ANNUAL';
    const rawToken = randomBytes(24).toString('hex');
    const hashedToken = `invite:${Date.now() + 86400000}:${createHash('sha256').update(rawToken).digest('hex')}`;
    const primaryColor = /^#[a-f0-9]{6}$/i.test(dto.primaryColor || '') ? dto.primaryColor! : '#981A1E';
    const accentColor = /^#[a-f0-9]{6}$/i.test(dto.accentColor || '') ? dto.accentColor! : '#EB8240';
    const secondaryColor = /^#[a-f0-9]{6}$/i.test(dto.secondaryColor || '') ? dto.secondaryColor! : '#555555';
    const trialDays = Math.max(0, Number(dto.trialDays ?? plan.trialDays));

    try {
      return await this.prisma.$transaction(async (tx) => {
        const inst = await tx.institution.create({
          data: {
            code,
            name: dto.collegeName.trim(),
            subtitle: dto.tagline?.trim() || `${dto.affiliation || 'Affiliated Institution'}`,
            address: dto.address?.trim() || null,
            phone: dto.contactPhone?.trim() || null,
            email: dto.contactEmail?.trim() || dto.adminEmail.trim().toLowerCase(),
            website: dto.website?.trim() || null,
            brandColor: primaryColor,
            brandLogo: dto.logoDataUrl || null,
            lifecycleStatus: planCode === 'TRIAL' ? 'TRIAL' : 'ACTIVE',
            accessPolicy: 'FULL',
            isActive: true,
          },
        });

        await tx.$executeRaw`SELECT set_config('app.current_institution_id', ${inst.id}, true)`;

        await tx.platformTenant.create({
          data: {
            institutionId: inst.id,
            subscriptionTier: plan.code,
            maxStudents: plan.studentLimit,
            storageQuotaGb: plan.storageQuotaGb,
            healthStatus: 'HEALTHY',
          },
        });

        await tx.tenantSettings.create({
          data: {
            institutionId: inst.id,
            institutionType: dto.institutionType || 'ENGINEERING',
            affiliation: dto.affiliation || null,
            isAutonomous: dto.isAutonomous ?? true,
            city: dto.city || null,
            state: dto.state || null,
            country: dto.country || 'India',
            postalCode: dto.postalCode || null,
            billingAddress: dto.address || null,
          },
        });

        await tx.tenantBranding.create({
          data: {
            institutionId: inst.id,
            shortName: dto.shortName?.trim() || code,
            tagline: dto.tagline?.trim() || null,
            primaryColor,
            secondaryColor,
            accentColor,
            logoDataUrl: dto.logoDataUrl || null,
          },
        });

        const domainSlug = (dto.subdomain || code.toLowerCase()).replace(/[^a-z0-9-]/g, '');
        if (domainSlug) {
          await tx.tenantDomain.create({
            data: {
              institutionId: inst.id,
              domain: `${domainSlug}.campusone.local`,
              domainType: 'SUBDOMAIN',
              isPrimary: !dto.customDomain,
              status: 'ACTIVE',
              dnsVerificationTxt: `campusone-verify=${randomBytes(8).toString('hex')}`,
              sslStatus: 'ACTIVE',
              lastVerifiedAt: new Date(),
            },
          });
        }
        if (dto.customDomain?.trim()) {
          await tx.tenantDomain.create({
            data: {
              institutionId: inst.id,
              domain: dto.customDomain.trim().toLowerCase().replace(/:\d+$/, ''),
              domainType: 'CUSTOM',
              isPrimary: true,
              status: 'PENDING',
              dnsVerificationTxt: `campusone-verify=${randomBytes(12).toString('hex')}`,
              sslStatus: 'PENDING',
            },
          });
        }

        const now = new Date();
        const periodEnd = new Date(now.getTime() + (trialDays > 0 && plan.code === 'TRIAL' ? trialDays : 365) * 86400000);
        const contractPricePaise = billingCycle === 'MONTHLY' ? plan.monthlyPricePaise : plan.annualPricePaise;

        await tx.tenantSubscription.create({
          data: {
            institutionId: inst.id,
            planId: plan.id,
            planVersionId: plan.versions[0]?.id,
            planCode: plan.code,
            billingCycle,
            status: plan.code === 'TRIAL' ? 'TRIALING' : 'ACTIVE',
            contractPricePaise,
            trialEndsAt: trialDays > 0 ? new Date(now.getTime() + trialDays * 86400000) : null,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            studentLimit: plan.studentLimit,
            staffLimit: plan.staffLimit,
            storageQuotaGb: plan.storageQuotaGb,
            aiMonthlyQueries: plan.aiMonthlyQueries,
          },
        });

        await tx.subscriptionHistory.create({
          data: {
            institutionId: inst.id,
            toPlanCode: plan.code,
            toStatus: plan.code === 'TRIAL' ? 'TRIALING' : 'ACTIVE',
            reason: 'Initial SaaS onboarding',
            actorId: actor.sub,
          },
        });

        const selectedModules =
          Array.isArray(dto.enabledModules) && dto.enabledModules.length > 0
            ? new Set(dto.enabledModules)
            : new Set(plan.entitlements.filter((e) => e.enabled).map((e) => e.moduleKey));

        await tx.tenantEntitlement.createMany({
          data: ALL_ENTITLEMENT_MODULES.map((m) => ({
            institutionId: inst.id,
            moduleKey: m,
            enabled: selectedModules.has(m),
            source: 'PLAN',
          })),
        });

        await tx.usageQuota.create({
          data: {
            institutionId: inst.id,
            maxStudents: plan.studentLimit,
            maxStaff: plan.staffLimit,
            maxStorageMb: plan.storageQuotaGb * 1024,
            maxAiQueries: plan.aiMonthlyQueries,
            maxEmails: plan.emailAllowance,
            maxSms: plan.smsAllowance,
            maxWhatsapp: plan.whatsappAllowance,
          },
        });

        await tx.billingAccount.create({
          data: {
            institutionId: inst.id,
            billingName: dto.collegeName.trim(),
            billingEmail: (dto.contactEmail || dto.adminEmail).trim().toLowerCase(),
            billingAddress: dto.address?.trim() || null,
          },
        });

        await tx.tenantCampChampConfig.create({
          data: {
            institutionId: inst.id,
            assistantName: 'CampChamp',
            welcomeMessage: `Welcome to ${dto.collegeName.trim()}. Ask me about attendance, marks, timetables, or campus services.`,
            aiAllowanceQueries: plan.aiMonthlyQueries,
          },
        });

        // Provision clean 29 tenant roles (excluding PLATFORM_OWNER) and zero leaked records from other colleges
        const adminRoleId = await provision(tx, { id: inst.id });
        const adminUser = await tx.user.create({
          data: {
            institutionId: inst.id,
            email: dto.adminEmail.trim().toLowerCase(),
            fullName: dto.adminName.trim(),
            role: Role.INSTITUTION_SUPER_ADMIN,
            passwordHash: 'disabled',
            isActive: false,
            activationToken: hashedToken,
          },
        });
        await tx.userRoleAssignment.create({
          data: { institutionId: inst.id, roleId: adminRoleId, userId: adminUser.id, isPrimary: true },
        });

        await tx.tenantOnboarding.create({
          data: {
            institutionId: inst.id,
            idempotencyKey: dto.idempotencyKey || null,
            provisionedById: actor.sub,
            checklistJson: [
              { key: 'institution_created', done: true },
              { key: 'branding_applied', done: true },
              { key: 'roles_provisioned', done: true, count: 29 },
              { key: 'admin_invited', done: true },
              { key: 'admin_activated', done: false },
            ],
          },
        });

        if (dto.leadId) {
          await tx.salesLead.updateMany({
            where: { id: dto.leadId },
            data: { stage: 'COLLEGE_ONBOARDING', convertedInstitutionId: inst.id },
          });
        }

        await tx.platformAuditLog.create({
          data: {
            actorId: actor.sub,
            actorRole: actor.role,
            action: 'TENANT_ONBOARDED',
            entity: 'Institution',
            entityId: inst.id,
            institutionId: inst.id,
            metadata: { code: inst.code, planCode: plan.code, billingCycle },
          },
        });

        return {
          provisioned: true,
          institutionId: inst.id,
          code: inst.code,
          loginPath: `/college/${inst.code}/login`,
          activationToken: rawToken,
        };
      }, { timeout: 60000 });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') {
        throw new ConflictException('College code or domain already in use');
      }
      throw e;
    }
  }

  async listCollegesDetailed(actor: JwtPayload, search = '', status = '') {
    this.assertPlatformOwner(actor);
    const institutions = await this.prisma.institution.findMany({
      where: {
        ...(search ? { OR: [{ name: { contains: search, mode: 'insensitive' } }, { code: { contains: search, mode: 'insensitive' } }] } : {}),
        ...(status && LIFECYCLE_SET.has(status) ? { lifecycleStatus: status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });

    const rows = await Promise.all(
      institutions.map((i) =>
        this.prisma.withTenant(i.id, async (tx) => {
          const [sub, domains] = await Promise.all([
            tx.tenantSubscription.findUnique({
              where: { institutionId: i.id },
              select: { planCode: true, status: true, billingCycle: true, contractPricePaise: true, currentPeriodEnd: true },
            }),
            tx.tenantDomain.findMany({
              where: { institutionId: i.id },
              select: { domain: true, status: true, isPrimary: true },
            }),
          ]);
          return {
            ...i,
            subscription: sub
              ? {
                  institution_id: i.id,
                  plan_code: sub.planCode,
                  status: sub.status,
                  billing_cycle: sub.billingCycle,
                  contract_price_paise: sub.contractPricePaise,
                  current_period_end: sub.currentPeriodEnd,
                }
              : null,
            domains: domains.map((d) => ({
              institution_id: i.id,
              domain: d.domain,
              status: d.status,
              is_primary: d.isPrimary,
            })),
          };
        }),
      ),
    );
    return rows;
  }

  // ---------- LIFECYCLE: SUSPEND / REACTIVATE / TRIAL / GRACE ----------

  async changeCollegeLifecycle(
    actor: JwtPayload,
    institutionId: string,
    dto: {
      action: 'ACTIVATE' | 'EXTEND_TRIAL' | 'EXTEND_GRACE' | 'SUSPEND' | 'REACTIVATE' | 'ARCHIVE';
      reasonCode?: string;
      reasonNote: string;
      accessPolicy?: string;
      extendDays?: number;
      confirmed?: boolean;
    },
  ) {
    this.assertPlatformOwner(actor);
    if (!dto.reasonNote?.trim()) throw new BadRequestException('Reason is required for lifecycle actions');
    if (dto.action === 'SUSPEND' && !dto.confirmed) {
      throw new BadRequestException('Explicit confirmation is required before suspending an institution');
    }

    const inst = await this.prisma.institution.findUnique({ where: { id: institutionId } });
    if (!inst) throw new NotFoundException('Institution not found');

    return this.prisma.withTenant(institutionId, async (tx) => {
      const prevStatus = inst.lifecycleStatus;
      let nextStatus = prevStatus;
      let isActive = inst.isActive;
      let accessPolicy = ACCESS_POLICY_SET.has(dto.accessPolicy || '') ? dto.accessPolicy! : inst.accessPolicy;

      if (dto.action === 'SUSPEND') {
        nextStatus = 'SUSPENDED';
        isActive = false;
        accessPolicy = dto.accessPolicy && ACCESS_POLICY_SET.has(dto.accessPolicy) ? dto.accessPolicy : 'SUSPENDED';
        await tx.session.updateMany({ where: { institutionId, revokedAt: null }, data: { revokedAt: new Date() } });
        await tx.tenantSuspension.create({
          data: {
            institutionId,
            reasonCode: dto.reasonCode || 'ADMIN_ACTION',
            reasonNote: dto.reasonNote.trim(),
            accessPolicy,
            suspendedById: actor.sub,
          },
        });
        await tx.tenantSubscription.updateMany({ where: { institutionId }, data: { status: 'SUSPENDED' } });
      } else if (dto.action === 'REACTIVATE' || dto.action === 'ACTIVATE') {
        nextStatus = 'ACTIVE';
        isActive = true;
        accessPolicy = 'FULL';
        await tx.tenantSuspension.updateMany({
          where: { institutionId, reactivatedAt: null },
          data: { reactivatedAt: new Date(), reactivatedBy: actor.sub },
        });
        await tx.tenantSubscription.updateMany({ where: { institutionId }, data: { status: 'ACTIVE' } });
      } else if (dto.action === 'EXTEND_TRIAL') {
        nextStatus = 'TRIAL';
        isActive = true;
        accessPolicy = 'FULL';
        const days = Math.max(1, Math.min(90, Number(dto.extendDays || 14)));
        const nextEnd = new Date(Date.now() + days * 86400000);
        await tx.tenantSubscription.updateMany({
          where: { institutionId },
          data: { status: 'TRIALING', trialEndsAt: nextEnd, currentPeriodEnd: nextEnd },
        });
      } else if (dto.action === 'EXTEND_GRACE') {
        nextStatus = 'GRACE_PERIOD';
        isActive = true;
        const days = Math.max(1, Math.min(60, Number(dto.extendDays || 10)));
        await tx.tenantSubscription.updateMany({
          where: { institutionId },
          data: { status: 'GRACE_PERIOD', graceEndsAt: new Date(Date.now() + days * 86400000) },
        });
      } else if (dto.action === 'ARCHIVE') {
        nextStatus = 'ARCHIVED';
        isActive = false;
        accessPolicy = 'READ_ONLY';
        await tx.session.updateMany({ where: { institutionId, revokedAt: null }, data: { revokedAt: new Date() } });
      }

      const updated = await tx.institution.update({
        where: { id: institutionId },
        data: { lifecycleStatus: nextStatus, isActive, accessPolicy, policyRevision: { increment: 1 } },
      });

      await tx.tenantStatusHistory.create({
        data: {
          institutionId,
          fromStatus: prevStatus,
          toStatus: nextStatus,
          accessPolicy,
          reason: dto.reasonNote.trim(),
          actorId: actor.sub,
        },
      });

      await this.prisma.platformAuditLog.create({
        data: {
          actorId: actor.sub,
          actorRole: actor.role,
          action: `TENANT_LIFECYCLE_${dto.action}`,
          entity: 'Institution',
          entityId: institutionId,
          institutionId,
          metadata: { fromStatus: prevStatus, toStatus: nextStatus, accessPolicy, reason: dto.reasonNote },
        },
      });

      return updated;
    });
  }

  // ---------- SUBSCRIPTION PLANS, ENTITLEMENTS & UPGRADES/DOWNGRADES ----------

  async listPlansAdmin(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    await this.ensureBaselineCatalog();
    return this.prisma.subscriptionPlan.findMany({
      include: { entitlements: true, versions: { orderBy: { versionNumber: 'desc' }, take: 5 } },
      orderBy: { studentLimit: 'asc' },
    });
  }

  async createOrUpdatePlan(
    actor: JwtPayload,
    dto: {
      code: string;
      name: string;
      description: string;
      monthlyPricePaise: number;
      annualPricePaise: number;
      perStudentPaise?: number;
      studentLimit: number;
      staffLimit: number;
      storageQuotaGb: number;
      aiMonthlyQueries?: number;
      customDomainAllowed?: boolean;
      modules?: string[];
    },
  ) {
    this.assertPlatformOwner(actor);
    const code = dto.code.trim().toUpperCase();
    const existing = await this.prisma.subscriptionPlan.findUnique({ where: { code }, include: { versions: true } });

    if (!existing) {
      const created = await this.prisma.subscriptionPlan.create({
        data: {
          code,
          name: dto.name.trim(),
          description: dto.description.trim(),
          monthlyPricePaise: Math.max(0, Math.round(dto.monthlyPricePaise)),
          annualPricePaise: Math.max(0, Math.round(dto.annualPricePaise)),
          perStudentPaise: Math.max(0, Math.round(dto.perStudentPaise || 0)),
          studentLimit: Math.max(10, Math.round(dto.studentLimit)),
          staffLimit: Math.max(5, Math.round(dto.staffLimit)),
          storageQuotaGb: Math.max(1, Math.round(dto.storageQuotaGb)),
          aiMonthlyQueries: Math.max(0, Math.round(dto.aiMonthlyQueries || 2000)),
          customDomainAllowed: Boolean(dto.customDomainAllowed),
          isPublished: false,
          status: 'DRAFT',
        },
      });
      await this.prisma.subscriptionPlanVersion.create({
        data: {
          planId: created.id,
          versionNumber: 1,
          monthlyPricePaise: created.monthlyPricePaise,
          annualPricePaise: created.annualPricePaise,
          perStudentPaise: created.perStudentPaise,
          termsSnapshotJson: created as unknown as object,
          createdBy: actor.sub,
        },
      });
      const modSet = new Set(dto.modules || ALL_ENTITLEMENT_MODULES);
      await this.prisma.planEntitlement.createMany({
        data: ALL_ENTITLEMENT_MODULES.map((m) => ({ planId: created.id, moduleKey: m, enabled: modSet.has(m) })),
      });
      return created;
    }

    const updated = await this.prisma.subscriptionPlan.update({
      where: { id: existing.id },
      data: {
        name: dto.name.trim(),
        description: dto.description.trim(),
        monthlyPricePaise: Math.max(0, Math.round(dto.monthlyPricePaise)),
        annualPricePaise: Math.max(0, Math.round(dto.annualPricePaise)),
        perStudentPaise: Math.max(0, Math.round(dto.perStudentPaise ?? existing.perStudentPaise)),
        studentLimit: Math.max(10, Math.round(dto.studentLimit)),
        staffLimit: Math.max(5, Math.round(dto.staffLimit)),
        storageQuotaGb: Math.max(1, Math.round(dto.storageQuotaGb)),
        aiMonthlyQueries: Math.max(0, Math.round(dto.aiMonthlyQueries ?? existing.aiMonthlyQueries)),
        customDomainAllowed: dto.customDomainAllowed ?? existing.customDomainAllowed,
      },
    });
    const nextVer = (existing.versions.reduce((max, v) => Math.max(max, v.versionNumber), 0)) + 1;
    await this.prisma.subscriptionPlanVersion.create({
      data: {
        planId: updated.id,
        versionNumber: nextVer,
        monthlyPricePaise: updated.monthlyPricePaise,
        annualPricePaise: updated.annualPricePaise,
        perStudentPaise: updated.perStudentPaise,
        termsSnapshotJson: updated as unknown as object,
        createdBy: actor.sub,
      },
    });
    await this.prisma.platformAuditLog.create({
      data: { actorId: actor.sub, actorRole: actor.role, action: 'PLAN_VERSIONED', entity: 'SubscriptionPlan', entityId: updated.id, metadata: { code, versionNumber: nextVer } },
    });
    return updated;
  }

  async setPlanState(actor: JwtPayload, planId: string, action: 'PUBLISH' | 'ARCHIVE') {
    this.assertPlatformOwner(actor);
    return this.prisma.subscriptionPlan.update({
      where: { id: planId },
      data:
        action === 'PUBLISH'
          ? { isPublished: true, status: 'ACTIVE', activatedAt: new Date() }
          : { isPublished: false, status: 'ARCHIVED', archivedAt: new Date() },
    });
  }

  async getTenantEntitlements(actor: JwtPayload, institutionId: string) {
    this.assertPlatformOwner(actor);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [subscription, entitlements, addons] = await Promise.all([
        tx.tenantSubscription.findUnique({ where: { institutionId } }),
        tx.tenantEntitlement.findMany({ where: { institutionId }, orderBy: { moduleKey: 'asc' } }),
        tx.tenantAddOnSubscription.findMany({ where: { institutionId } }),
      ]);
      return { subscription, entitlements, addons };
    });
  }

  async updateTenantEntitlement(
    actor: JwtPayload,
    institutionId: string,
    moduleKey: string,
    enabled: boolean,
  ) {
    this.assertPlatformOwner(actor);
    const cleanMod = moduleKey.trim().toLowerCase();
    if (ALWAYS_ENABLED_CORE_MODULES.has(cleanMod) && !enabled) {
      throw new ForbiddenException('Mandatory security, audit, and core governance controls cannot be disabled');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const ent = await tx.tenantEntitlement.upsert({
        where: { institutionId_moduleKey: { institutionId, moduleKey: cleanMod } },
        update: { enabled, source: 'OVERRIDE' },
        create: { institutionId, moduleKey: cleanMod, enabled, source: 'OVERRIDE' },
      });
      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'ENTITLEMENT_UPDATED', entity: 'TenantEntitlement', entityId: ent.id, institutionId, metadata: { moduleKey: cleanMod, enabled } },
      });
      return ent;
    });
  }

  async changeSubscription(
    actor: JwtPayload,
    institutionId: string,
    dto: {
      planCode: string;
      billingCycle?: string;
      status?: string;
      discountBps?: number;
      couponCode?: string;
      reason?: string;
      scheduledFor?: string;
    },
  ) {
    this.assertPlatformOwner(actor);
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { code: dto.planCode.trim().toUpperCase() },
      include: { entitlements: true, versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
    });
    if (!plan) throw new NotFoundException('Subscription plan not found');

    const cycle = BILLING_CYCLES.has((dto.billingCycle || '').toUpperCase())
      ? (dto.billingCycle || 'ANNUAL').toUpperCase()
      : 'ANNUAL';
    const nextStatus = SUBSCRIPTION_STATES.has((dto.status || '').toUpperCase())
      ? (dto.status || 'ACTIVE').toUpperCase()
      : 'ACTIVE';
    const discountBps = Math.max(0, Math.min(10000, Number(dto.discountBps || 0)));
    const listPrice = cycle === 'MONTHLY' ? plan.monthlyPricePaise : plan.annualPricePaise;
    const contractPricePaise = Math.round((listPrice * (10000 - discountBps)) / 10000);

    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.tenantSubscription.findUnique({ where: { institutionId } });

      if (dto.scheduledFor) {
        const sub = await tx.tenantSubscription.update({
          where: { institutionId },
          data: { scheduledPlanCode: plan.code, scheduledChangeAt: new Date(dto.scheduledFor) },
        });
        await tx.subscriptionHistory.create({
          data: {
            institutionId,
            fromPlanCode: existing?.planCode,
            toPlanCode: plan.code,
            fromStatus: existing?.status,
            toStatus: 'SCHEDULED_CHANGE',
            reason: dto.reason || `Scheduled change to ${plan.code}`,
            actorId: actor.sub,
          },
        });
        return sub;
      }

      const periodEnd = new Date(Date.now() + (cycle === 'MONTHLY' ? 30 : 365) * 86400000);
      const sub = await tx.tenantSubscription.upsert({
        where: { institutionId },
        update: {
          planId: plan.id,
          planVersionId: plan.versions[0]?.id,
          planCode: plan.code,
          billingCycle: cycle,
          status: nextStatus,
          contractPricePaise,
          discountBps,
          couponCode: dto.couponCode || null,
          studentLimit: plan.studentLimit,
          staffLimit: plan.staffLimit,
          storageQuotaGb: plan.storageQuotaGb,
          aiMonthlyQueries: plan.aiMonthlyQueries,
          currentPeriodEnd: periodEnd,
          scheduledPlanCode: null,
          scheduledChangeAt: null,
        },
        create: {
          institutionId,
          planId: plan.id,
          planVersionId: plan.versions[0]?.id,
          planCode: plan.code,
          billingCycle: cycle,
          status: nextStatus,
          contractPricePaise,
          discountBps,
          couponCode: dto.couponCode || null,
          currentPeriodEnd: periodEnd,
          studentLimit: plan.studentLimit,
          staffLimit: plan.staffLimit,
          storageQuotaGb: plan.storageQuotaGb,
          aiMonthlyQueries: plan.aiMonthlyQueries,
        },
      });

      await tx.usageQuota.upsert({
        where: { institutionId },
        update: {
          maxStudents: plan.studentLimit,
          maxStaff: plan.staffLimit,
          maxStorageMb: plan.storageQuotaGb * 1024,
          maxAiQueries: plan.aiMonthlyQueries,
        },
        create: {
          institutionId,
          maxStudents: plan.studentLimit,
          maxStaff: plan.staffLimit,
          maxStorageMb: plan.storageQuotaGb * 1024,
          maxAiQueries: plan.aiMonthlyQueries,
        },
      });

      // Apply plan entitlements cleanly while NEVER deleting historical institutional business data
      for (const e of plan.entitlements) {
        await tx.tenantEntitlement.upsert({
          where: { institutionId_moduleKey: { institutionId, moduleKey: e.moduleKey } },
          update: { enabled: e.enabled, source: 'PLAN' },
          create: { institutionId, moduleKey: e.moduleKey, enabled: e.enabled, source: 'PLAN' },
        });
      }

      await tx.subscriptionHistory.create({
        data: {
          institutionId,
          fromPlanCode: existing?.planCode,
          toPlanCode: plan.code,
          fromStatus: existing?.status,
          toStatus: nextStatus,
          reason: dto.reason || `Plan switched to ${plan.code}`,
          actorId: actor.sub,
        },
      });

      return sub;
    });
  }

  // ---------- SAAS BILLING, PRIVATE PDF INVOICES & PAYMENT RECONCILIATION ----------

  async listPlatformInvoices(actor: JwtPayload, institutionId?: string) {
    this.assertPlatformOwner(actor);
    if (institutionId) {
      return this.prisma.withTenant(institutionId, (tx) =>
        tx.subscriptionInvoice.findMany({ where: { institutionId }, include: { items: true, payments: true }, orderBy: { issuedAt: 'desc' } }),
      );
    }
    const institutions = await this.prisma.institution.findMany({
      select: { id: true, code: true, name: true },
    });
    const perTenant = await Promise.all(
      institutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const items = await tx.subscriptionInvoice.findMany({
            where: { institutionId: inst.id },
            include: { items: true, payments: true },
            orderBy: { issuedAt: 'desc' },
            take: 50,
          });
          return items.map((inv) => ({ ...inv, institution_code: inst.code, institution_name: inst.name }));
        }),
      ),
    );
    return perTenant
      .flat()
      .sort((a, b) => new Date(b.issuedAt).getTime() - new Date(a.issuedAt).getTime())
      .slice(0, 100);
  }

  async createSubscriptionInvoice(
    actor: JwtPayload,
    institutionId: string,
    dto: {
      planCode?: string;
      billingPeriod: string;
      baseAmountPaise: number;
      discountPaise?: number;
      taxBps?: number;
      idempotencyKey?: string;
      dueDays?: number;
    },
  ) {
    this.assertPlatformOwner(actor);
    if (dto.idempotencyKey) {
      const existing = await this.prisma.withTenant(institutionId, (tx) =>
        tx.subscriptionInvoice.findUnique({ where: { idempotencyKey: dto.idempotencyKey! } }),
      );
      if (existing) return existing;
    }

    const company = await this.prisma.platformCompany.findFirst();
    const base = Math.max(0, Math.round(dto.baseAmountPaise));
    const disc = Math.max(0, Math.min(base, Math.round(dto.discountPaise || 0)));
    const taxable = base - disc;
    const taxBps = Math.max(0, Math.round(dto.taxBps ?? company?.defaultGstBps ?? 1800));
    const taxAmountPaise = Math.round((taxable * taxBps) / 10000);
    const totalAmountPaise = taxable + taxAmountPaise;
    const fy = this.getFinancialYear();

    const allInstIds = await this.prisma.institution.findMany({ select: { id: true } });
    const countsPerInst = await Promise.all(
      allInstIds.map((inst) =>
        this.prisma.withTenant(inst.id, (tx) =>
          tx.subscriptionInvoice.count({ where: { financialYear: fy } }),
        ),
      ),
    );
    const globalSeq = countsPerInst.reduce((sum, n) => sum + n, 0) + 1;

    return this.prisma.withTenant(institutionId, async (tx) => {
      const invoiceNumber = `CMP-${fy}-${String(globalSeq).padStart(4, '0')}-${randomBytes(2).toString('hex').toUpperCase()}`;
      const dueDate = new Date(Date.now() + Math.max(1, dto.dueDays || 15) * 86400000);

      const inv = await tx.subscriptionInvoice.create({
        data: {
          institutionId,
          invoiceNumber,
          financialYear: fy,
          planCode: (dto.planCode || 'CUSTOM').toUpperCase(),
          billingPeriod: dto.billingPeriod.trim(),
          baseAmountPaise: base,
          discountPaise: disc,
          taxBps,
          taxAmountPaise,
          totalAmountPaise,
          idempotencyKey: dto.idempotencyKey || null,
          dueDate,
          items: {
            create: [
              {
                institutionId,
                description: `Campusone Subscription (${(dto.planCode || 'CUSTOM').toUpperCase()}) - ${dto.billingPeriod}`,
                quantity: 1,
                unitPaise: base,
                linePaise: base,
              },
            ],
          },
        },
        include: { items: true },
      });

      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'SAAS_INVOICE_ISSUED', entity: 'SubscriptionInvoice', entityId: inv.id, institutionId, metadata: { invoiceNumber, totalAmountPaise } },
      });
      return inv;
    });
  }

  async generateSubscriptionInvoicePdf(actor: JwtPayload, institutionId: string, invoiceId: string) {
    if (actor.role !== Role.PLATFORM_OWNER && actor.role !== Role.INSTITUTION_SUPER_ADMIN) {
      throw new ForbiddenException();
    }
    if (actor.role === Role.INSTITUTION_SUPER_ADMIN && actor.institutionId !== institutionId) {
      throw new ForbiddenException();
    }

    const company = await this.prisma.platformCompany.findFirst();
    const { inv, inst } = await this.prisma.withTenant(institutionId, async (tx) => {
      const iRec = await tx.subscriptionInvoice.findUnique({ where: { id: invoiceId }, include: { items: true } });
      const col = await tx.institution.findUnique({ where: { id: institutionId }, select: { code: true, name: true, address: true } });
      return { inv: iRec, inst: col };
    });
    if (!inv || !inst) throw new NotFoundException('Subscription invoice not found');

    const lines = [
      `${company?.brandName || 'Campusone'} SaaS Tax Invoice`,
      `Issuer: ${company?.legalName || 'Campusone'}`,
      `Address: ${company?.registeredAddress || 'Chennai, India'}`,
      `Invoice No: ${inv.invoiceNumber} (${inv.financialYear})`,
      `Date: ${inv.issuedAt.toISOString().slice(0, 10)}`,
      `Billed To: ${inst.name} (${inst.code})`,
      `Plan: ${inv.planCode} | Period: ${inv.billingPeriod}`,
      `Base: INR ${(inv.baseAmountPaise / 100).toFixed(2)}`,
      `Discount: INR ${(inv.discountPaise / 100).toFixed(2)}`,
      `Tax (${(inv.taxBps / 100).toFixed(2)}%): INR ${(inv.taxAmountPaise / 100).toFixed(2)}`,
      `Total: INR ${(inv.totalAmountPaise / 100).toFixed(2)}`,
      `Paid: INR ${(inv.paidAmountPaise / 100).toFixed(2)} | Status: ${inv.status}`,
    ];
    const textContent = `BT\n/F1 11 Tf\n48 760 Td\n16 TL\n${lines.map((l) => `(${l.replace(/[()\\]/g, '')}) Tj T*`).join('\n')}\nET`;
    const pdfStr = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n4 0 obj << /Length ${Buffer.byteLength(textContent)} >> stream\n${textContent}\nendstream\nendobj\n5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\nxref\n0 6\n0000000000 65535 f \ntrailer << /Size 6 /Root 1 0 R >>\nstartxref\n0\n%%EOF\n`;
    const pdfBuf = Buffer.from(pdfStr, 'utf8');

    const storageKey = `saas-invoices/${institutionId}/${inv.invoiceNumber}.pdf`;
    const fullPath = path.join(this.getVaultDir(), storageKey);
    fs.mkdirSync(path.dirname(fullPath), { recursive: true });
    fs.writeFileSync(fullPath, pdfBuf);

    await this.prisma.withTenant(institutionId, async (tx) => {
      await tx.subscriptionInvoice.update({ where: { id: inv.id }, data: { pdfStorageKey: storageKey } });
    });

    await this.prisma.platformAuditLog.create({
      data: { actorId: actor.sub, actorRole: actor.role, action: 'SAAS_INVOICE_PDF_DOWNLOADED', entity: 'SubscriptionInvoice', entityId: inv.id, institutionId, metadata: { invoiceNumber: inv.invoiceNumber } },
    });

    return { filename: `${inv.invoiceNumber}.pdf`, pdfBuf, storageKey };
  }

  async recordSubscriptionPayment(
    actor: JwtPayload,
    institutionId: string,
    dto: {
      invoiceId?: string;
      amountPaise: number;
      paymentMethod: string;
      referenceNumber: string;
      idempotencyKey?: string;
      evidenceNote?: string;
    },
  ) {
    this.assertPlatformOwner(actor);
    const amount = Math.round(dto.amountPaise);
    if (amount <= 0) throw new BadRequestException('Payment amount must be positive integer paise');

    return this.prisma.withTenant(institutionId, async (tx) => {
      if (dto.idempotencyKey) {
        const dup = await tx.subscriptionPayment.findUnique({ where: { idempotencyKey: dto.idempotencyKey } });
        if (dup) return dup;
      }

      const payment = await tx.subscriptionPayment.create({
        data: {
          institutionId,
          invoiceId: dto.invoiceId || null,
          amountPaise: amount,
          paymentMethod: dto.paymentMethod.trim().toUpperCase(),
          referenceNumber: dto.referenceNumber.trim(),
          idempotencyKey: dto.idempotencyKey || null,
          evidenceNote: dto.evidenceNote || null,
          recordedById: actor.sub,
          status: 'CONFIRMED',
        },
      });

      if (dto.invoiceId) {
        const inv = await tx.subscriptionInvoice.findUnique({ where: { id: dto.invoiceId } });
        if (inv) {
          const newPaid = inv.paidAmountPaise + amount;
          const status = newPaid >= inv.totalAmountPaise ? 'PAID' : 'PARTIAL';
          await tx.subscriptionInvoice.update({ where: { id: inv.id }, data: { paidAmountPaise: newPaid, status } });
        }
      }

      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'SAAS_PAYMENT_RECORDED', entity: 'SubscriptionPayment', entityId: payment.id, institutionId, metadata: { amountPaise: amount, referenceNumber: payment.referenceNumber } },
      });
      return payment;
    });
  }

  async createCreditNote(actor: JwtPayload, institutionId: string, invoiceId: string, amountPaise: number, reason: string) {
    this.assertPlatformOwner(actor);
    const amt = Math.max(1, Math.round(amountPaise));
    return this.prisma.withTenant(institutionId, async (tx) => {
      const creditNumber = `CN-${this.getFinancialYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
      const cn = await tx.creditNote.create({
        data: { institutionId, invoiceId, creditNumber, amountPaise: amt, reason: reason.trim(), issuedById: actor.sub },
      });
      await tx.billingAccount.updateMany({ where: { institutionId }, data: { creditPaise: { increment: amt } } });
      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'SAAS_CREDIT_NOTE_ISSUED', entity: 'CreditNote', entityId: cn.id, institutionId, metadata: { creditNumber, amountPaise: amt } },
      });
      return cn;
    });
  }

  async processSandboxPaymentWebhook(
    rawBody: string,
    signature: string | undefined,
    payload: { provider: string; providerEventId: string; eventType: string; institutionId: string; invoiceId?: string; amountPaise?: number },
  ) {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (secret) {
      if (!signature) throw new ForbiddenException('Missing webhook signature');
      const expected = createHmac('sha256', secret).update(rawBody).digest('hex');
      const a = Buffer.from(signature, 'utf8');
      const b = Buffer.from(expected, 'utf8');
      if (a.length !== b.length || !timingSafeEqual(a, b)) {
        throw new ForbiddenException('Invalid webhook signature');
      }
    }
    return this.prisma.withTenant(payload.institutionId, async (tx) => {
      const existing = await tx.subscriptionPaymentEvent.findUnique({ where: { providerEventId: payload.providerEventId } });
      if (existing) return { duplicate: true, eventId: existing.id };

      const ev = await tx.subscriptionPaymentEvent.create({
        data: {
          institutionId: payload.institutionId,
          provider: payload.provider,
          providerEventId: payload.providerEventId,
          eventType: payload.eventType,
          payloadJson: payload as unknown as object,
          verified: Boolean(secret),
        },
      });
      // Policy rule: single failed webhook never auto-suspends college
      if (payload.eventType === 'payment.captured' && payload.amountPaise && payload.amountPaise > 0) {
        await tx.subscriptionPayment.create({
          data: {
            institutionId: payload.institutionId,
            invoiceId: payload.invoiceId || null,
            amountPaise: Math.round(payload.amountPaise),
            paymentMethod: payload.provider.toUpperCase(),
            referenceNumber: payload.providerEventId,
            idempotencyKey: `webhook:${payload.providerEventId}`,
            status: 'CONFIRMED',
          },
        });
        if (payload.invoiceId) {
          const inv = await tx.subscriptionInvoice.findUnique({ where: { id: payload.invoiceId } });
          if (inv) {
            const newPaid = inv.paidAmountPaise + Math.round(payload.amountPaise);
            await tx.subscriptionInvoice.update({
              where: { id: inv.id },
              data: { paidAmountPaise: newPaid, status: newPaid >= inv.totalAmountPaise ? 'PAID' : 'PARTIAL' },
            });
          }
        }
      }
      return { processed: true, eventId: ev.id };
    });
  }

  // ---------- CUSTOM DOMAINS ----------

  async listDomains(actor: JwtPayload, institutionId?: string) {
    this.assertPlatformOwner(actor);
    if (institutionId) {
      return this.prisma.withTenant(institutionId, (tx) => tx.tenantDomain.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }));
    }
    const institutions = await this.prisma.institution.findMany({
      select: { id: true, code: true, name: true },
    });
    const perTenant = await Promise.all(
      institutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const items = await tx.tenantDomain.findMany({
            where: { institutionId: inst.id },
            orderBy: { createdAt: 'desc' },
          });
          return items.map((dom) => ({ ...dom, institution_code: inst.code, institution_name: inst.name }));
        }),
      ),
    );
    return perTenant
      .flat()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async registerDomain(actor: JwtPayload, institutionId: string, domain: string, domainType = 'CUSTOM') {
    this.assertPlatformOwner(actor);
    const normalized = domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
    if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)) {
      throw new BadRequestException('Invalid domain hostname format');
    }
    try {
      return await this.prisma.withTenant(institutionId, async (tx) => {
        const created = await tx.tenantDomain.create({
          data: {
            institutionId,
            domain: normalized,
            domainType,
            status: 'PENDING',
            dnsVerificationTxt: `campusone-verify=${randomBytes(12).toString('hex')}`,
            sslStatus: 'PENDING',
          },
        });
        await this.prisma.platformAuditLog.create({
          data: { actorId: actor.sub, actorRole: actor.role, action: 'DOMAIN_REGISTERED', entity: 'TenantDomain', entityId: created.id, institutionId, metadata: { domain: normalized } },
        });
        return created;
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2002') throw new ConflictException('Domain is already claimed by an institution');
      throw e;
    }
  }

  async verifyDomainDns(actor: JwtPayload, institutionId: string, domainId: string, controlledTestPass = false) {
    this.assertPlatformOwner(actor);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const rec = await tx.tenantDomain.findUnique({ where: { id: domainId } });
      if (!rec) throw new NotFoundException('Domain record not found');
      let verified = controlledTestPass;
      let errMsg: string | null = null;
      if (!verified) {
        try {
          const txtRecords = await dns.resolveTxt(rec.domain);
          const flat = txtRecords.flat();
          verified = flat.some((entry) => entry.includes(rec.dnsVerificationTxt));
          if (!verified) errMsg = `TXT record ${rec.dnsVerificationTxt} not found on DNS`;
        } catch (err) {
          errMsg = err instanceof Error ? err.message : 'DNS lookup failed';
        }
      }
      return tx.tenantDomain.update({
        where: { id: rec.id },
        data: {
          status: verified ? 'VERIFIED' : 'FAILED',
          sslStatus: verified ? 'ACTIVE' : 'PENDING',
          lastVerifiedAt: new Date(),
          lastError: errMsg,
        },
      });
    });
  }

  async setPrimaryDomain(actor: JwtPayload, institutionId: string, domainId: string) {
    this.assertPlatformOwner(actor);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const target = await tx.tenantDomain.findFirst({ where: { id: domainId, institutionId } });
      if (!target) throw new NotFoundException('Domain record not found');
      await tx.tenantDomain.updateMany({ where: { institutionId }, data: { isPrimary: false } });
      const updated = await tx.tenantDomain.update({ where: { id: domainId }, data: { isPrimary: true } });
      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'DOMAIN_SET_PRIMARY', entity: 'TenantDomain', entityId: domainId, institutionId, metadata: { domain: target.domain } },
      });
      return updated;
    });
  }

  async removeDomain(actor: JwtPayload, institutionId: string, domainId: string) {
    this.assertPlatformOwner(actor);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const target = await tx.tenantDomain.findFirst({ where: { id: domainId, institutionId } });
      if (!target) throw new NotFoundException('Domain record not found');
      await tx.tenantDomain.delete({ where: { id: domainId } });
      await this.prisma.platformAuditLog.create({
        data: { actorId: actor.sub, actorRole: actor.role, action: 'DOMAIN_REMOVED', entity: 'TenantDomain', entityId: domainId, institutionId, metadata: { domain: target.domain } },
      });
      return { removed: true, domain: target.domain };
    });
  }

  // ---------- PROFITABILITY, COST-BASED PRICING, USAGE METERING & FORECASTING ----------

  async getProfitabilitySummary(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    await this.ensureBaselineCatalog();

    const [company, expenses, institutions] = await Promise.all([
      this.prisma.platformCompany.findFirst(),
      this.prisma.platformExpense.findMany({ orderBy: { expenseDate: 'desc' } }),
      this.prisma.institution.findMany({ select: { id: true, code: true, name: true, lifecycleStatus: true } }),
    ]);

    const perTenant = await Promise.all(
      institutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const [sub, invs, usage] = await Promise.all([
            tx.tenantSubscription.findUnique({ where: { institutionId: inst.id } }),
            tx.subscriptionInvoice.findMany({
              where: { institutionId: inst.id, status: { not: 'CANCELLED' } },
              select: { institutionId: true, totalAmountPaise: true, paidAmountPaise: true, status: true },
            }),
            tx.usageRecord.findMany({
              where: { institutionId: inst.id },
              select: { institutionId: true, metricKey: true, quantity: true, providerCostPaise: true },
            }),
          ]);
          return { sub, invs, usage };
        }),
      ),
    );

    const subscriptions = perTenant.flatMap((t) => (t.sub ? [t.sub] : []));
    const invoices = perTenant.flatMap((t) => t.invs);
    const usageRows = perTenant.flatMap((t) => t.usage);

    let mrrPaise = 0;
    let cancelledCount = 0;
    for (const s of subscriptions) {
      if (s.status === 'CANCELLED' || s.status === 'EXPIRED') cancelledCount++;
      if (s.status === 'ACTIVE' || s.status === 'TRIALING') {
        mrrPaise +=
          s.billingCycle === 'ANNUAL'
            ? Math.round(s.contractPricePaise / 12)
            : s.billingCycle === 'QUARTERLY'
              ? Math.round(s.contractPricePaise / 3)
              : s.contractPricePaise;
      }
    }

    const recognizedRevenuePaise = invoices.reduce((sum, i) => sum + Number(i.totalAmountPaise || 0), 0);
    const cashCollectedPaise = invoices.reduce((sum, i) => sum + Number(i.paidAmountPaise || 0), 0);
    const outstandingReceivablesPaise = Math.max(0, recognizedRevenuePaise - cashCollectedPaise);

    const meteredDirectCostPaise = usageRows.reduce((sum, u) => sum + Number(u.providerCostPaise || 0), 0);
    const recordedExpensesPaise = expenses.reduce((sum, e) => sum + e.amountPaise, 0);
    const directInfraCostPaise = meteredDirectCostPaise + expenses.filter((e) => e.category === 'INFRASTRUCTURE').reduce((s, e) => s + e.amountPaise, 0);
    const grossProfitPaise = recognizedRevenuePaise - directInfraCostPaise;
    const operatingProfitPaise = recognizedRevenuePaise - (meteredDirectCostPaise + recordedExpensesPaise);
    const grossMarginBps = recognizedRevenuePaise > 0 ? Math.round((grossProfitPaise * 10000) / recognizedRevenuePaise) : 0;
    const operatingMarginBps = recognizedRevenuePaise > 0 ? Math.round((operatingProfitPaise * 10000) / recognizedRevenuePaise) : 0;
    const arpuPaise = institutions.length > 0 ? Math.round(mrrPaise / institutions.length) : 0;
    const churnRateBps = subscriptions.length > 0 ? Math.round((cancelledCount * 10000) / subscriptions.length) : 0;

    // Customer profitability classification (strictly internal Platform Owner view)
    const customerProfitability = institutions.map((inst) => {
      const sub = subscriptions.find((s) => s.institutionId === inst.id);
      const rev = invoices.filter((i) => i.institutionId === inst.id).reduce((s, i) => s + Number(i.totalAmountPaise), 0);
      const paid = invoices.filter((i) => i.institutionId === inst.id).reduce((s, i) => s + Number(i.paidAmountPaise), 0);
      const directCost =
        usageRows.filter((u) => u.institutionId === inst.id).reduce((s, u) => s + Number(u.providerCostPaise), 0) +
        expenses.filter((e) => e.institutionId === inst.id).reduce((s, e) => s + e.amountPaise, 0);
      const profit = rev - directCost;
      const marginBps = rev > 0 ? Math.round((profit * 10000) / rev) : 0;
      const targetBps = company?.targetMarginBps ?? 8000;
      const classification =
        profit < 0
          ? 'LOSS_MAKING'
          : rev === 0
            ? 'NEEDS_REVIEW'
            : marginBps >= targetBps
              ? 'HIGHLY_PROFITABLE'
              : marginBps >= 5000
                ? 'PROFITABLE'
                : 'BELOW_TARGET_MARGIN';

      return {
        institutionId: inst.id,
        code: inst.code,
        name: inst.name,
        lifecycleStatus: inst.lifecycleStatus,
        planCode: sub?.planCode || 'NONE',
        recognizedRevenuePaise: rev,
        cashCollectedPaise: paid,
        outstandingPaise: Math.max(0, rev - paid),
        directCostPaise: directCost,
        grossProfitPaise: profit,
        grossMarginBps: marginBps,
        classification,
      };
    });

    return {
      companyTargetMarginBps: company?.targetMarginBps ?? 8000,
      mrrPaise,
      arrPaise: mrrPaise * 12,
      recognizedRevenuePaise,
      cashCollectedPaise,
      outstandingReceivablesPaise,
      directInfraCostPaise,
      totalRecordedExpensesPaise: recordedExpensesPaise,
      grossProfitPaise,
      grossMarginBps,
      operatingProfitPaise,
      operatingMarginBps,
      arpuPaise,
      churnRateBps,
      retentionRateBps: 10000 - churnRateBps,
      customerProfitability,
      expenses,
    };
  }

  async addPlatformExpense(
    actor: JwtPayload,
    dto: { category: string; vendorName: string; description: string; institutionId?: string; amountPaise: number; expenseDate?: string },
  ) {
    this.assertPlatformOwner(actor);
    return this.prisma.platformExpense.create({
      data: {
        category: dto.category.trim().toUpperCase(),
        vendorName: dto.vendorName.trim(),
        description: dto.description.trim(),
        institutionId: dto.institutionId || null,
        amountPaise: Math.max(1, Math.round(dto.amountPaise)),
        expenseDate: dto.expenseDate ? new Date(dto.expenseDate) : new Date(),
        approvedById: actor.sub,
      },
    });
  }

  async calculateCostBasedPrice(
    actor: JwtPayload,
    dto: {
      hostingPaise?: number;
      databasePaise?: number;
      redisPaise?: number;
      storagePaise?: number;
      commsPaise?: number;
      aiOcrPaise?: number;
      supportPaise?: number;
      targetMarginBps?: number;
      proposedPricePaise?: number;
    },
  ) {
    this.assertPlatformOwner(actor);
    const directCostPaise =
      Math.max(0, Math.round(dto.hostingPaise || 120000)) +
      Math.max(0, Math.round(dto.databasePaise || 110000)) +
      Math.max(0, Math.round(dto.redisPaise || 30000)) +
      Math.max(0, Math.round(dto.storagePaise || 40000)) +
      Math.max(0, Math.round(dto.commsPaise || 60000)) +
      Math.max(0, Math.round(dto.aiOcrPaise || 80000)) +
      Math.max(0, Math.round(dto.supportPaise || 150000));
    const targetMarginBps = Math.min(9500, Math.max(1000, Math.round(dto.targetMarginBps || 8000)));
    const recommendedSellingPricePaise = computeRecommendedPricePaise(directCostPaise, targetMarginBps);
    const proposed = dto.proposedPricePaise !== undefined ? Math.round(dto.proposedPricePaise) : recommendedSellingPricePaise;
    const belowThreshold = proposed < recommendedSellingPricePaise;
    return {
      directCostPaise,
      targetMarginBps,
      recommendedSellingPricePaise,
      proposedPricePaise: proposed,
      actualMarginBps: proposed > 0 ? Math.round(((proposed - directCostPaise) * 10000) / proposed) : 0,
      belowThreshold,
      warning: belowThreshold ? `Proposed price is below minimum recommended threshold (${recommendedSellingPricePaise} paise) for ${(targetMarginBps / 100).toFixed(1)}% target gross margin.` : null,
    };
  }

  async runForecastScenario(
    actor: JwtPayload,
    dto: {
      name: string;
      scenarioType?: string;
      initialColleges: number;
      avgStudentsPerCollege?: number;
      avgMonthlyFeePaise: number;
      avgDiscountBps?: number;
      monthlyGrowthBps: number;
      monthlyChurnBps: number;
      infraMonthlyPaise: number;
      payrollMonthlyPaise: number;
      marketingMonthlyPaise: number;
      commsAiMonthlyPaise: number;
      otherOpexMonthlyPaise: number;
      cacPaise: number;
      months?: number;
    },
  ) {
    this.assertPlatformOwner(actor);
    const projection = buildForecastTrajectory({ ...dto, avgDiscountBps: dto.avgDiscountBps ?? 0 });
    const saved = await this.prisma.financialForecastScenario.create({
      data: {
        name: dto.name.trim(),
        scenarioType: (dto.scenarioType || 'EXPECTED').toUpperCase(),
        initialColleges: dto.initialColleges,
        avgStudentsPerCollege: dto.avgStudentsPerCollege || 1500,
        avgMonthlyFeePaise: dto.avgMonthlyFeePaise,
        avgDiscountBps: dto.avgDiscountBps || 0,
        monthlyGrowthBps: dto.monthlyGrowthBps,
        monthlyChurnBps: dto.monthlyChurnBps,
        infraMonthlyPaise: dto.infraMonthlyPaise,
        payrollMonthlyPaise: dto.payrollMonthlyPaise,
        marketingMonthlyPaise: dto.marketingMonthlyPaise,
        commsAiMonthlyPaise: dto.commsAiMonthlyPaise,
        otherOpexMonthlyPaise: dto.otherOpexMonthlyPaise,
        cacPaise: dto.cacPaise,
        projectionJson: projection as unknown as object,
        createdById: actor.sub,
      },
    });
    return { scenario: saved, projection };
  }

  async listForecastScenarios(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    return this.prisma.financialForecastScenario.findMany({ orderBy: { createdAt: 'desc' } });
  }

  // ---------- USAGE METERING & QUOTA ALERTS (50%, 75%, 90%, 100%) ----------

  async recordUsageMetric(institutionId: string, metricKey: string, deltaQty: number, unitCostPaise = 0) {
    const periodMonth = this.currentPeriodMonth();
    const costDelta = Math.max(0, Math.round(deltaQty * unitCostPaise));

    return this.prisma.withTenant(institutionId, async (tx) => {
      const rec = await tx.usageRecord.upsert({
        where: { institutionId_periodMonth_metricKey: { institutionId, periodMonth, metricKey } },
        update: { quantity: { increment: deltaQty }, providerCostPaise: { increment: costDelta } },
        create: { institutionId, periodMonth, metricKey, quantity: deltaQty, providerCostPaise: costDelta },
      });

      const quota = await tx.usageQuota.findUnique({ where: { institutionId } });
      if (quota) {
        const cap =
          metricKey === 'AI_QUERIES'
            ? quota.maxAiQueries
            : metricKey === 'OCR_PAGES'
              ? quota.maxOcrPages
              : metricKey === 'EMAILS'
                ? quota.maxEmails
                : metricKey === 'SMS'
                  ? quota.maxSms
                  : metricKey === 'WHATSAPP'
                    ? quota.maxWhatsapp
                    : metricKey === 'STORAGE_MB'
                      ? quota.maxStorageMb
                      : 0;
        if (cap > 0) {
          const pct = Math.floor((rec.quantity * 100) / cap);
          for (const threshold of [50, 75, 90, 100]) {
            if (pct >= threshold) {
              await tx.usageAlert.upsert({
                where: {
                  institutionId_periodMonth_metricKey_thresholdPct: {
                    institutionId,
                    periodMonth,
                    metricKey,
                    thresholdPct: threshold,
                  },
                },
                update: {},
                create: { institutionId, periodMonth, metricKey, thresholdPct: threshold },
              });
            }
          }
        }
      }
      return rec;
    });
  }

  // ---------- COMPANY SALES CRM, SUPPORT & CAMPCHAMP CONFIG ----------

  async listSalesLeads(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    return this.prisma.salesLead.findMany({ include: { proposals: true }, orderBy: { createdAt: 'desc' } });
  }

  async updateSalesLead(
    actor: JwtPayload,
    leadId: string,
    dto: {
      stage?: string;
      notes?: string;
      expectedAcvPaise?: number;
      cacPaise?: number;
      contractRef?: string;
      demoScheduledAt?: string;
      followUpAt?: string;
      assignedSalesUserId?: string;
    },
  ) {
    this.assertPlatformOwner(actor);
    return this.prisma.salesLead.update({
      where: { id: leadId },
      data: {
        ...(dto.stage ? { stage: dto.stage } : {}),
        ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
        ...(dto.expectedAcvPaise !== undefined ? { expectedAcvPaise: Math.round(dto.expectedAcvPaise) } : {}),
        ...(dto.cacPaise !== undefined ? { cacPaise: Math.max(0, Math.round(dto.cacPaise)) } : {}),
        ...(dto.contractRef !== undefined ? { contractRef: dto.contractRef } : {}),
        ...(dto.demoScheduledAt ? { demoScheduledAt: new Date(dto.demoScheduledAt) } : {}),
        ...(dto.followUpAt ? { followUpAt: new Date(dto.followUpAt) } : {}),
        ...(dto.assignedSalesUserId !== undefined ? { assignedSalesUserId: dto.assignedSalesUserId || null } : {}),
      },
    });
  }

  async createSalesProposal(actor: JwtPayload, leadId: string, dto: { planCode: string; billingCycle: string; quotedPaise: number; discountBps?: number; notes?: string }) {
    this.assertPlatformOwner(actor);
    const proposalNumber = `PRP-${this.getFinancialYear()}-${randomBytes(3).toString('hex').toUpperCase()}`;
    return this.prisma.salesProposal.create({
      data: {
        leadId,
        proposalNumber,
        planCode: dto.planCode.toUpperCase(),
        billingCycle: dto.billingCycle.toUpperCase(),
        quotedPaise: Math.max(0, Math.round(dto.quotedPaise)),
        discountBps: Math.max(0, Math.round(dto.discountBps || 0)),
        discountApprovedBy: actor.sub,
        status: 'SENT',
        notes: dto.notes || null,
      },
    });
  }

  async listSupportTickets(actor: JwtPayload) {
    this.assertPlatformOwner(actor);
    const institutions = await this.prisma.institution.findMany({
      select: { id: true, code: true, name: true },
    });
    const perTenant = await Promise.all(
      institutions.map((inst) =>
        this.prisma.withTenant(inst.id, async (tx) => {
          const items = await tx.tenantSupportRequest.findMany({
            where: { institutionId: inst.id },
            orderBy: { createdAt: 'desc' },
          });
          return items.map((sr) => ({ ...sr, institution_code: inst.code, institution_name: inst.name }));
        }),
      ),
    );
    return perTenant
      .flat()
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async updateSupportTicket(actor: JwtPayload, institutionId: string, ticketId: string, dto: { status: string; resolutionNotes?: string }) {
    this.assertPlatformOwner(actor);
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.tenantSupportRequest.update({
        where: { id: ticketId },
        data: { status: dto.status.toUpperCase(), resolutionNotes: dto.resolutionNotes || null, assignedEngineerId: actor.sub },
      }),
    );
  }

  async getTenantSelfService(user: JwtPayload) {
    const institutionId = user.institutionId;
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [inst, sub, entitlements, quota, usage, alerts, domains, invoices, payments, tickets, addons] = await Promise.all([
        tx.institution.findUnique({ where: { id: institutionId }, select: { code: true, name: true, lifecycleStatus: true, accessPolicy: true, brandColor: true } }),
        tx.tenantSubscription.findUnique({ where: { institutionId } }),
        tx.tenantEntitlement.findMany({ where: { institutionId }, orderBy: { moduleKey: 'asc' } }),
        tx.usageQuota.findUnique({ where: { institutionId } }),
        tx.usageRecord.findMany({ where: { institutionId, periodMonth: this.currentPeriodMonth() } }),
        tx.usageAlert.findMany({ where: { institutionId, periodMonth: this.currentPeriodMonth() } }),
        tx.tenantDomain.findMany({ where: { institutionId } }),
        tx.subscriptionInvoice.findMany({ where: { institutionId }, orderBy: { issuedAt: 'desc' } }),
        tx.subscriptionPayment.findMany({ where: { institutionId }, orderBy: { paidAt: 'desc' } }),
        tx.tenantSupportRequest.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
        tx.tenantAddOnSubscription.findMany({ where: { institutionId } }),
      ]);
      return { institution: inst, subscription: sub, entitlements, quota, usage, alerts, domains, invoices, payments, tickets, addons };
    });
  }

  async submitTenantSupportOrUpgradeRequest(
    user: JwtPayload,
    dto: { requestType: string; priority?: string; subject: string; description: string },
  ) {
    return this.prisma.withTenant(user.institutionId, (tx) =>
      tx.tenantSupportRequest.create({
        data: {
          institutionId: user.institutionId,
          requesterId: user.sub,
          requestType: dto.requestType.trim().toUpperCase(),
          priority: (dto.priority || 'MEDIUM').toUpperCase(),
          subject: dto.subject.trim(),
          description: dto.description.trim(),
          slaDueAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      }),
    );
  }

  async grantTimedSupportAccess(user: JwtPayload, dto: { supportEngineerId: string; purpose: string; hours?: number }) {
    return this.prisma.withTenant(user.institutionId, async (tx) => {
      const hrs = Math.max(1, Math.min(48, Number(dto.hours || 4)));
      const grant = await tx.supportAccessGrant.create({
        data: {
          institutionId: user.institutionId,
          authorizedById: user.sub,
          supportEngineerId: dto.supportEngineerId,
          purpose: dto.purpose.trim(),
          expiresAt: new Date(Date.now() + hrs * 3600000),
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId: user.institutionId,
          actorId: user.sub,
          action: 'SUPPORT_ACCESS_GRANTED',
          entity: 'SupportAccessGrant',
          entityId: grant.id,
          metadata: { purpose: dto.purpose, hours: hrs },
        },
      });
      return grant;
    });
  }

  async getTenantCampChampConfig(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const cfg = await tx.tenantCampChampConfig.findUnique({ where: { institutionId } });
      return cfg || { assistantName: 'CampChamp', supportedLanguages: ['en'], knowledgeBaseJson: [], faqJson: [], aiAllowanceQueries: 2000 };
    });
  }

  async updateTenantCampChampConfig(
    user: JwtPayload,
    dto: { assistantName?: string; welcomeMessage?: string; contactDetails?: string; supportedLanguages?: string[]; faqJson?: unknown; knowledgeBaseJson?: unknown },
  ) {
    return this.prisma.withTenant(user.institutionId, (tx) =>
      tx.tenantCampChampConfig.upsert({
        where: { institutionId: user.institutionId },
        update: {
          ...(dto.assistantName ? { assistantName: dto.assistantName.trim() } : {}),
          ...(dto.welcomeMessage !== undefined ? { welcomeMessage: dto.welcomeMessage } : {}),
          ...(dto.contactDetails !== undefined ? { contactDetails: dto.contactDetails } : {}),
          ...(dto.supportedLanguages ? { supportedLanguages: dto.supportedLanguages } : {}),
          ...(dto.faqJson ? { faqJson: dto.faqJson as object } : {}),
          ...(dto.knowledgeBaseJson ? { knowledgeBaseJson: dto.knowledgeBaseJson as object } : {}),
        },
        create: {
          institutionId: user.institutionId,
          assistantName: dto.assistantName?.trim() || 'CampChamp',
          welcomeMessage: dto.welcomeMessage || null,
          contactDetails: dto.contactDetails || null,
          supportedLanguages: dto.supportedLanguages || ['en'],
          faqJson: (dto.faqJson as object) || [],
          knowledgeBaseJson: (dto.knowledgeBaseJson as object) || [],
        },
      }),
    );
  }
}
