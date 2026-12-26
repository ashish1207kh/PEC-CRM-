import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../rbac/audit.service';

export interface CampaignCsvRow {
  code: string;
  name: string;
  channel: string;
  sourceTag: string;
  utmCampaign?: string;
  programmeInterest?: string;
  intakeYear?: string;
  budgetInr?: number;
  spendInr?: number;
  spendDate?: string;
}

const SMALL_GROUP_THRESHOLD = 5;

@Injectable()
export class MarketingService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  listCampaigns(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [campaigns, spendAgg, enqs] = await Promise.all([
        tx.marketingCampaign.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
        tx.campaignSpendEntry.groupBy({ by: ['campaignId'], where: { institutionId }, _sum: { amountPaise: true } }),
        tx.admissionEnquiry.findMany({
          where: { institutionId },
          select: { id: true, campaignId: true, source: true, stage: true, convertedStudent: true },
        }),
      ]);

      const spendMap = new Map(spendAgg.map((s) => [s.campaignId, s._sum.amountPaise ?? 0]));
      return campaigns.map((c) => {
        const attributed = enqs.filter((e) => e.campaignId === c.id || e.source === c.sourceTag);
        const admitted = attributed.filter((e) => Boolean(e.convertedStudent) || e.stage === 'ADMITTED');
        const totalSpendPaise = spendMap.get(c.id) ?? 0;
        return {
          ...c,
          totalSpendPaise,
          attributedLeads: attributed.length,
          admittedCount: admitted.length,
          conversionRatePct: attributed.length > 0 ? Math.round((admitted.length / attributed.length) * 1000) / 10 : null,
        };
      });
    });
  }

  createCampaign(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: {
      code: string;
      name: string;
      channel: string;
      sourceTag: string;
      utmCampaign?: string;
      programmeInterest?: string;
      intakeYear?: string;
      budgetPaise?: number;
    },
  ) {
    if (!dto.code?.trim() || !dto.name?.trim() || !dto.sourceTag?.trim()) {
      throw new BadRequestException('Campaign code, name, and sourceTag are required');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const dup = await tx.marketingCampaign.findUnique({
        where: { institutionId_code: { institutionId, code: dto.code.trim().toUpperCase() } },
      });
      if (dup) throw new ConflictException(`Campaign code ${dto.code} already exists`);

      const created = await tx.marketingCampaign.create({
        data: {
          institutionId,
          code: dto.code.trim().toUpperCase(),
          name: dto.name.trim(),
          channel: (dto.channel || 'Digital').trim(),
          sourceTag: dto.sourceTag.trim(),
          utmCampaign: dto.utmCampaign?.trim() || null,
          programmeInterest: dto.programmeInterest?.trim() || null,
          intakeYear: dto.intakeYear?.trim() || '2026-27',
          budgetPaise: Math.max(0, Math.round(dto.budgetPaise ?? 0)),
          createdBy: actorId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'marketing',
        action: 'MARKETING_CAMPAIGN_CREATED',
        entity: 'MarketingCampaign',
        entityId: created.id,
        metadata: { code: created.code, sourceTag: created.sourceTag },
      });
      return created;
    });
  }

  updateCampaign(
    institutionId: string,
    actorId: string,
    actorRole: string,
    id: string,
    dto: { name?: string; status?: string; budgetPaise?: number; programmeInterest?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.marketingCampaign.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('Campaign not found');
      const updated = await tx.marketingCampaign.update({
        where: { id },
        data: {
          ...(dto.name ? { name: dto.name.trim() } : {}),
          ...(dto.status ? { status: dto.status } : {}),
          ...(typeof dto.budgetPaise === 'number' ? { budgetPaise: Math.max(0, Math.round(dto.budgetPaise)) } : {}),
          ...(dto.programmeInterest !== undefined ? { programmeInterest: dto.programmeInterest } : {}),
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'marketing',
        action: 'MARKETING_CAMPAIGN_UPDATED',
        entity: 'MarketingCampaign',
        entityId: id,
      });
      return updated;
    });
  }

  listSpend(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.campaignSpendEntry.findMany({
        where: { institutionId },
        include: { campaign: { select: { code: true, name: true, channel: true } } },
        orderBy: { spendDate: 'desc' },
      }),
    );
  }

  recordSpend(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { campaignId: string; spendDate: string; amountInr: number; notes?: string },
  ) {
    if (!dto.campaignId || !(dto.amountInr > 0)) {
      throw new BadRequestException('Valid campaign and positive INR amount are required');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const camp = await tx.marketingCampaign.findFirst({ where: { id: dto.campaignId, institutionId } });
      if (!camp) throw new NotFoundException('Campaign not found');
      const spend = await tx.campaignSpendEntry.create({
        data: {
          institutionId,
          campaignId: camp.id,
          spendDate: dto.spendDate ? new Date(dto.spendDate) : new Date(),
          amountPaise: Math.round(dto.amountInr * 100),
          currency: 'INR',
          notes: dto.notes?.trim() || null,
          recordedBy: actorId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'marketing',
        action: 'MARKETING_SPEND_RECORDED',
        entity: 'CampaignSpendEntry',
        entityId: spend.id,
        metadata: { campaignCode: camp.code, amountPaise: spend.amountPaise, currency: 'INR' },
      });
      return spend;
    });
  }

  async previewImport(institutionId: string, rows: CampaignCsvRow[]) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existingCodes = new Set(
        (await tx.marketingCampaign.findMany({ where: { institutionId }, select: { code: true } })).map((c) => c.code),
      );
      const seenBatchCodes = new Set<string>();
      const valid: CampaignCsvRow[] = [];
      const errors: Array<{ row: number; code: string; reason: string }> = [];

      rows.forEach((r, idx) => {
        const code = (r.code || '').trim().toUpperCase();
        if (!code || !r.name?.trim() || !r.sourceTag?.trim()) {
          errors.push({ row: idx + 1, code: code || '(blank)', reason: 'Missing code, name, or sourceTag' });
        } else if (seenBatchCodes.has(code)) {
          errors.push({ row: idx + 1, code, reason: 'Duplicate campaign code inside CSV batch' });
        } else {
          seenBatchCodes.add(code);
          valid.push({ ...r, code });
        }
      });

      return {
        totalRows: rows.length,
        validCount: valid.length,
        errorCount: errors.length,
        updatesExistingCount: valid.filter((v) => existingCodes.has(v.code)).length,
        valid,
        errors,
      };
    });
  }

  async commitImport(
    institutionId: string,
    actorId: string,
    actorRole: string,
    fileName: string,
    rows: CampaignCsvRow[],
  ) {
    const preview = await this.previewImport(institutionId, rows);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const batch = await tx.campaignImportBatch.create({
        data: {
          institutionId,
          fileName: fileName || 'campaign-import.csv',
          totalRows: preview.totalRows,
          importedRows: preview.validCount,
          skippedRows: preview.errorCount,
          errorsJson: preview.errors as unknown as Prisma.InputJsonValue,
          importedBy: actorId,
        },
      });

      for (const r of preview.valid) {
        const camp = await tx.marketingCampaign.upsert({
          where: { institutionId_code: { institutionId, code: r.code } },
          update: {
            name: r.name.trim(),
            channel: (r.channel || 'Digital').trim(),
            sourceTag: r.sourceTag.trim(),
            utmCampaign: r.utmCampaign?.trim() || null,
            programmeInterest: r.programmeInterest?.trim() || null,
            intakeYear: r.intakeYear?.trim() || '2026-27',
            ...(typeof r.budgetInr === 'number' ? { budgetPaise: Math.max(0, Math.round(r.budgetInr * 100)) } : {}),
          },
          create: {
            institutionId,
            code: r.code,
            name: r.name.trim(),
            channel: (r.channel || 'Digital').trim(),
            sourceTag: r.sourceTag.trim(),
            utmCampaign: r.utmCampaign?.trim() || null,
            programmeInterest: r.programmeInterest?.trim() || null,
            intakeYear: r.intakeYear?.trim() || '2026-27',
            budgetPaise: Math.max(0, Math.round((r.budgetInr ?? 0) * 100)),
            createdBy: actorId,
          },
        });

        if (r.spendInr && r.spendInr > 0) {
          await tx.campaignSpendEntry.create({
            data: {
              institutionId,
              campaignId: camp.id,
              spendDate: r.spendDate ? new Date(r.spendDate) : new Date(),
              amountPaise: Math.round(r.spendInr * 100),
              currency: 'INR',
              notes: `Imported via batch ${batch.fileName}`,
              importBatchId: batch.id,
              recordedBy: actorId,
            },
          });
        }
      }

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'marketing',
        action: 'MARKETING_IMPORT_COMMITTED',
        entity: 'CampaignImportBatch',
        entityId: batch.id,
        metadata: { fileName: batch.fileName, importedRows: batch.importedRows, skippedRows: batch.skippedRows },
      });

      return { batch, errors: preview.errors };
    });
  }

  listImportBatches(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.campaignImportBatch.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' }, take: 25 }),
    );
  }

  async getFunnelReport(institutionId: string, actorRole: string, intakeYear?: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [campaigns, spendAgg, enqs] = await Promise.all([
        tx.marketingCampaign.findMany({
          where: { institutionId, ...(intakeYear ? { intakeYear } : {}) },
          orderBy: { createdAt: 'desc' },
        }),
        tx.campaignSpendEntry.groupBy({ by: ['campaignId'], where: { institutionId }, _sum: { amountPaise: true } }),
        tx.admissionEnquiry.findMany({
          where: { institutionId, ...(intakeYear ? { intakeYear } : {}) },
          // Strictly NO personal contact fields fetched for marketing report
          select: { id: true, source: true, stage: true, campaignId: true, courseInterest: true, convertedStudent: true },
        }),
      ]);

      const spendMap = new Map(spendAgg.map((s) => [s.campaignId, s._sum.amountPaise ?? 0]));
      const applySuppression = actorRole === Role.DIGITAL_MARKETING;

      const bySource = new Map<string, { source: string; leads: number; admitted: number }>();
      for (const e of enqs) {
        const key = e.source || 'Unknown Source';
        const cur = bySource.get(key) ?? { source: key, leads: 0, admitted: 0 };
        cur.leads += 1;
        if (Boolean(e.convertedStudent) || e.stage === 'ADMITTED') cur.admitted += 1;
        bySource.set(key, cur);
      }

      const sourceRows = Array.from(bySource.values()).map((row) => {
        const suppressed = applySuppression && row.leads > 0 && row.leads < SMALL_GROUP_THRESHOLD;
        return {
          source: row.source,
          leads: suppressed ? null : row.leads,
          admitted: suppressed ? null : row.admitted,
          suppressed,
          displayLeads: suppressed ? `< ${SMALL_GROUP_THRESHOLD} (suppressed)` : String(row.leads),
          conversionRate:
            suppressed || row.leads === 0 ? 'UNAVAILABLE' : `${Math.round((row.admitted / row.leads) * 1000) / 10}%`,
        };
      });

      const campaignMetrics = campaigns.map((c) => {
        const attributed = enqs.filter((e) => e.campaignId === c.id || e.source === c.sourceTag);
        const leadsCount = attributed.length;
        const admittedCount = attributed.filter((e) => Boolean(e.convertedStudent) || e.stage === 'ADMITTED').length;
        const spendPaise = spendMap.get(c.id) ?? 0;
        const suppressed = applySuppression && leadsCount > 0 && leadsCount < SMALL_GROUP_THRESHOLD;

        return {
          id: c.id,
          code: c.code,
          name: c.name,
          channel: c.channel,
          intakeYear: c.intakeYear,
          spendPaise,
          suppressed,
          leadsCount: suppressed ? null : leadsCount,
          admittedCount: suppressed ? null : admittedCount,
          conversionRate:
            suppressed || leadsCount === 0 ? 'UNAVAILABLE' : `${Math.round((admittedCount / leadsCount) * 1000) / 10}%`,
          costPerLeadPaise: !suppressed && leadsCount > 0 && spendPaise > 0 ? Math.round(spendPaise / leadsCount) : null,
          costPerAdmissionPaise:
            !suppressed && admittedCount > 0 && spendPaise > 0 ? Math.round(spendPaise / admittedCount) : null,
        };
      });

      const totalSpendPaise = Array.from(spendMap.values()).reduce((a, b) => a + b, 0);
      const totalAdmitted = enqs.filter((e) => Boolean(e.convertedStudent) || e.stage === 'ADMITTED').length;

      return {
        generatedAt: new Date().toISOString(),
        cohort: intakeYear || 'All Intakes',
        attributionModel: 'First-touch UTM / Explicit Source Tag (aggregate only; zero applicant PII)',
        currency: 'INR',
        smallGroupThreshold: SMALL_GROUP_THRESHOLD,
        totals: {
          totalCampaigns: campaigns.length,
          totalSpendPaise,
          totalLeads: enqs.length,
          totalAdmitted,
          overallConversionRate:
            enqs.length > 0 ? `${Math.round((totalAdmitted / enqs.length) * 1000) / 10}%` : 'UNAVAILABLE',
          costPerLeadPaise: enqs.length > 0 && totalSpendPaise > 0 ? Math.round(totalSpendPaise / enqs.length) : null,
          costPerAdmissionPaise:
            totalAdmitted > 0 && totalSpendPaise > 0 ? Math.round(totalSpendPaise / totalAdmitted) : null,
        },
        sourceBreakdown: sourceRows,
        campaignMetrics,
      };
    });
  }

  listIntegrations() {
    const check = (envKey: string) => (process.env[envKey]?.trim() ? 'CONNECTED' : 'PENDING_CREDENTIALS');
    return [
      {
        channel: 'WEBSITE_FORMS',
        label: 'College Website Admission Forms',
        status: 'CONNECTED',
        endpoint: '/api/v1/public/enquiries',
        note: 'Active on campus web portal with UTM attribution.',
      },
      {
        channel: 'GOOGLE_ADS',
        label: 'Google Ads Lead Form Webhook',
        status: check('GOOGLE_ADS_WEBHOOK_KEY'),
        endpoint: 'External Provider API',
        note: 'Configure GOOGLE_ADS_WEBHOOK_KEY and institutional internet egress policy to sync.',
      },
      {
        channel: 'META_LEAD_FORMS',
        label: 'Meta Lead Ads Webhook',
        status: check('META_LEAD_APP_SECRET'),
        endpoint: 'External Provider API',
        note: 'Configure META_LEAD_APP_SECRET to enable verified Meta lead ingestion.',
      },
      {
        channel: 'WHATSAPP_BUSINESS',
        label: 'Authorized WhatsApp Business API',
        status: check('WHATSAPP_API_TOKEN'),
        endpoint: 'External Provider API',
        note: 'Configure WHATSAPP_API_TOKEN and opt-in templates before activation.',
      },
      {
        channel: 'EMAIL',
        label: 'Institutional SMTP / Email Gateway',
        status: check('SMTP_HOST'),
        endpoint: 'SMTP Relay',
        note: 'Configure campus SMTP_HOST to send external admission notifications.',
      },
      {
        channel: 'SMS',
        label: 'DLT Approved SMS Gateway',
        status: check('SMS_PROVIDER_KEY'),
        endpoint: 'External Provider API',
        note: 'Configure DLT sender ID and SMS_PROVIDER_KEY before enabling SMS alerts.',
      },
    ];
  }
}
