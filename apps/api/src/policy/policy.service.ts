import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PolicyStatus, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface PolicyEvaluationResult {
  policyCode: string;
  status: PolicyStatus;
  verified: boolean;
  rules: Record<string, unknown>;
}

@Injectable()
export class PolicyService {
  constructor(private prisma: PrismaService) {}

  listPolicies(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.institutionalPolicy.findMany({
        where: { institutionId },
        include: { versions: { orderBy: { versionNumber: 'desc' }, include: { approvals: true } } },
        orderBy: { policyCode: 'asc' },
      }),
    );
  }

  async getActivePolicy(institutionId: string, policyCode: string): Promise<PolicyEvaluationResult | null> {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const pol = await tx.institutionalPolicy.findUnique({
        where: { institutionId_policyCode: { institutionId, policyCode } },
        include: {
          versions: {
            where: { status: PolicyStatus.ACTIVE },
            orderBy: { versionNumber: 'desc' },
            take: 1,
          },
        },
      });
      if (!pol) return null;
      const activeVer = pol.versions[0];
      return {
        policyCode: pol.policyCode,
        status: pol.status,
        verified: pol.status === PolicyStatus.ACTIVE && Boolean(activeVer),
        rules: (activeVer?.rulesJson as Record<string, unknown>) ?? {},
      };
    });
  }

  async createPolicy(
    institutionId: string,
    actorId: string,
    dto: {
      policyCode: string;
      category: string;
      title: string;
      officialSource: string;
      sourceVersion: string;
      academicYear: string;
      programmeScope?: string;
      rulesJson: Record<string, unknown>;
    },
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const pol = await tx.institutionalPolicy.upsert({
        where: { institutionId_policyCode: { institutionId, policyCode: dto.policyCode } },
        update: { title: dto.title, officialSource: dto.officialSource, sourceVersion: dto.sourceVersion },
        create: {
          institutionId,
          policyCode: dto.policyCode,
          category: dto.category,
          title: dto.title,
          officialSource: dto.officialSource,
          sourceVersion: dto.sourceVersion,
          academicYear: dto.academicYear,
          programmeScope: dto.programmeScope ?? 'ALL',
          status: PolicyStatus.AWAITING_CONFIRMATION,
        },
      });

      const latestVer = await tx.policyVersion.findFirst({
        where: { institutionId, policyId: pol.id },
        orderBy: { versionNumber: 'desc' },
      });
      const versionNumber = (latestVer?.versionNumber ?? 0) + 1;

      const ver = await tx.policyVersion.create({
        data: {
          institutionId,
          policyId: pol.id,
          versionNumber,
          rulesJson: dto.rulesJson as object,
          effectiveFrom: new Date(),
          status: PolicyStatus.AWAITING_CONFIRMATION,
          createdBy: actorId,
        },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'POLICY_VERSION_CREATED',
          entity: 'PolicyVersion',
          entityId: ver.id,
          metadata: { policyCode: dto.policyCode, versionNumber },
        },
      });
      return { policy: pol, version: ver };
    });
  }

  async approvePolicyVersion(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    versionId: string,
    decision: 'APPROVED' | 'REJECTED',
    remarks?: string,
  ) {
    const allowedApprovers: Role[] = [Role.PRINCIPAL, Role.DEAN, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN];
    if (!allowedApprovers.includes(actorRole)) {
      throw new ForbiddenException('Only Principal, Dean, COE, or Super Admin can approve institutional policies');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const ver = await tx.policyVersion.findUnique({ where: { id: versionId }, include: { policy: true } });
      if (!ver) throw new NotFoundException('Policy version not found');

      if (ver.createdBy && ver.createdBy === actorId) {
        throw new ForbiddenException('Self-approval is prohibited: a second authorized reviewer must approve this policy version');
      }
      if (decision === 'APPROVED' && (ver.rulesJson as Record<string, unknown>)?.pendingConfirmation === true) {
        throw new BadRequestException('Cannot activate policy while pendingConfirmation is true; supply verified parameters first');
      }

      const approval = await tx.policyApproval.create({
        data: { institutionId, policyVersionId: versionId, approverId: actorId, decision, remarks },
      });

      if (decision === 'APPROVED') {
        await tx.policyVersion.updateMany({
          where: { institutionId, policyId: ver.policyId, status: PolicyStatus.ACTIVE, id: { not: versionId } },
          data: { status: PolicyStatus.SUPERSEDED, effectiveTo: new Date() },
        });
        await tx.policyVersion.update({ where: { id: versionId }, data: { status: PolicyStatus.ACTIVE } });
        await tx.institutionalPolicy.update({ where: { id: ver.policyId }, data: { status: PolicyStatus.ACTIVE } });
      } else {
        await tx.policyVersion.update({ where: { id: versionId }, data: { status: PolicyStatus.DRAFT } });
      }

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: `POLICY_${decision}`,
          entity: 'PolicyVersion',
          entityId: versionId,
          metadata: { policyCode: ver.policy.policyCode, versionNumber: ver.versionNumber, remarks },
        },
      });
      return approval;
    });
  }

  async getComplianceDashboard(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [policies, sessions, records, studentsCount] = await Promise.all([
        tx.institutionalPolicy.findMany({ where: { institutionId }, include: { versions: true } }),
        tx.attendanceSession.count({ where: { institutionId } }),
        tx.attendanceRecord.findMany({ where: { institutionId } }),
        tx.student.count({ where: { institutionId } }),
      ]);

      const active = policies.filter((p) => p.status === PolicyStatus.ACTIVE);
      const awaiting = policies.filter((p) => p.status === PolicyStatus.AWAITING_CONFIRMATION);
      const expired = policies.filter((p) => p.status === PolicyStatus.EXPIRED);

      // Compute students falling under 75% shortage (SA candidate)
      const byStudent = new Map<string, { present: number; total: number }>();
      for (const r of records) {
        const entry = byStudent.get(r.studentId) ?? { present: 0, total: 0 };
        entry.total += 1;
        if (r.status === 'PRESENT' || r.status === 'LATE' || r.status === 'EXEMPTED_MEDICAL') entry.present += 1;
        byStudent.set(r.studentId, entry);
      }
      let shortageViolations = 0;
      for (const v of byStudent.values()) {
        if (v.total > 0 && (v.present / v.total) * 100 < 75) shortageViolations++;
      }

      return {
        summary: {
          activePolicies: active.length,
          awaitingConfirmation: awaiting.length,
          expiredPolicies: expired.length,
          totalSessions: sessions,
          studentsMonitored: studentsCount,
          attendanceShortageFlags: shortageViolations,
        },
        policies,
      };
    });
  }
}
