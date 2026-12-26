import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../rbac/audit.service';

@Injectable()
export class GrcService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async getDashboard(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const now = new Date();
      // Auto-mark expired exceptions cleanly without mutating audit logs
      await tx.grcException.updateMany({
        where: { institutionId, status: 'APPROVED', expiresAt: { lte: now } },
        data: { status: 'EXPIRED' },
      });

      const [controls, controlTests, risks, obligations, findings, exceptions, campaigns, incidents, patches] =
        await Promise.all([
          tx.grcControl.findMany({ where: { institutionId }, orderBy: { code: 'asc' } }),
          tx.grcControlTest.findMany({ where: { institutionId }, orderBy: { testedAt: 'desc' }, take: 30 }),
          tx.grcRisk.findMany({ where: { institutionId }, orderBy: [{ residualScore: 'desc' }, { code: 'asc' }] }),
          tx.grcObligation.findMany({ where: { institutionId }, orderBy: { code: 'asc' } }),
          tx.grcFinding.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
          tx.grcException.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
          tx.accessReviewCampaign.findMany({
            where: { institutionId },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
          }),
          tx.securityIncident.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
          tx.patchRecord.findMany({ where: { institutionId }, orderBy: { updatedAt: 'desc' } }),
        ]);

      return {
        summary: {
          controlsTotal: controls.length,
          openRisks: risks.filter((r) => r.status === 'OPEN' || r.status === 'UNASSESSED').length,
          unassessedRisks: risks.filter((r) => r.status === 'UNASSESSED').length,
          openFindings: findings.filter((f) => f.status !== 'CLOSED').length,
          activeExceptions: exceptions.filter((e) => e.status === 'APPROVED').length,
          expiredExceptions: exceptions.filter((e) => e.status === 'EXPIRED').length,
          pendingReviewItems: campaigns.reduce((sum, c) => sum + c.items.filter((i) => i.decision === 'PENDING').length, 0),
          activeIncidents: incidents.filter((i) => i.status !== 'CLOSED' && i.status !== 'RESOLVED').length,
          pendingPatches: patches.filter((p) => p.status !== 'APPLIED').length,
        },
        operatingCalendar: [
          { cadence: 'Daily', focus: 'Security alerts & backup job failure checks', status: 'PROPOSED_FOR_APPROVAL' },
          { cadence: 'Weekly', focus: 'Maintenance windows & overdue GRC findings', status: 'PROPOSED_FOR_APPROVAL' },
          { cadence: 'Monthly', focus: 'Privileged access logs & campus patch evidence', status: 'PROPOSED_FOR_APPROVAL' },
          { cadence: 'Quarterly', focus: 'Access recertification campaign, staging restore drill & control testing', status: 'PROPOSED_FOR_APPROVAL' },
        ],
        controls,
        controlTests,
        risks,
        obligations,
        findings,
        exceptions,
        accessReviews: campaigns,
        incidents,
        patches,
      };
    });
  }

  createControl(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: {
      code: string;
      objective: string;
      csfFunction?: string;
      systemName: string;
      ownerRole: string;
      operatorRole: string;
      reviewerRole: string;
      frequency?: string;
      procedureText: string;
      isLegalObligation?: boolean;
    },
  ) {
    if (!dto.code?.trim() || !dto.objective?.trim()) throw new BadRequestException('Control code and objective required');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const code = dto.code.trim().toUpperCase();
      const dup = await tx.grcControl.findUnique({ where: { institutionId_code: { institutionId, code } } });
      if (dup) throw new ConflictException(`Control ${code} already exists`);

      const created = await tx.grcControl.create({
        data: {
          institutionId,
          code,
          objective: dto.objective.trim(),
          csfFunction: dto.csfFunction || 'PROTECT',
          systemName: dto.systemName || 'CampusOne',
          ownerRole: dto.ownerRole,
          operatorRole: dto.operatorRole,
          reviewerRole: dto.reviewerRole,
          frequency: dto.frequency || 'MONTHLY',
          procedureText: dto.procedureText,
          isLegalObligation: Boolean(dto.isLegalObligation),
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'GRC_CONTROL_CREATED',
        entity: 'GrcControl',
        entityId: created.id,
        metadata: { code },
      });
      return created;
    });
  }

  recordControlTest(
    institutionId: string,
    actorId: string,
    actorRole: string,
    controlId: string,
    dto: { result: 'PASS' | 'GAP' | 'NOT_TESTED'; gapNotes?: string; evidenceRef?: string; evidenceFileId?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const ctrl = await tx.grcControl.findFirst({ where: { id: controlId, institutionId } });
      if (!ctrl) throw new NotFoundException('Control not found');
      const test = await tx.grcControlTest.create({
        data: {
          institutionId,
          controlId,
          testedBy: actorId,
          result: dto.result || 'PASS',
          gapNotes: dto.gapNotes ?? null,
          evidenceRef: dto.evidenceRef ?? null,
          evidenceFileId: dto.evidenceFileId ?? null,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'GRC_CONTROL_TEST_RECORDED',
        entity: 'GrcControlTest',
        entityId: test.id,
        metadata: { controlCode: ctrl.code, result: test.result },
      });
      return test;
    });
  }

  createRisk(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: {
      code: string;
      asset: string;
      scenario: string;
      affectedPeople: string;
      likelihood: number;
      impact: number;
      existingControls?: string;
      treatment?: string;
      status?: string;
    },
  ) {
    const likelihood = Math.min(5, Math.max(1, Number(dto.likelihood || 3)));
    const impact = Math.min(5, Math.max(1, Number(dto.impact || 3)));
    const inherentScore = likelihood * impact;
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.grcRisk.create({
        data: {
          institutionId,
          code: dto.code.trim().toUpperCase(),
          asset: dto.asset.trim(),
          scenario: dto.scenario.trim(),
          affectedPeople: dto.affectedPeople.trim(),
          likelihood,
          impact,
          inherentScore,
          existingControls: dto.existingControls ?? '',
          residualScore: dto.existingControls ? Math.max(1, Math.round(inherentScore / 2)) : inherentScore,
          treatment: dto.treatment || 'MITIGATE',
          ownerUserId: actorId,
          status: dto.status || 'OPEN',
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'GRC_RISK_CREATED',
        entity: 'GrcRisk',
        entityId: created.id,
        metadata: { code: created.code, inherentScore },
      });
      return created;
    });
  }

  createFinding(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { code: string; title: string; riskId?: string; controlId?: string; ownerUserId: string; remediationPlan?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.grcFinding.create({
        data: {
          institutionId,
          code: dto.code.trim().toUpperCase(),
          title: dto.title.trim(),
          riskId: dto.riskId ?? null,
          controlId: dto.controlId ?? null,
          ownerUserId: dto.ownerUserId || actorId,
          status: 'ASSIGNED',
          remediationPlan: dto.remediationPlan ?? null,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'GRC_FINDING_CREATED',
        entity: 'GrcFinding',
        entityId: created.id,
      });
      return created;
    });
  }

  transitionFinding(
    institutionId: string,
    actorId: string,
    actorRole: string,
    id: string,
    dto: { status: 'REMEDIATED' | 'VERIFIED' | 'CLOSED' | 'RETURNED'; remediationPlan?: string; closureEvidenceFileId?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const finding = await tx.grcFinding.findFirst({ where: { id, institutionId } });
      if (!finding) throw new NotFoundException('Finding not found');

      if ((dto.status === 'VERIFIED' || dto.status === 'CLOSED') && finding.ownerUserId === actorId) {
        throw new ForbiddenException('Independent verification required: finding owner cannot verify or close their own remediation');
      }
      if (dto.status === 'CLOSED' && !dto.closureEvidenceFileId && !finding.closureEvidenceFileId) {
        throw new BadRequestException('Closure evidence document or verified attachment is required before closing a finding');
      }

      const updated = await tx.grcFinding.update({
        where: { id },
        data: {
          status: dto.status,
          ...(dto.remediationPlan ? { remediationPlan: dto.remediationPlan } : {}),
          ...(dto.closureEvidenceFileId ? { closureEvidenceFileId: dto.closureEvidenceFileId } : {}),
          ...(dto.status === 'VERIFIED' ? { verifiedBy: actorId } : {}),
          ...(dto.status === 'CLOSED' ? { closedBy: actorId } : {}),
        },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: `GRC_FINDING_${dto.status}`,
        entity: 'GrcFinding',
        entityId: id,
      });
      return updated;
    });
  }

  requestException(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { code: string; controlCode: string; reason: string; compensatingControl: string; expiresAt: string },
  ) {
    const exp = new Date(dto.expiresAt);
    if (Number.isNaN(exp.getTime()) || exp <= new Date()) {
      throw new BadRequestException('Exception expiry date must be in the future');
    }
    if (!dto.compensatingControl?.trim()) {
      throw new BadRequestException('Compensating control is mandatory for any risk exception');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.grcException.create({
        data: {
          institutionId,
          code: dto.code.trim().toUpperCase(),
          controlCode: dto.controlCode.trim().toUpperCase(),
          reason: dto.reason.trim(),
          compensatingControl: dto.compensatingControl.trim(),
          requestedBy: actorId,
          status: 'PENDING',
          expiresAt: exp,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'GRC_EXCEPTION_REQUESTED',
        entity: 'GrcException',
        entityId: created.id,
      });
      return created;
    });
  }

  decideException(
    institutionId: string,
    actorId: string,
    actorRole: string,
    id: string,
    decision: 'APPROVED' | 'REJECTED',
  ) {
    if (![Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(actorRole as Role)) {
      throw new ForbiddenException('Only Principal or College Super Admin can approve exceptions');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const ex = await tx.grcException.findFirst({ where: { id, institutionId } });
      if (!ex) throw new NotFoundException('Exception not found');
      if (ex.requestedBy === actorId) {
        throw new ForbiddenException('Self-approval prohibited: requester cannot approve their own exception');
      }
      const updated = await tx.grcException.update({
        where: { id },
        data: { status: decision, approvedBy: actorId },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: `GRC_EXCEPTION_${decision}`,
        entity: 'GrcException',
        entityId: id,
      });
      return updated;
    });
  }

  createAccessReviewCampaign(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { title: string; scopeType?: string; dueDate?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const camp = await tx.accessReviewCampaign.create({
        data: {
          institutionId,
          title: dto.title?.trim() || 'Quarterly Access Recertification',
          scopeType: dto.scopeType || 'QUARTERLY',
          status: 'IN_PROGRESS',
          dueDate: dto.dueDate ? new Date(dto.dueDate) : new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          createdBy: actorId,
        },
      });

      const [delegatedRoles, customBindings] = await Promise.all([
        tx.userRoleAssignment.findMany({
          where: { institutionId, revokedAt: null, isDelegated: true },
          include: { user: { select: { email: true, fullName: true } }, role: { select: { code: true } } },
        }),
        tx.customRoleBinding.findMany({
          where: { institutionId, revokedAt: null },
          include: { customRole: { select: { code: true, name: true } } },
        }),
      ]);

      for (const d of delegatedRoles) {
        await tx.accessReviewItem.create({
          data: {
            institutionId,
            campaignId: camp.id,
            subjectUserId: d.userId,
            roleCode: d.role.code,
            snapshotJson: { kind: 'DELEGATION', assignmentId: d.id, email: d.user.email, expiresAt: d.expiresAt } as Prisma.InputJsonValue,
          },
        });
      }
      for (const b of customBindings) {
        await tx.accessReviewItem.create({
          data: {
            institutionId,
            campaignId: camp.id,
            subjectUserId: b.userId,
            roleCode: b.customRole.code,
            snapshotJson: { kind: 'CUSTOM_BINDING', bindingId: b.id, scopeType: b.scopeType, validTo: b.validTo } as Prisma.InputJsonValue,
          },
        });
      }

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'ACCESS_REVIEW_CAMPAIGN_STARTED',
        entity: 'AccessReviewCampaign',
        entityId: camp.id,
      });

      return tx.accessReviewCampaign.findUniqueOrThrow({ where: { id: camp.id }, include: { items: true } });
    });
  }

  decideAccessReviewItem(
    institutionId: string,
    actorId: string,
    actorRole: string,
    itemId: string,
    dto: { decision: 'RETAIN' | 'MODIFY' | 'REVOKE'; rationale: string },
  ) {
    if (!dto.rationale?.trim()) throw new BadRequestException('Rationale is required for every access review decision');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const item = await tx.accessReviewItem.findFirst({ where: { id: itemId, institutionId } });
      if (!item) throw new NotFoundException('Review item not found');
      if (item.subjectUserId === actorId) {
        throw new ForbiddenException('Self-recertification prohibited: cannot review your own access');
      }

      const snap = item.snapshotJson as Record<string, string | undefined>;
      if (dto.decision === 'REVOKE') {
        if (snap.kind === 'CUSTOM_BINDING' && snap.bindingId) {
          await tx.customRoleBinding.updateMany({
            where: { id: snap.bindingId, institutionId, revokedAt: null },
            data: { revokedAt: new Date(), revokeReason: `Access review revocation: ${dto.rationale}` },
          });
        } else if (snap.kind === 'DELEGATION' && snap.assignmentId) {
          await tx.userRoleAssignment.updateMany({
            where: { id: snap.assignmentId, institutionId, revokedAt: null },
            data: { revokedAt: new Date(), reason: `Access review revocation: ${dto.rationale}` },
          });
        }
        await tx.institution.update({ where: { id: institutionId }, data: { policyRevision: { increment: 1 } } });
      }

      const updated = await tx.accessReviewItem.update({
        where: { id: itemId },
        data: { decision: dto.decision, rationale: dto.rationale.trim(), reviewerId: actorId, decidedAt: new Date() },
      });

      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: `ACCESS_REVIEW_${dto.decision}`,
        entity: 'AccessReviewItem',
        entityId: itemId,
        metadata: { subjectUserId: item.subjectUserId, roleCode: item.roleCode },
      });
      return updated;
    });
  }

  createOrUpdateIncident(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { code: string; title: string; severity?: string; category?: string; note?: string; status?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const code = dto.code.trim().toUpperCase();
      const existing = await tx.securityIncident.findUnique({ where: { institutionId_code: { institutionId, code } } });
      if (existing) {
        const prevTimeline = Array.isArray(existing.timelineJson) ? (existing.timelineJson as Array<Record<string, unknown>>) : [];
        const nextTimeline = [...prevTimeline, { at: new Date().toISOString(), by: actorRole, note: dto.note || `Updated to ${dto.status || existing.status}` }];
        const updated = await tx.securityIncident.update({
          where: { id: existing.id },
          data: {
            ...(dto.status ? { status: dto.status } : {}),
            timelineJson: nextTimeline as unknown as Prisma.InputJsonValue,
          },
        });
        await this.audit.recordInTx(tx, institutionId, {
          actorId,
          actorRole,
          moduleKey: 'grc',
          action: 'SECURITY_INCIDENT_UPDATED',
          entity: 'SecurityIncident',
          entityId: updated.id,
          metadata: { code, status: updated.status },
        });
        return updated;
      }

      const created = await tx.securityIncident.create({
        data: {
          institutionId,
          code,
          title: dto.title.trim(),
          severity: dto.severity || 'MEDIUM',
          category: dto.category || 'OPERATIONAL',
          status: dto.status || 'TRIAGED',
          ownerUserId: actorId,
          timelineJson: [{ at: new Date().toISOString(), by: actorRole, note: dto.note || 'Incident logged cleanly' }] as Prisma.InputJsonValue,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'SECURITY_INCIDENT_CREATED',
        entity: 'SecurityIncident',
        entityId: created.id,
        metadata: { code, severity: created.severity },
      });
      return created;
    });
  }

  recordPatch(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { packageName: string; currentVersion: string; targetVersion: string; advisorySource: string; status?: string; notes?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.patchRecord.create({
        data: {
          institutionId,
          packageName: dto.packageName,
          currentVersion: dto.currentVersion,
          targetVersion: dto.targetVersion,
          advisorySource: dto.advisorySource,
          status: dto.status || 'PLANNED',
          operatorId: actorId,
          notes: dto.notes ?? null,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'PATCH_RECORD_LOGGED',
        entity: 'PatchRecord',
        entityId: created.id,
        metadata: { packageName: dto.packageName, status: created.status },
      });
      return created;
    });
  }

  listRecoveryEvidence(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.recoveryEvidence.findMany({
        where: { institutionId },
        include: { operator: { select: { fullName: true, email: true } } },
        orderBy: { performedAt: 'desc' },
      }),
    );
  }

  recordRecoveryEvidence(
    institutionId: string,
    actorId: string,
    actorRole: string,
    dto: { kind: 'BACKUP' | 'RESTORE_DRILL'; status?: 'VERIFIED' | 'FAILED'; performedAt?: string },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.recoveryEvidence.create({
        data: {
          institutionId,
          sourceKey: `REC-${randomUUID().slice(0, 12)}`,
          status: dto.status || 'VERIFIED',
          kind: dto.kind || 'RESTORE_DRILL',
          performedAt: dto.performedAt ? new Date(dto.performedAt) : new Date(),
          operatorId: actorId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'grc',
        action: 'RECOVERY_EVIDENCE_RECORDED',
        entity: 'RecoveryEvidence',
        entityId: created.id,
        metadata: { kind: created.kind, status: created.status },
      });
      return created;
    });
  }
}
