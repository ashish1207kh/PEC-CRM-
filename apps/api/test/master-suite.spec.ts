import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { ConflictException, ForbiddenException, BadRequestException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EnquiryStage, MarksState, Role } from '@prisma/client';
import { describe, it, expect } from 'vitest';
import {
  buildNormalizedPolicyOracle,
  LOCKED_PROTECTED_MODULES,
  Role as SharedRole,
} from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../src/common/guards/auth.guard';
import { CrmService } from '../src/crm/crm.service';
import { GrcService } from '../src/grc/grc.service';
import { MarketingService } from '../src/marketing/marketing.service';
import { MarksService } from '../src/marks/marks.service';
import { PolicyService } from '../src/policy/policy.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/rbac/audit.service';
import { PolicyEngineService } from '../src/rbac/policy-engine.service';
import { ScopeResolverService } from '../src/rbac/scope.service';

describe('CampusOne Master RBAC, ABAC, Marketing/Counsellor CRM, GRC & Audit Suite', () => {
  it('verifies 100% parity between normalized 30x80x6 policy oracle and generated JSON/CSV deliverables', async () => {
    const matrixPath = path.resolve(__dirname, '../../../docs/campusone/policy-matrix.json');
    const raw = await fs.readFile(matrixPath, 'utf8');
    const parsed = JSON.parse(raw) as {
      counts: { roles: number; modules: number; actions: number; decisions: number; allows: number; denies: number };
      rows: Array<{ roleCode: string; resource: string; action: string; decision: string }>;
    };

    expect(parsed.counts).toEqual({
      roles: 30,
      modules: 80,
      actions: 6,
      decisions: 14400,
      allows: 886,
      denies: 13514,
    });
    expect(parsed.rows.length).toBe(14400);

    const oracle = buildNormalizedPolicyOracle();
    expect(oracle.length).toBe(14400);
    for (let i = 0; i < oracle.length; i += 1) {
      expect(parsed.rows[i].roleCode).toBe(oracle[i].roleCode);
      expect(parsed.rows[i].resource).toBe(oracle[i].resource);
      expect(parsed.rows[i].action).toBe(oracle[i].action);
      expect(parsed.rows[i].decision).toBe(oracle[i].decision);
    }

    // Read-only invariant for INTERNAL_AUDITOR across all institutional/audit modules (scope !== 'S')
    const auditorInstitutionalWrites = oracle.filter(
      (r) =>
        r.roleCode === Role.INTERNAL_AUDITOR &&
        r.scopeCode !== 'S' &&
        ['Add', 'Edit', 'Delete', 'Approve'].includes(r.action) &&
        r.decision === 'ALLOW',
    );
    expect(auditorInstitutionalWrites.length).toBe(0);

    // Tenant isolation & marketing no-PII boundaries
    const platformStudentAccess = oracle.filter(
      (r) => r.roleCode === Role.PLATFORM_OWNER && ['A01', 'A15', 'A19', 'F01', 'C05'].includes(r.resource) && r.decision === 'ALLOW',
    );
    expect(platformStudentAccess.length).toBe(0);

    const mktLeadQueueWrites = oracle.filter(
      (r) =>
        r.roleCode === Role.DIGITAL_MARKETING &&
        ['C05', 'C06', 'C07', 'C08', 'C13', 'C14', 'A15', 'F01'].includes(r.resource) &&
        r.decision === 'ALLOW',
    );
    expect(mktLeadQueueWrites.length).toBe(0);

    const counsellorDisallowed = oracle.filter(
      (r) =>
        r.roleCode === Role.ADMISSION_COUNSELLOR &&
        r.scopeCode !== 'S' &&
        (['C01', 'C02', 'C13', 'C14', 'A15', 'F01'].includes(r.resource) || ['Delete', 'Approve'].includes(r.action)) &&
        r.decision === 'ALLOW',
    );
    expect(counsellorDisallowed.length).toBe(0);
  });

  it(
    'enforces full Section 2D dynamic role lifecycle, ABAC predicates, anti-self-approval, session revocation, Marketing k=5 CRM, GRC & immutable audit logs',
    async () => {
      const prisma = new PrismaService();
      await prisma.$connect();
      const jwt = new JwtService({ secret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-min-32-chars!!' });
      const auditSvc = new AuditService(prisma);
      const policyEngine = new PolicyEngineService(prisma, auditSvc);
      const marketingSvc = new MarketingService(prisma, auditSvc);
      const crmSvc = new CrmService(prisma, auditSvc);
      const grcSvc = new GrcService(prisma, auditSvc);
      const policySvc = new PolicyService(prisma);
      const scopeSvc = new ScopeResolverService(prisma);
      const marksSvc = new MarksService(prisma, policySvc, scopeSvc);

      const suffix = String(Date.now()).slice(-6);

      try {
        const pec = await prisma.institution.findUniqueOrThrow({ where: { code: 'PEC01' } });
        const tech = await prisma.institution.findUniqueOrThrow({ where: { code: 'TECH02' } });
        const admin = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.INSTITUTION_SUPER_ADMIN } }));
        const principal = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.PRINCIPAL } }));
        const faculty = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.FACULTY, isActive: true, email: 'faculty@prathyusha.edu' } }));
        const hod = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.HOD } }));
        const mktUser = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.DIGITAL_MARKETING } }));
        const counsellor = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.ADMISSION_COUNSELLOR } }));
        const admissionOfficer = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.ADMISSION_OFFICER } }));
        const cseDept = await prisma.withTenant(pec.id, (tx) => tx.department.findFirstOrThrow({ where: { institutionId: pec.id, code: 'CSE' } }));
        const eceDept = await prisma.withTenant(pec.id, (tx) => tx.department.findFirstOrThrow({ where: { institutionId: pec.id, code: 'ECE' } }));

        // ------------------------------------------------------------------
        // A. Dynamic Role Lifecycle + ABAC Condition + Conflict + Self-Approval
        // ------------------------------------------------------------------
        const { role: createdRole } = await policyEngine.createCustomRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          name: `Dept Coordinator ${suffix}`,
          purpose: 'Department assessment coordination under ABAC',
          copyFromBuiltInRole: Role.FACULTY,
        });
        expect(createdRole.status).toBe('DRAFT');
        // Protected modules and bindings excluded on copy
        for (const pMod of LOCKED_PROTECTED_MODULES) {
          expect(createdRole.grants.some((g) => g.moduleCode === pMod)).toBe(false);
        }
        const initialBindingCount = await prisma.withTenant(pec.id, (tx) =>
          tx.customRoleBinding.count({ where: { institutionId: pec.id, customRoleId: createdRole.id } }),
        );
        expect(initialBindingCount).toBe(0);

        // Stale expectedVersion must throw 409 Conflict
        await expect(
          policyEngine.patchDraftRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, createdRole.id, {
            expectedVersion: createdRole.version + 99,
            grants: [],
          }),
        ).rejects.toThrow(ConflictException);

        // Patch draft with A15 View + departmentId ABAC condition
        const patchedRole = await policyEngine.patchDraftRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, createdRole.id, {
          expectedVersion: createdRole.version,
          grants: [
            {
              moduleCode: 'A15',
              scopeCode: 'D',
              canView: true,
              canAdd: false,
              canEdit: false,
              canDelete: false,
              canApprove: false,
              canExport: false,
            },
          ],
          conditions: [
            {
              moduleCode: 'A15',
              actionKey: 'View',
              effect: 'ALLOW',
              combinator: 'ALL',
              predicates: [{ field: 'departmentId', operator: 'EQUALS', value: cseDept.id }],
            },
          ],
        });

        // Simulate effective access: missing attribute fails closed; wrong department denies; pending approval denies before activation!
        // Submit for independent approval
        const changeReq = await policyEngine.submitChangeRequest(
          pec.id,
          admin.id,
          Role.INSTITUTION_SUPER_ADMIN,
          patchedRole.id,
          'Verify department ABAC rule activation',
        );

        // Person-level anti-self-approval: submitter cannot approve own change request
        await expect(
          policyEngine.decideChangeRequest(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, changeReq.id, 'APPROVED', 'Self approve attempt'),
        ).rejects.toThrow(ForbiddenException);

        // Independent Principal approves -> role becomes ACTIVE
        await policyEngine.decideChangeRequest(pec.id, principal.id, Role.PRINCIPAL, changeReq.id, 'APPROVED', 'Approved by Principal');

        // Bind custom role to faculty user scoped to CSE
        await policyEngine.updateUserBindings(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          userId: faculty.id,
          customRoleId: createdRole.id,
          action: 'ASSIGN',
          scopeType: 'DEPARTMENT',
          scopeTargetId: cseDept.id,
          scopeLabel: 'CSE',
          reason: 'Assign CSE assessment coordinator',
        });

        // Cross-tenant binding attempt rejected
        const techUser = await prisma.withTenant(tech.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: tech.id } }));
        await expect(
          policyEngine.updateUserBindings(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
            userId: techUser.id,
            customRoleId: createdRole.id,
            action: 'ASSIGN',
            scopeType: 'DEPARTMENT',
            scopeTargetId: cseDept.id,
            reason: 'Cross-tenant bind attempt',
          }),
        ).rejects.toThrow();

        // Simulate effective access: missing attribute fails closed; wrong department denies; matching department allows
        const simMissing = await policyEngine.simulateEffectiveAccess(pec.id, admin.id, {
          subjectUserId: faculty.id,
          customRoleId: createdRole.id,
          moduleCode: 'A15',
          action: 'View',
          resourceAttrs: {},
        });
        expect(simMissing.decision).toBe('DENY');
        expect(simMissing.allowed).toBe(false);

        const simWrongDept = await policyEngine.simulateEffectiveAccess(pec.id, admin.id, {
          subjectUserId: faculty.id,
          customRoleId: createdRole.id,
          moduleCode: 'A15',
          action: 'View',
          resourceAttrs: { departmentId: eceDept.id },
        });
        expect(simWrongDept.decision).toBe('DENY');
        expect(simWrongDept.allowed).toBe(false);

        const simMatch = await policyEngine.simulateEffectiveAccess(pec.id, admin.id, {
          subjectUserId: faculty.id,
          customRoleId: createdRole.id,
          moduleCode: 'A15',
          action: 'View',
          resourceAttrs: { departmentId: cseDept.id },
        });
        expect(simMatch.decision).toBe('ALLOW');
        expect(simMatch.allowed).toBe(true);

        // Cannot archive while active binding exists
        await expect(
          policyEngine.archiveOrRestoreRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, createdRole.id, 'ARCHIVE', 'Should fail while bound'),
        ).rejects.toThrow(BadRequestException);

        // Revoke binding, archive, and restore
        await policyEngine.updateUserBindings(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          userId: faculty.id,
          customRoleId: createdRole.id,
          action: 'REVOKE',
          scopeType: 'DEPARTMENT',
          scopeTargetId: cseDept.id,
          reason: 'Revoke before archive',
        });
        const archived = await policyEngine.archiveOrRestoreRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, createdRole.id, 'ARCHIVE', 'Revoked cleanly');
        expect(archived.status).toBe('ARCHIVED');
        const restored = await policyEngine.archiveOrRestoreRole(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, createdRole.id, 'RESTORE', 'Restore check');
        expect(restored.status).toBe('ACTIVE');

        // ------------------------------------------------------------------
        // B. Live Session Revocation + Marks & Policy Anti-Self-Approval
        // ------------------------------------------------------------------
        const sessToken = `sess-${suffix}`;
        const createdSess = await prisma.withTenant(pec.id, (tx) =>
          tx.session.create({
            data: {
              institutionId: pec.id,
              userId: faculty.id,
              refreshTokenHash: createHash('sha256').update(sessToken).digest('hex'),
              expiresAt: new Date(Date.now() + 3600_000),
            },
          }),
        );
        const signedJwt = jwt.sign({
          sub: faculty.id,
          institutionId: pec.id,
          role: Role.FACULTY,
          availableRoles: [Role.FACULTY],
          sessionId: createdSess.id,
          email: faculty.email,
          fullName: faculty.fullName,
        });
        const guard = new JwtCookieAuthGuard(jwt, prisma);
        const reqCtx = {
          switchToHttp: () => ({
            getRequest: () => ({
              headers: { authorization: `Bearer ${signedJwt}` },
              cookies: {},
            }),
          }),
        } as never;
        await expect(guard.canActivate(reqCtx)).resolves.toBe(true);

        // Revoke session -> immediate rejection
        await prisma.withTenant(pec.id, (tx) =>
          tx.session.update({ where: { id: createdSess.id }, data: { revokedAt: new Date() } }),
        );
        await expect(guard.canActivate(reqCtx)).rejects.toThrow(UnauthorizedException);

        // Policy self-approval check
        const polDraft = await policySvc.createPolicy(pec.id, admin.id, {
          policyCode: `POL_TEST_${suffix}`,
          category: 'GRADING',
          title: 'Anti-Self-Approval Policy Check',
          officialSource: 'Test Suite',
          sourceVersion: '1.0',
          academicYear: '2026-27',
          rulesJson: { exampleToBeConfirmed: true },
        });
        const polVerId = polDraft.version.id;
        await expect(
          policySvc.approvePolicyVersion(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, polVerId, 'APPROVED', 'Self approve attempt'),
        ).rejects.toThrow(ForbiddenException);

        // Marks self-approval check (same person holds HOD & Faculty)
        const assessment = await prisma.withTenant(pec.id, (tx) => tx.assessment.findFirstOrThrow({ where: { institutionId: pec.id } }));
        const stu = await prisma.withTenant(pec.id, (tx) => tx.student.findFirstOrThrow({ where: { institutionId: pec.id } }));
        const draftMark = await marksSvc.upsertDraftMark(pec.id, hod.id, assessment.id, stu.id, 63, { camScore: 18, eseScore: 45 });
        await marksSvc.transitionState(pec.id, hod.id, SharedRole.FACULTY, draftMark.id, MarksState.FACULTY_VERIFIED);
        await expect(
          marksSvc.transitionState(pec.id, hod.id, SharedRole.HOD, draftMark.id, MarksState.HOD_APPROVED),
        ).rejects.toThrow(ForbiddenException);

        // ------------------------------------------------------------------
        // C. Digital Marketing (k=5, No PII) & Admission Counsellor Scoping
        // ------------------------------------------------------------------
        const campCode = `CMP-${suffix}`;
        const camp = await marketingSvc.createCampaign(pec.id, mktUser.id, Role.DIGITAL_MARKETING, {
          code: campCode,
          name: `AI Summit Lead Campaign ${suffix}`,
          channel: 'Instagram & Search',
          sourceTag: `Campaign-${suffix}`,
          utmCampaign: campCode.toLowerCase(),
          budgetPaise: 4500000,
        });
        await marketingSvc.recordSpend(pec.id, mktUser.id, Role.DIGITAL_MARKETING, {
          campaignId: camp.id,
          spendDate: '2026-06-22',
          amountInr: 12000,
          notes: 'Ad Spend Check',
        });

        // Create lead1 (below k=5 threshold) linked to campaign via utmCampaign
        const lead1 = await crmSvc.createEnquiry(pec.id, {
          applicantName: `Lead One ${suffix}`,
          email: `lead1-${suffix}@example.com`,
          phone: `+91 98400${suffix.slice(0, 5)}`,
          source: `Campaign-${suffix}`,
          utmCampaign: campCode.toLowerCase(),
          courseInterest: 'B.E. Computer Science & Engineering',
        });
        const funnel = await marketingSvc.getFunnelReport(pec.id, Role.DIGITAL_MARKETING);
        const campMetric = funnel.campaignMetrics.find((c) => c.code === campCode);
        expect(campMetric).toBeDefined();
        expect(campMetric?.suppressed).toBe(true);
        expect(campMetric?.leadsCount).toBeNull();
        expect(campMetric?.costPerAdmissionPaise).toBeNull();

        // Assign lead1 exclusively to Counsellor
        await crmSvc.assignEnquiry(pec.id, admissionOfficer.id, Role.ADMISSION_OFFICER, lead1.id, counsellor.id, 'First outreach batch');

        // Counsellor logs call & cannot move directly to ADMITTED
        await crmSvc.logActivity(pec.id, counsellor.id, Role.ADMISSION_COUNSELLOR, lead1.id, {
          activityType: 'CALL',
          summary: 'Spoke about TNEA cutoff',
        });
        expect(() =>
          crmSvc.updateStage(pec.id, lead1.id, EnquiryStage.ADMITTED, undefined, 'Direct admit attempt', {
            sub: counsellor.id,
            role: Role.ADMISSION_COUNSELLOR,
          }),
        ).toThrow(ForbiddenException);

        // Contact opt-out blocks future CALL activities
        await crmSvc.logActivity(pec.id, counsellor.id, Role.ADMISSION_COUNSELLOR, lead1.id, {
          activityType: 'SUPPRESSION',
          summary: 'Applicant opted out',
          contactOptOut: true,
        });
        await expect(
          crmSvc.logActivity(pec.id, counsellor.id, Role.ADMISSION_COUNSELLOR, lead1.id, {
            activityType: 'CALL',
            summary: 'Blocked follow-up',
          }),
        ).rejects.toThrow(ForbiddenException);

        // Create second active counsellor user & reassign -> immediate revocation on original counsellor
        const counsellor2 = await prisma.withTenant(pec.id, (tx) =>
          tx.user.create({
            data: {
              institutionId: pec.id,
              email: `counsellor2-${suffix}@prathyusha.edu`,
              fullName: `Synthetic Counsellor Two ${suffix}`,
              passwordHash: counsellor.passwordHash,
              role: Role.ADMISSION_COUNSELLOR,
              isActive: true,
            },
          }),
        );
        await crmSvc.assignEnquiry(pec.id, admissionOfficer.id, Role.ADMISSION_OFFICER, lead1.id, counsellor2.id, 'Reassigned for verification');
        await expect(
          crmSvc.handoffForVerification(pec.id, counsellor.id, Role.ADMISSION_COUNSELLOR, lead1.id, 'Should be revoked'),
        ).rejects.toThrow(ForbiddenException);

        // Admission Officer converts lead -> duplicate register rejected
        const section = await prisma.withTenant(pec.id, (tx) => tx.section.findFirstOrThrow({ where: { institutionId: pec.id } }));
        const regNo = `111426${suffix}`;
        const conv = await crmSvc.convertToStudent(pec.id, admissionOfficer.id, lead1.id, section.id, regNo);
        expect(conv.id).toBeDefined();
        expect(conv.registerNumber).toBe(regNo);
        expect(conv.activationCode).toMatch(/^ACT-/);
        const retry = await crmSvc.convertToStudent(pec.id, admissionOfficer.id, lead1.id, section.id, regNo);
        expect(retry.id).toBe(conv.id);
        expect(retry.activationCode).toBeNull();
        await expect(crmSvc.convertToStudent(pec.id, admissionOfficer.id, lead1.id, section.id, regNo + '1')).rejects.toThrow(ConflictException);
        const lead2 = await crmSvc.createEnquiry(pec.id, {
          applicantName: `Lead Two ${suffix}`,
          email: `lead2-${suffix}@example.com`,
          phone: `+91 98401${suffix.slice(0, 5)}`,
          source: `Campaign-${suffix}`,
          utmCampaign: campCode.toLowerCase(),
          courseInterest: 'B.E. Computer Science & Engineering',
        });
        await expect(
          crmSvc.convertToStudent(pec.id, admissionOfficer.id, lead2.id, section.id, regNo),
        ).rejects.toThrow(ConflictException);

        // ------------------------------------------------------------------
        // D. GRC Self-Closure / Self-Approval / Review Revocation & Audit Immutability
        // ------------------------------------------------------------------
        const finding = await grcSvc.createFinding(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          code: `FND-${suffix}`,
          title: 'Temporary test finding',
          ownerUserId: faculty.id,
          remediationPlan: 'Fix before close',
        });
        await expect(
          grcSvc.transitionFinding(pec.id, faculty.id, Role.FACULTY, finding.id, { status: 'CLOSED' }),
        ).rejects.toThrow(ForbiddenException);

        const ex = await grcSvc.requestException(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          code: `EXC-${suffix}`,
          controlCode: 'AC-01',
          reason: 'Drill exception',
          compensatingControl: 'Temporary monitoring enabled',
          expiresAt: new Date(Date.now() + 7 * 24 * 3600_000).toISOString(),
        });
        await expect(
          grcSvc.decideException(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, ex.id, 'APPROVED'),
        ).rejects.toThrow(ForbiddenException);

        // Re-bind custom role -> start Access Review -> verify self-recertification blocked & REVOKE bumps policyRevision
        const reviewBinding = await policyEngine.updateUserBindings(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          userId: faculty.id,
          customRoleId: createdRole.id,
          action: 'ASSIGN',
          scopeType: 'DEPARTMENT',
          scopeTargetId: cseDept.id,
          scopeLabel: 'CSE',
          reason: 'Assign for access review drill',
        });
        expect(reviewBinding).toBeDefined();
        const revBefore = await prisma.withTenant(pec.id, (tx) => tx.institution.findUniqueOrThrow({ where: { id: pec.id }, select: { policyRevision: true } }));
        const reviewCamp = await grcSvc.createAccessReviewCampaign(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
          title: `Review Drill ${suffix}`,
          scopeType: 'AD_HOC',
        });
        const reviewItem = reviewCamp.items.find((i) => i.subjectUserId === faculty.id && i.roleCode === createdRole.code);
        expect(reviewItem).toBeDefined();
        if (reviewItem) {
          await expect(
            grcSvc.decideAccessReviewItem(pec.id, faculty.id, Role.FACULTY, reviewItem.id, {
              decision: 'REVOKE',
              rationale: 'Self recertify attempt',
            }),
          ).rejects.toThrow(ForbiddenException);

          await grcSvc.decideAccessReviewItem(pec.id, principal.id, Role.PRINCIPAL, reviewItem.id, {
            decision: 'REVOKE',
            rationale: 'Verified revocation test',
          });
          const revAfter = await prisma.withTenant(pec.id, (tx) => tx.institution.findUniqueOrThrow({ where: { id: pec.id }, select: { policyRevision: true } }));
          expect(revAfter.policyRevision).toBeGreaterThan(revBefore.policyRevision);
          const activeCheck = await prisma.withTenant(pec.id, (tx) =>
            tx.customRoleBinding.findMany({ where: { institutionId: pec.id, userId: faculty.id, customRoleId: createdRole.id, revokedAt: null } }),
          );
          expect(activeCheck.length).toBe(0);
        }

        // Verify Audit Outbox has entries created cleanly in-tx
        const outboxBefore = await auditSvc.getOutboxStatus(pec.id);
        expect(outboxBefore.counts.pending + outboxBefore.counts.delivered).toBeGreaterThan(0);

        // Verify Postgres REVOKE DELETE ON TABLE audit_logs for campusone_app
        const existingLog = await prisma.withTenant(pec.id, (tx) => tx.auditLog.findFirstOrThrow({ where: { institutionId: pec.id } }));
        await expect(
          prisma.withTenant(pec.id, (tx) => tx.$executeRaw`DELETE FROM audit_logs WHERE id = ${existingLog.id}::uuid`),
        ).rejects.toThrow();
      } finally {
        await prisma.$disconnect();
      }
    },
    30000,
  );
});
