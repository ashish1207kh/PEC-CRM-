import { describe, it, expect, vi } from 'vitest';
import { AccessScope, AttendanceStatus, MarksState, PolicyStatus, Role, SessionState } from '@prisma/client';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { authenticator } from 'otplib';
import { RolesGuard } from '../src/common/guards/roles.guard';
import { AttendanceService } from '../src/attendance/attendance.service';
import { CollegeService } from '../src/college/college.service';
import { MarksService, boxCoxGradeCohort, toAnnaGrade } from '../src/marks/marks.service';
import { OperationsService } from '../src/operations/operations.service';
import { PolicyService } from '../src/policy/policy.service';
import { AuditService } from '../src/rbac/audit.service';
import { RbacService } from '../src/rbac/rbac.service';
import { ScopeResolverService } from '../src/rbac/scope.service';
import { StudentServicesService } from '../src/services/services.service';
import { AuthService } from '../src/auth/auth.service';
import { AuthRepository } from '../src/auth/auth.repository';
import { PrismaService } from '../src/prisma/prisma.service';
import { StorageService } from '../src/storage/storage.service';
import { ChangeRequestsService } from '../src/requests/requests.service';
import { SetupService } from '../src/setup/setup.service';
import { CrmService } from '../src/crm/crm.service';

describe('CampusOne Full Institutional Integration, RBAC, Policy & Domain Suite', () => {
  it('enforces deny-by-default and strictly blocks Internal Auditor mutations in RolesGuard', () => {
    const guard = new RolesGuard(new Reflector());
    const noMetaCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user: { role: 'INSTITUTION_SUPER_ADMIN' } }) }),
    } as never;
    expect(guard.canActivate(noMetaCtx)).toBe(false);

    const auditMutateCtx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ method: 'POST', user: { role: 'INTERNAL_AUDITOR' } }) }),
    } as never;
    expect(guard.canActivate(auditMutateCtx)).toBe(false);
  });

  it('blocks access in RolesGuard when an explicit DB RolePermission denial exists', async () => {
    const reflector = {
      getAllAndOverride: (key: string) => {
        if (key === 'roles') return ['FACULTY'];
        if (key === 'required_permission') return { moduleKey: 'marks', action: 'EDIT_DRAFT' };
        return undefined;
      },
    } as unknown as Reflector;
    const mockRbac = {
      evaluatePermission: async () => ({ allowed: false, scope: null, explicitRuleExists: true }),
    };
    const guard = new RolesGuard(reflector, mockRbac as never);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ method: 'POST', user: { sub: 'u-1', institutionId: 'inst-1', role: 'FACULTY' } }) }),
    } as never;
    await expect(guard.canActivate(ctx)).resolves.toBe(false);
  });

  it('computes R2024 passing rules (>=45% ESE and >=50% Total), Fixed <=30 and Box-Cox >30 grading cleanly', () => {
    expect(toAnnaGrade(95, 90)).toEqual({ grade: 'O', points: 10, passed: true });
    expect(toAnnaGrade(85, 80)).toEqual({ grade: 'A+', points: 9, passed: true });
    // Clause 15.1: total 55 fails if ESE < 45%
    expect(toAnnaGrade(55, 42)).toEqual({ grade: 'U', points: 0, passed: false });
    expect(toAnnaGrade(48, 80)).toEqual({ grade: 'U', points: 0, passed: false });

    const smallCohort = Array.from({ length: 10 }, (_, i) => ({ studentId: `s-${i}`, total: 55 + i * 4, esePct: 70 }));
    expect(boxCoxGradeCohort(smallCohort)[0].mode).toBe('FIXED');

    const largeCohort = Array.from({ length: 35 }, (_, i) => ({ studentId: `l-${i}`, total: 50 + (i % 45), esePct: 70 }));
    expect(boxCoxGradeCohort(largeCohort)[0].mode).toBe('BOX_COX');
  });

  it(
    'verifies RLS tenant isolation, 28-role RBAC delegations, R2024 policies, AI human-approval invariant, parent checks & operations',
    async () => {
      const prisma = new PrismaService();
      await prisma.$connect();
      const jwt = new JwtService({ secret: process.env.JWT_ACCESS_SECRET || 'dev-access-secret-min-32-chars!!' });
      const authSvc = new AuthService(new AuthRepository(prisma), jwt);
      const policySvc = new PolicyService(prisma);
      const rbacSvc = new RbacService(prisma);
      const scopeSvc = new ScopeResolverService(prisma);
      const marksSvc = new MarksService(prisma, policySvc, scopeSvc);
      const attSvc = new AttendanceService(prisma, policySvc, scopeSvc);
      const opsSvc = new OperationsService(prisma);

      try {
        const pec = await prisma.institution.findUniqueOrThrow({ where: { code: 'PEC01' } });
        const tech = await prisma.institution.findUniqueOrThrow({ where: { code: 'TECH02' } });

        // 1. PostgreSQL FORCE ROW LEVEL SECURITY across core & new tables
        const usersInPec = await prisma.withTenant(pec.id, (tx) => tx.user.findMany());
        expect(usersInPec.length).toBeGreaterThanOrEqual(28);
        expect(usersInPec.every((u) => u.institutionId === pec.id)).toBe(true);
        expect(usersInPec.some((u) => u.email === 'admin@tech02.edu')).toBe(false);

        const policiesInTech = await prisma.withTenant(tech.id, (tx) => tx.institutionalPolicy.findMany());
        expect(policiesInTech.length).toBe(0);

        // 2. Auth Login, Refresh Rotation, Dual-Role Switch & Temporary Delegation Expiry
        const hodLogin = await authSvc.login('PEC01', 'hod@prathyusha.edu', 'CampusOne@123');
        expect(hodLogin.user.role).toBe(Role.HOD);
        expect(hodLogin.user.availableRoles).toContain(Role.FACULTY);

        const switched = await authSvc.switchRole(
          pec.id,
          hodLogin.user.id,
          (await jwt.verifyAsync(hodLogin.accessToken)).sessionId,
          Role.FACULTY,
        );
        expect(switched.user.role).toBe(Role.FACULTY);

        await expect(
          authSvc.switchRole(
            pec.id,
            hodLogin.user.id,
            (await jwt.verifyAsync(hodLogin.accessToken)).sessionId,
            Role.PLATFORM_OWNER,
          ),
        ).rejects.toThrow(/Role switch denied/);

        const refreshed = await authSvc.refresh(hodLogin.refreshToken);
        expect(refreshed.accessToken).toBeTruthy();
        await authSvc.logout(pec.id, (await jwt.verifyAsync(hodLogin.accessToken)).sessionId);
        await expect(authSvc.refresh(refreshed.refreshToken)).rejects.toThrow(/Session expired or revoked/);

        // 3. RBAC Matrix, Separation of Duties & Delegated Authority Expiry
        const matrix = await rbacSvc.listMatrix(pec.id);
        expect(matrix.roles.length).toBe(30);

        const adminUser = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { email: 'admin@prathyusha.edu' } }));
        const facultyUser = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { email: 'faculty@prathyusha.edu' } }));
        const auditorRole = matrix.roles.find((r) => r.code === Role.INTERNAL_AUDITOR)!;
        const marksEditPerm = matrix.permissions.find((p) => p.moduleKey === 'marks' && p.action === 'EDIT')!;
        await expect(
          rbacSvc.assignRolePermission(pec.id, adminUser.id, auditorRole.id, marksEditPerm.id, 'INSTITUTION'),
        ).rejects.toThrow(/Internal Auditor is strictly read-only/);

        const del = await rbacSvc.delegateRole(
          pec.id,
          adminUser.id,
          facultyUser.id,
          Role.HOD,
          new Date(Date.now() + 3600 * 1000).toISOString(),
          'Test delegation',
        );
        const facultyLogin = await authSvc.login('PEC01', 'faculty@prathyusha.edu', 'CampusOne@123');
        expect(facultyLogin.user.availableRoles).toContain(Role.HOD);
        await rbacSvc.revokeUserRole(pec.id, adminUser.id, del.id, 'End delegation');

        // 4. TOTP MFA & Single-Use Recovery Code
        await prisma.withTenant(pec.id, (tx) =>
          tx.user.updateMany({ where: { email: 'faculty@prathyusha.edu' }, data: { mfaEnabled: false, mfaSecret: null } }),
        );
        const mfaSetup = await authSvc.setupMfa(pec.id, facultyLogin.user.id, facultyLogin.user.email);
        const mfaEnabled = await authSvc.verifyAndEnableMfa(pec.id, facultyLogin.user.id, authenticator.generate(mfaSetup.secret));
        expect(mfaEnabled.recoveryCodes.length).toBe(6);
        await expect(authSvc.login('PEC01', 'faculty@prathyusha.edu', 'CampusOne@123')).rejects.toThrow(/MFA_REQUIRED/);
        const rcLogin = await authSvc.login('PEC01', 'faculty@prathyusha.edu', 'CampusOne@123', mfaEnabled.recoveryCodes[0]);
        expect(rcLogin.accessToken).toBeTruthy();
        await expect(
          authSvc.login('PEC01', 'faculty@prathyusha.edu', 'CampusOne@123', mfaEnabled.recoveryCodes[0]),
        ).rejects.toThrow(/Invalid TOTP or recovery code/);
        await prisma.withTenant(pec.id, (tx) =>
          tx.user.update({ where: { id: facultyLogin.user.id }, data: { mfaEnabled: false, mfaSecret: null } }),
        );

        // 5. Institutional Policy Engine (R2024 Active vs Awaiting Confirmation Guard)
        const polAtt = await policySvc.getActivePolicy(pec.id, 'POL-ATT-2024');
        expect(polAtt?.verified).toBe(true);
        expect(polAtt?.rules?.odAllowed).toBe(false);

        const pgDraft = await prisma.withTenant(pec.id, (tx) =>
          tx.institutionalPolicy.findUniqueOrThrow({ where: { institutionId_policyCode: { institutionId: pec.id, policyCode: 'POL-PG-2024' } }, include: { versions: true } }),
        );
        expect(pgDraft.status).toBe(PolicyStatus.AWAITING_CONFIRMATION);
        await expect(
          policySvc.approvePolicyVersion(pec.id, adminUser.id, Role.PRINCIPAL, pgDraft.versions[0].id, 'APPROVED'),
        ).rejects.toThrow(/pendingConfirmation/);

        // 6. Attendance: No OD under R2024, QR expiry, duplicate, wrong section, cancelled, device raw biometric block
        const section = await prisma.withTenant(pec.id, (tx) => tx.section.findFirstOrThrow());
        const subject = await prisma.withTenant(pec.id, (tx) => tx.subject.findFirstOrThrow());
        const student2 = await prisma.withTenant(pec.id, (tx) => tx.student.findFirstOrThrow({ where: { registerNumber: '111423104002' } }));

        const sess = await attSvc.createSession(pec.id, facultyLogin.user.id, section.id, subject.id);
        await expect(attSvc.scanQr(pec.id, sess.id, student2.id, 'bad-token')).rejects.toThrow(/QR expired or invalid/);
        const qrRec = await attSvc.scanQr(pec.id, sess.id, student2.id, sess.qrToken!);
        expect(qrRec.status).toBe(AttendanceStatus.PRESENT);
        await expect(attSvc.scanQr(pec.id, sess.id, student2.id, sess.qrToken!)).rejects.toThrow(/Duplicate scan/);

        // OD correction strictly blocked by verified R2024 Clause 10 policy
        await expect(
          attSvc.requestCorrection(pec.id, facultyLogin.user.id, qrRec.id, AttendanceStatus.ON_DUTY, 'NSS event'),
        ).rejects.toThrow(/eliminated under R2024/);

        // Raw biometric payload strictly rejected
        await expect(
          attSvc.simulateDeviceScan(pec.id, {
            deviceType: 'BIOMETRIC',
            deviceCode: 'BIO-CSE-01',
            studentId: student2.id,
            sessionId: sess.id,
            fingerprint: 'raw-template-bytes',
          }),
        ).rejects.toThrow(/Raw biometric templates\/images are prohibited/);

        await prisma.withTenant(pec.id, (tx) => tx.attendanceSession.update({ where: { id: sess.id }, data: { state: SessionState.CANCELLED } }));
        await expect(attSvc.scanQr(pec.id, sess.id, student2.id, sess.qrToken!)).rejects.toThrow(/Class is cancelled/);

        // 7. Marks Approval, Exam Cell vs COE Publish Isolation, 4th-Attempt CAM Expiry & AI Human Approval Invariant
        const assessment = await prisma.withTenant(pec.id, (tx) => tx.assessment.findFirstOrThrow());
        const mark4th = await marksSvc.upsertDraftMark(pec.id, facultyLogin.user.id, assessment.id, student2.id, 65, {
          camScore: 30,
          eseScore: 70,
          eseMax: 100,
          attemptNumber: 4,
        });
        expect(mark4th.camScore).toBe(0); // Clause 11.2.2 CAM expired at 4th attempt

        await expect(
          marksSvc.transitionState(pec.id, adminUser.id, Role.EXAM_CELL_STAFF as never, mark4th.id, MarksState.PUBLISHED),
        ).rejects.toThrow(/Only Controller of Examinations or Principal/);

        // AI upload saves extracted rows WITHOUT creating official mark entries until human approval
        const beforeCount = await prisma.withTenant(pec.id, (tx) => tx.markEntry.count({ where: { institutionId: pec.id } }));
        const allocation = await prisma.withTenant(pec.id, (tx) =>
          tx.facultyAllocation.findFirstOrThrow({ where: { institutionId: pec.id, facultyUserId: facultyLogin.user.id, sectionId: student2.sectionId } }),
        );
        const scanTest = await prisma.withTenant(pec.id, (tx) =>
          tx.assessment.create({ data: { institutionId: pec.id, name: 'Review fixture', subjectId: allocation.subjectId, maxMarks: 10, weightage: 1 } }),
        );
        let pendingId = '';
        const scanner = vi.spyOn(globalThis, 'fetch');
        try {
          const scan = () => marksSvc.processAiScan(pec.id, facultyLogin.user.id, scanTest.id, 'sheet.png', Buffer.from('test'), Role.FACULTY as never);
          scanner.mockRejectedValueOnce(new Error('offline'));
          await expect(scan()).rejects.toThrow(/No scores saved/);
          scanner.mockResolvedValueOnce(Response.json({ predictions: [] }));
          await expect(scan()).rejects.toThrow(/No scores saved/);
          scanner.mockResolvedValueOnce(
            Response.json({
              template_id: 'TEST',
              model_version: 'test',
              predictions: [{ register_number: '111423104001', digits: ['8'], score: 8, confidence: 0.86, needs_review: true }],
            }),
          );
          const aiRes = await scan();
          pendingId = aiRes.upload.id;
          expect(aiRes.upload.status).toBe('EXTRACTED_PENDING_REVIEW');
        } finally {
          scanner.mockRestore();
        }
        const midCount = await prisma.withTenant(pec.id, (tx) => tx.markEntry.count({ where: { institutionId: pec.id } }));
        expect(midCount).toBe(beforeCount);
        const review = (score: number, actor = facultyLogin.user.id) =>
          marksSvc.approveAiScan(pec.id, actor, pendingId, [{ registerNumber: student2.registerNumber, score }], Role.FACULTY as never);
        await expect(review(11)).rejects.toThrow();
        await expect(review(9, hodLogin.user.id)).rejects.toThrow();
        await review(9);
        await expect(review(9)).rejects.toThrow();
        const drafts = await prisma.withTenant(pec.id, (tx) => tx.markEntry.findMany({ where: { institutionId: pec.id, assessmentId: scanTest.id } }));
        expect(drafts).toMatchObject([{ state: 'DRAFT', score: 9, studentId: student2.id }]);
        const advance = async (role: Role, state: MarksState) => {
          const reviewer = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role, isActive: true } }));
          return marksSvc.transitionState(pec.id, reviewer.id, role as never, drafts[0].id, state);
        };
        await expect(advance(Role.EXAM_CONTROLLER, MarksState.PUBLISHED)).rejects.toThrow(/previous review/);
        await marksSvc.transitionState(pec.id, facultyLogin.user.id, Role.FACULTY as never, drafts[0].id, MarksState.FACULTY_VERIFIED);
        await advance(Role.HOD, MarksState.HOD_APPROVED);
        await advance(Role.EXAM_CELL_STAFF, MarksState.EXAM_CELL_VALIDATED);
        expect((await advance(Role.EXAM_CONTROLLER, MarksState.PUBLISHED)).state).toBe(MarksState.PUBLISHED);

        // 8. Parent isolation, Student duplicate register check & Campus Ops
        const collegeSvc = new CollegeService(prisma, scopeSvc);
        await expect(
          collegeSvc.createStudent(pec.id, { registerNumber: '111423104001', fullName: 'Dup', email: 'dup@prathyusha.edu', sectionId: section.id }),
        ).rejects.toThrow(/Duplicate register number/);

        const parentUser = await prisma.withTenant(pec.id, (tx) => tx.user.findFirstOrThrow({ where: { email: 'parent@prathyusha.edu' } }));
        await expect(marksSvc.getStudentPublishedMarks(pec.id, student2.id, { sub: parentUser.id, role: Role.PARENT as never })).rejects.toThrow(/verified linked children/);

        const books = await opsSvc.listLibraryBooks(pec.id);
        expect(books.length).toBeGreaterThan(0);

        const svcService = new StudentServicesService(prisma, scopeSvc);
        const student1Login = await authSvc.login('PEC01', 'student@prathyusha.edu', 'CampusOne@123', undefined, undefined, Role.STUDENT);
        const stuInv = await svcService.listInvoices(pec.id, { sub: student1Login.user.id, role: Role.STUDENT as never });
        expect(stuInv.every((i) => i.studentId !== student2.id)).toBe(true);

        const stuAccess = await authSvc.getMyAccessSummary(pec.id, student1Login.user.id, Role.STUDENT);
        expect(stuAccess.split.view.length).toBeGreaterThan(0);
        expect(stuAccess.split.approveConfig.length).toBe(0);
        expect(stuAccess.profile?.cannotAccess.length).toBeGreaterThan(0);

        // 9. Public College Profile (no PII leak), Live Profile Edit, File Storage Security & RLS Isolation, Ticket Setup & Change Requests
        const setupSvc = new SetupService(prisma);
        const pubProfile = await setupSvc.getPublicProfile('PEC01');
        expect(pubProfile.institution.tneaCode).toBe('1110');
        expect(pubProfile.departments.length).toBeGreaterThanOrEqual(12);
        expect('id' in pubProfile.institution).toBe(false);

        const storageSvc = new StorageService(prisma);
        await expect(
          storageSvc.uploadFile(
            pec.id,
            facultyLogin.user.id,
            {
              originalname: 'xss.svg',
              mimetype: 'image/svg+xml',
              size: 16,
              buffer: Buffer.from('<svg></svg>'),
            } as Express.Multer.File,
            { entityType: 'Student', entityId: student2.id },
          ),
        ).rejects.toThrow(/Unsupported file format/);

        const uploadedPdf = await storageSvc.uploadFile(
          pec.id,
          facultyLogin.user.id,
          {
            originalname: 'marksheet-sample.pdf',
            mimetype: 'application/pdf',
            size: 18,
            buffer: Buffer.from('%PDF-1.4 test doc'),
          } as Express.Multer.File,
          { entityType: 'Student', entityId: student2.id, category: 'STUDENT_DOC' },
        );
        expect(uploadedPdf.checksumSha256.length).toBe(64);

        // Tenant TECH02 & unrelated Student 1 must NOT access Student 2's file
        await expect(
          storageSvc.getFileForDownload(tech.id, adminUser.id, Role.INSTITUTION_SUPER_ADMIN as never, uploadedPdf.id),
        ).rejects.toThrow(/File not found/);
        await expect(
          storageSvc.getFileForDownload(pec.id, student1Login.user.id, Role.STUDENT as never, uploadedPdf.id),
        ).rejects.toThrow(/do not have permission/);

        const downloaded = await storageSvc.getFileForDownload(pec.id, facultyLogin.user.id, Role.FACULTY as never, uploadedPdf.id);
        expect(downloaded.buffer.toString()).toContain('%PDF-1.4');
        await storageSvc.deleteFile(pec.id, adminUser.id, uploadedPdf.id);

        // Ticket Setup + Change Requests Routing + Auto-Apply Delegation Approval + Auditor Block
        const reqSvc = new ChangeRequestsService(prisma);
        const ticketCfg = await reqSvc.getTicketSetup(pec.id);
        expect(ticketCfg.categories.some((c) => c.code === 'IT_SUPPORT')).toBe(true);
        const savedCfg = await reqSvc.saveTicketSetup(pec.id, adminUser.id, {
          ...ticketCfg,
          autoEscalateAfterHours: 18,
        });
        expect(savedCfg.autoEscalateAfterHours).toBe(18);

        const accessReq = await reqSvc.createRequest(pec.id, facultyLogin.user.id, Role.FACULTY as never, {
          requestType: 'ACCESS_PERMISSION',
          targetEntity: 'UserRole',
          targetEntityId: facultyLogin.user.id,
          title: 'Temporary Class Advisor Access for Substitution',
          description: 'Need temporary Class Advisor rights for CSE-A this week.',
          proposedPatchJson: { roleCode: Role.CLASS_ADVISOR, validDays: 5 },
        });
        expect(accessReq.targetRole).toBe(Role.INSTITUTION_SUPER_ADMIN);

        await expect(
          reqSvc.decideRequest(pec.id, facultyLogin.user.id, Role.INTERNAL_AUDITOR as never, accessReq.id, 'APPROVED'),
        ).rejects.toThrow(/Internal Auditor role is strictly read-only/);

        const approvedReq = await reqSvc.decideRequest(
          pec.id,
          adminUser.id,
          Role.INSTITUTION_SUPER_ADMIN as never,
          accessReq.id,
          'APPROVED',
          'Approved for 5 days',
        );
        expect(approvedReq.status).toBe('APPROVED');

        // Verify CrmService.updateEnquiry & CollegeService.updateStudent
        const crmSvc = new CrmService(prisma, new AuditService(prisma));
        const createdEnq = await crmSvc.createEnquiry(pec.id, {
          applicantName: 'Meera Test Applicant',
          email: `meera.${Date.now()}@example.com`,
          phone: `9840${Math.floor(100000 + Math.random() * 899999)}`,
          source: 'PEC Website',
          quota: 'TNEA Counselling',
          courseInterest: 'B.E. Computer Science & Engineering',
          cutoffScore: 191.5,
          city: 'Chennai',
        });
        const editedEnq = await crmSvc.updateEnquiry(pec.id, adminUser.id, createdEnq.id, {
          cutoffScore: 193.0,
          city: 'Thiruvallur',
        });
        expect(editedEnq.cutoffScore).toBe(193.0);
        expect(editedEnq.city).toBe('Thiruvallur');

        // Phase 13: ScopeResolverService (PLATFORM_OWNER zero PII, HOD department scope, GRIEVANCE_OFFICER assigned cases, Reports summary)
        const platformOwner = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { role: Role.PLATFORM_OWNER } }),
        );
        const platformScope = await scopeSvc.resolve(pec.id, platformOwner.id, Role.PLATFORM_OWNER);
        expect(platformScope.hasPlatformWide).toBe(true);
        const ownerSearch = await svcService.roleScopedSearch(pec.id, 'Aarav', { sub: platformOwner.id, role: Role.PLATFORM_OWNER as never });
        expect(ownerSearch).toEqual([]);

        const cseDept = await prisma.withTenant(pec.id, (tx) => tx.department.findFirstOrThrow({ where: { code: 'CSE' } }));
        await rbacSvc.assignScope(pec.id, adminUser.id, hodLogin.user.id, Role.HOD, AccessScope.DEPARTMENT, cseDept.id, 'CSE Dept');
        const hodScope = await scopeSvc.resolve(pec.id, hodLogin.user.id, Role.HOD);
        expect(hodScope.departmentIds).toContain(cseDept.id);

        // Faculty assigned-subject & fail-closed unassigned-faculty check
        const allocatedAssessments = await marksSvc.listAssessments(pec.id, { sub: facultyUser.id, role: Role.FACULTY as never });
        expect(allocatedAssessments.length).toBeGreaterThanOrEqual(1);
        const unassignedFacUser = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.LIBRARIAN } }),
        );
        const blockedFacAssessments = await marksSvc.listAssessments(pec.id, { sub: unassignedFacUser.id, role: Role.FACULTY as never });
        expect(blockedFacAssessments).toEqual([]);

        const eceDept = await prisma.withTenant(pec.id, (tx) => tx.department.findFirst({ where: { code: { not: 'CSE' } } }));
        if (eceDept) {
          expect(hodScope.departmentIds).not.toContain(eceDept.id);
        }

        const hodReport = await svcService.getReportsSummary(pec.id, { sub: hodLogin.user.id, role: Role.HOD as never });
        expect(hodReport.scopeApplied).toBe('DEPARTMENT');
        expect(hodReport.departments.every((d) => d.id === cseDept.id)).toBe(true);
        expect(hodReport.financeSummary.visible).toBe(false);

        const grievanceOfficer = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.GRIEVANCE_OFFICER } }),
        );
        const assignedComplaints = await svcService.listComplaints(pec.id, { sub: grievanceOfficer.id, role: Role.GRIEVANCE_OFFICER as never });
        const unassignedComplaint = await svcService.createComplaint(pec.id, facultyLogin.user.id, 'Academic', 'Unassigned test complaint');
        const officerAfter = await svcService.listComplaints(pec.id, { sub: grievanceOfficer.id, role: Role.GRIEVANCE_OFFICER as never });
        expect(officerAfter.some((c) => c.id === unassignedComplaint.id)).toBe(false);
        expect(Array.isArray(assignedComplaints)).toBe(true);

        // Multi-step ApprovalWorkflow: anti-self-approval, sequential ordering, reject/resubmit, final approve
        const principalUser = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.PRINCIPAL } }),
        );
        const wf = await reqSvc.createWorkflow(pec.id, facultyLogin.user.id, {
          entityType: 'POLICY_REVISION',
          entityId: 'POL-TEST-2026',
          approverRoles: [Role.HOD, Role.PRINCIPAL],
        });
        await expect(
          reqSvc.advanceWorkflow(pec.id, facultyLogin.user.id, Role.FACULTY as never, wf.id, { decision: 'APPROVED' }),
        ).rejects.toThrow(/Initiator cannot approve/);
        await expect(
          reqSvc.advanceWorkflow(pec.id, principalUser.id, Role.PRINCIPAL as never, wf.id, { decision: 'APPROVED' }),
        ).rejects.toThrow(/Step 1 requires role HOD/);

        const step1 = await reqSvc.advanceWorkflow(pec.id, hodLogin.user.id, Role.HOD as never, wf.id, { decision: 'APPROVED', remarks: 'Verified by HOD' });
        expect(step1.status).toBe('IN_PROGRESS');

        const rejectedWf = await reqSvc.advanceWorkflow(pec.id, principalUser.id, Role.PRINCIPAL as never, wf.id, { decision: 'REJECTED', remarks: 'Clarify clause 4' });
        expect(rejectedWf.status).toBe('REJECTED');

        const resubmitted = await reqSvc.advanceWorkflow(pec.id, facultyLogin.user.id, Role.FACULTY as never, wf.id, { resubmit: true });
        expect(resubmitted.status).toBe('PENDING');

        await reqSvc.advanceWorkflow(pec.id, hodLogin.user.id, Role.HOD as never, wf.id, { decision: 'APPROVED' });
        const finalApproved = await reqSvc.advanceWorkflow(pec.id, principalUser.id, Role.PRINCIPAL as never, wf.id, { decision: 'APPROVED' });
        expect(finalApproved.status).toBe('APPROVED');

        // Phase 10 Security & 28-Role Completeness Verification:
        // 1. Verify PostgreSQL runtime role campusone_app does NOT bypass RLS
        const pgRoleFlags = await prisma.$queryRaw<Array<{ rolsuper: boolean; rolbypassrls: boolean }>>`
          SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user
        `;
        expect(pgRoleFlags[0]).toEqual({ rolsuper: false, rolbypassrls: false });

        // 2. Verify all 28 canonical institutional roles in PEC01 authenticate & resolve their role
        const canonical28Emails = [
          'superadmin@prathyusha.edu', 'admin@prathyusha.edu', 'management@prathyusha.edu', 'principal@prathyusha.edu',
          'vp@prathyusha.edu', 'dean@prathyusha.edu', 'registrar@prathyusha.edu', 'adminofficer@prathyusha.edu',
          'hod@prathyusha.edu', 'progcoord@prathyusha.edu', 'faculty@prathyusha.edu', 'advisor@prathyusha.edu',
          'coe@prathyusha.edu', 'exam@prathyusha.edu', 'admissions@prathyusha.edu', 'accountsmanager@prathyusha.edu',
          'accounts@prathyusha.edu', 'librarian@prathyusha.edu', 'warden@prathyusha.edu', 'transport@prathyusha.edu',
          'mess@prathyusha.edu', 'placement@prathyusha.edu', 'itadmin@prathyusha.edu', 'grievance@prathyusha.edu',
          'auditor@prathyusha.edu', 'attoperator@prathyusha.edu', 'student@prathyusha.edu', 'parent@prathyusha.edu',
        ];
        const all28Rows = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findMany({
            where: { institutionId: pec.id, isActive: true, email: { in: canonical28Emails } },
            select: { email: true, role: true },
          }),
        );
        expect(new Set(all28Rows.map((u) => u.role)).size).toBe(28);
        for (const row of all28Rows) {
          const logged = await authSvc.login('PEC01', row.email, 'CampusOne@123');
          expect(logged.user.role).toBe(row.role);
        }

        // 3. Remember-device TTL policy verification (rememberDevice=false -> 12h session)
        const shortLogin = await authSvc.login('PEC01', 'student@prathyusha.edu', 'CampusOne@123', undefined, undefined, undefined, false);
        const shortJwt = await jwt.verifyAsync<{ sessionId: string }>(shortLogin.accessToken);
        const shortSess = await prisma.withTenant(pec.id, (tx) =>
          tx.session.findUniqueOrThrow({ where: { id: shortJwt.sessionId } }),
        );
        const hoursDiff = (shortSess.expiresAt.getTime() - shortSess.createdAt.getTime()) / (60 * 60 * 1000);
        expect(hoursDiff).toBeLessThanOrEqual(13);

        // 4. Negative security tests across domains:
        // Faculty cannot self-approve own draft mark directly to HOD_APPROVED
        await expect(
          marksSvc.transitionState(pec.id, facultyLogin.user.id, Role.FACULTY as never, mark4th.id, MarksState.HOD_APPROVED),
        ).rejects.toThrow(/Only HOD, Dean, Principal, or Admin/);

        // Accounts Staff cannot cancel official fee receipts (Accounts Manager or Principal only)
        const accountsStaff = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.ACCOUNTS_STAFF } }),
        );
        await expect(
          svcService.cancelReceipt(pec.id, accountsStaff.id, Role.ACCOUNTS_STAFF as never, 'inv-1', 'Unauthorized attempt'),
        ).rejects.toThrow(/Only Accounts Manager or Principal/);

        // IT Administrator receives zero student/fee PII from roleScopedSearch and dashboard stats
        const itAdmin = await prisma.withTenant(pec.id, (tx) =>
          tx.user.findFirstOrThrow({ where: { institutionId: pec.id, role: Role.IT_ADMINISTRATOR } }),
        );
        const itDash = await svcService.getDashboardStats(pec.id, { sub: itAdmin.id, role: Role.IT_ADMINISTRATOR as never });
        expect(itDash.students).toBe(0);
        expect(itDash.pendingFees).toBe(0);
        const itSearch = await svcService.roleScopedSearch(pec.id, 'Aarav', { sub: itAdmin.id, role: Role.IT_ADMINISTRATOR as never });
        expect(itSearch.some((r) => r.category === 'Fee / Receipt' || r.category === 'Admission Enquiry')).toBe(false);
      } finally {
        await prisma.$disconnect();
      }
    },
    60000,
  );
});
