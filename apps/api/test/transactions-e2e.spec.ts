import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Role as SharedRole } from '@campusone/shared-types';
import { describe, expect, it } from 'vitest';
import { AcademicsService } from '../src/academics/academics.service';
import { AttendanceService } from '../src/attendance/attendance.service';
import { CrmService } from '../src/crm/crm.service';
import { GrcService } from '../src/grc/grc.service';
import { MarketingService } from '../src/marketing/marketing.service';
import { OperationsService } from '../src/operations/operations.service';
import { PolicyService } from '../src/policy/policy.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/rbac/audit.service';
import { ScopeResolverService } from '../src/rbac/scope.service';
import { ChangeRequestsService } from '../src/requests/requests.service';
import { StudentServicesService } from '../src/services/services.service';
import { SetupService } from '../src/setup/setup.service';
import { StorageService } from '../src/storage/storage.service';

describe('CampusOne Comprehensive 80-Module PostgreSQL Business Transactions', () => {
  it('executes persisted W10-W11, A04-A09, C14, F01-F06, S01-S09, G10, S12 & RBAC workflows cleanly', async () => {
    const prisma = new PrismaService();
    await prisma.$connect();

    const auditSvc = new AuditService(prisma);
    const scopeSvc = new ScopeResolverService(prisma);
    const policySvc = new PolicyService(prisma);
    const setupSvc = new SetupService(prisma);
    const academicsSvc = new AcademicsService(prisma, auditSvc);
    const attSvc = new AttendanceService(prisma, policySvc, scopeSvc);
    const crmSvc = new CrmService(prisma, auditSvc);
    const marketingSvc = new MarketingService(prisma, auditSvc);
    const servicesSvc = new StudentServicesService(prisma, scopeSvc);
    const opsSvc = new OperationsService(prisma);
    const grcSvc = new GrcService(prisma, auditSvc);
    const storageSvc = new StorageService(prisma);
    const reqSvc = new ChangeRequestsService(prisma);

    const suffix = Date.now().toString().slice(-6);

    try {
      const pec = await prisma.institution.findUniqueOrThrow({ where: { code: 'PEC01' } });
      const tech = await prisma.institution.findUniqueOrThrow({ where: { code: 'TECH02' } });

      const [admin, faculty, hod, studentUser, stu, librarian, warden, transportMgr, placementOff, accMgr, itAdmin, auditor, platformOwner] =
        await prisma.withTenant(pec.id, async (tx) => {
          const users = await tx.user.findMany({ where: { institutionId: pec.id, isActive: true } });
          const byEmail = (prefix: string) => users.find((u) => u.email.startsWith(prefix))!;
          const stuU = byEmail('student@');
          const st = await tx.student.findFirstOrThrow({ where: { institutionId: pec.id, userId: stuU.id } });
          return [
            byEmail('admin@'),
            byEmail('faculty@'),
            byEmail('hod@'),
            stuU,
            st,
            byEmail('librarian@'),
            byEmail('warden@'),
            byEmail('transport@'),
            byEmail('placement@'),
            byEmail('accountsmanager@'),
            byEmail('itadmin@'),
            byEmail('auditor@'),
            users.find((u) => u.role === Role.PLATFORM_OWNER)!,
          ];
        });

      // 1. W10 WebsiteItem, W11 CampusAnnouncement & A04 AcademicHoliday + tenant isolation
      const webItem = await setupSvc.createWebsiteItem(pec.id, admin.id, {
        title: `R2024 Handbook ${suffix}`,
        kind: 'DOWNLOAD',
        publish: true,
      });
      const announcement = await setupSvc.createAnnouncement(pec.id, admin.id, {
        title: `Placement Orientation ${suffix}`,
        kind: 'EVENT',
        publish: true,
      });
      await setupSvc.createHoliday(pec.id, admin.id, {
        date: '2027-01-15',
        title: `Pongal Celebration ${suffix}`,
      });
      const pubPec = await setupSvc.getPublicContent('PEC01');
      const pubTech = await setupSvc.getPublicContent('TECH02');
      expect(pubPec.websiteItems.some((w) => w.id === webItem.id)).toBe(true);
      expect(pubPec.announcements.some((a) => a.id === announcement.id)).toBe(true);
      expect(pubTech.websiteItems.some((w) => w.id === webItem.id)).toBe(false);

      // 2. A07 LearningItem, A08 Student Submission (duplicate blocked), A09 MentoringRecord
      const alloc = await prisma.withTenant(pec.id, (tx) =>
        tx.facultyAllocation.findFirstOrThrow({ where: { institutionId: pec.id, facultyUserId: faculty.id, sectionId: stu.sectionId } }),
      );
      const otherSection = await prisma.withTenant(pec.id, (tx) =>
        tx.section.findFirst({ where: { institutionId: pec.id, id: { not: stu.sectionId } } }),
      );
      if (otherSection) {
        await expect(
          academicsSvc.createLearningItem(pec.id, faculty.id, SharedRole.FACULTY, {
            title: 'Unauthorized Cross-Section Item',
            kind: 'ASSIGNMENT',
            sectionId: otherSection.id,
            subjectId: alloc.subjectId,
          }),
        ).rejects.toThrow(ForbiddenException);
      }

      const lItem = await academicsSvc.createLearningItem(pec.id, faculty.id, SharedRole.FACULTY, {
        title: `Compiler Design Lab ${suffix}`,
        kind: 'ASSIGNMENT',
        sectionId: stu.sectionId,
        subjectId: alloc.subjectId,
        publish: true,
      });
      const sub = await academicsSvc.submitAssignment(pec.id, studentUser.id, SharedRole.STUDENT, lItem.id);
      expect(sub.status).toBe('SUBMITTED');
      await expect(academicsSvc.submitAssignment(pec.id, studentUser.id, SharedRole.STUDENT, lItem.id)).rejects.toThrow(ConflictException);
      const reviewed = await academicsSvc.reviewSubmission(pec.id, faculty.id, SharedRole.FACULTY, sub.id, 'REVIEWED');
      expect(reviewed.status).toBe('REVIEWED');

      const mentorRec = await academicsSvc.createMentoring(pec.id, faculty.id, SharedRole.CLASS_ADVISOR, {
        studentId: stu.id,
        meetingAt: new Date().toISOString(),
        status: 'COMPLETED',
      });
      expect(mentorRec.status).toBe('COMPLETED');
      const stuMentoring = await academicsSvc.listMentoring(pec.id, { sub: studentUser.id, role: SharedRole.STUDENT });
      expect(stuMentoring.some((m) => m.id === mentorRec.id)).toBe(true);

      // 3. A06 Timetable Entry, Clash Prevention & Substitution
      const slotPeriod = (Number(suffix) % 6) + 1;
      const ttEntry =
        (await prisma.withTenant(pec.id, (tx) => tx.timetableEntry.findFirst({ where: { institutionId: pec.id } }))) ??
        (await attSvc.createTimetableEntry(pec.id, hod.id, {
          sectionId: stu.sectionId,
          subjectId: alloc.subjectId,
          facultyId: faculty.id,
          dayOfWeek: 3,
          period: slotPeriod,
          room: `LH-${suffix}`,
        }));
      await expect(
        attSvc.createTimetableEntry(pec.id, hod.id, {
          sectionId: stu.sectionId,
          subjectId: alloc.subjectId,
          facultyId: faculty.id,
          dayOfWeek: ttEntry.dayOfWeek,
          period: ttEntry.period,
          room: ttEntry.room,
        }),
      ).rejects.toThrow(ConflictException);
      const ttSub = await attSvc.requestSubstitution(pec.id, faculty.id, {
        timetableEntryId: ttEntry.id,
        date: '2027-02-01',
        substituteUserId: hod.id,
      });
      const decidedSub = await attSvc.decideSubstitution(pec.id, hod.id, ttSub.id, 'APPROVED');
      expect(decidedSub.status).toBe('APPROVED');

      // 4. C14 Bulk Import & Export + Duplicates + Marketing Integrations
      const imp = await crmSvc.importEnquiries(pec.id, admin.id, SharedRole.ADMISSION_OFFICER, [
        { applicantName: `Imp One ${suffix}`, email: `imp1-${suffix}@example.com`, phone: `9800${suffix}`, source: 'Website' },
        { applicantName: `Imp Dup ${suffix}`, email: `imp1-${suffix}@example.com`, phone: `9800${suffix}`, source: 'Website' },
      ]);
      expect(imp.imported).toBe(1);
      expect(imp.skipped).toBe(1);
      expect(imp.transfer.direction).toBe('IMPORT');
      const exp = await crmSvc.exportEnquiries(pec.id, admin.id, SharedRole.ADMISSION_OFFICER);
      expect(exp.transfer.direction).toBe('EXPORT');
      expect(exp.rows.length).toBeGreaterThanOrEqual(1);
      const integ = marketingSvc.listIntegrations();
      expect(integ.find((i) => i.channel === 'WEBSITE_FORMS')?.status).toBe('CONNECTED');
      expect(integ.find((i) => i.channel === 'GOOGLE_ADS')?.status).toBe('PENDING_CREDENTIALS');

      // 5. F01-F06 Finance Structures, Invoice Issue (no duplicates), Double Pay Guard & Reconciliation
      const feeStruct = await servicesSvc.createFeeStructure(pec.id, accMgr.id, {
        name: `Special Workshop ${suffix}`,
        amountInr: 1500,
        dueDate: '2027-03-01',
        categoryCode: `WRK${suffix}`,
      });
      expect(feeStruct.amountPaise).toBe(150000);
      const invTitle = `Lab Kit ${suffix}`;
      const inv = await servicesSvc.issueStudentInvoice(pec.id, accMgr.id, {
        studentId: stu.id,
        title: invTitle,
        amountInr: 750,
      });
      await expect(
        servicesSvc.issueStudentInvoice(pec.id, accMgr.id, { studentId: stu.id, title: invTitle, amountInr: 750 }),
      ).rejects.toThrow(ConflictException);
      const paid = await servicesSvc.recordCounterPayment(pec.id, accMgr.id, inv.id, 'CASH');
      expect(paid.status).toBe('PAID');
      await expect(servicesSvc.recordCounterPayment(pec.id, accMgr.id, inv.id, 'CASH')).rejects.toThrow(ConflictException);
      const recon = await servicesSvc.getFinanceReconciliation(pec.id);
      expect(recon.collectedPaise).toBeGreaterThanOrEqual(75000);

      // 6. S01-S09 Library concurrency, Hostel transfer/vacate, Transport capacity, Placement eligibility
      const book = await opsSvc.createLibraryBook(pec.id, librarian.id, {
        isbn: `978-TEST-${suffix}`,
        title: `Concurrent Algorithms ${suffix}`,
        author: 'R. Cormen',
        totalCopies: 1,
      });
      const [i1, i2] = await Promise.allSettled([
        opsSvc.issueBook(pec.id, book.id, stu.id, 7),
        opsSvc.issueBook(pec.id, book.id, stu.id, 7),
      ]);
      const fulfilledIssues = [i1, i2].filter((r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof opsSvc.issueBook>>> => r.status === 'fulfilled');
      expect(fulfilledIssues.length).toBe(1);
      const renewed = await opsSvc.renewBook(pec.id, librarian.id, fulfilledIssues[0].value.id, 7);
      expect(renewed.dueAt.getTime()).toBeGreaterThan(fulfilledIssues[0].value.dueAt.getTime());
      const [r1, r2] = await Promise.allSettled([
        opsSvc.returnBook(pec.id, fulfilledIssues[0].value.id),
        opsSvc.returnBook(pec.id, fulfilledIssues[0].value.id),
      ]);
      expect([r1, r2].filter((r) => r.status === 'fulfilled').length).toBe(1);

      const hAlloc = await opsSvc.allocateHostel(pec.id, warden.id, { studentId: stu.id, hostelBlock: 'Kurinji', roomNumber: 'C-101' });
      const hTrans = await opsSvc.transferHostelRoom(pec.id, warden.id, hAlloc.id, 'Kurinji', 'C-202');
      expect(hTrans.roomNumber).toBe('C-202');
      const hVac = await opsSvc.vacateHostelRoom(pec.id, warden.id, hAlloc.id);
      expect(hVac.status).toBe('VACATED');

      const tRoute = await opsSvc.createTransportRoute(pec.id, {
        routeCode: `R-${suffix}`,
        origin: 'Avadi',
        vehicleNo: `TN-20-${suffix}`,
        capacity: 1,
      });
      const tAccess = await opsSvc.allocateTransport(pec.id, transportMgr.id, tRoute.id, stu.id);
      expect(tAccess.status).toBe('ACTIVE');
      await expect(opsSvc.allocateTransport(pec.id, transportMgr.id, tRoute.id, stu.id)).rejects.toThrow(ConflictException);

      const pDrive = await opsSvc.createPlacementDrive(pec.id, {
        companyName: `Infosys ${suffix}`,
        roleTitle: 'SDE',
        minCgpa: 6.0,
        maxArrears: 2,
        driveDate: '2027-04-01',
      });
      const pReg = await opsSvc.registerPlacement(pec.id, pDrive.id, stu.id);
      const pShort = await opsSvc.updatePlacementStatus(pec.id, placementOff.id, pReg.id, 'SHORTLISTED');
      expect(pShort.status).toBe('SHORTLISTED');

      // 7. G10 Recovery Evidence & S12 Storage Analytics
      const rec = await grcSvc.recordRecoveryEvidence(pec.id, admin.id, SharedRole.INSTITUTION_SUPER_ADMIN, {
        kind: 'RESTORE_DRILL',
        status: 'VERIFIED',
      });
      expect(rec.status).toBe('VERIFIED');
      const sStats = await storageSvc.getAnalytics(pec.id);
      expect(sStats.quotaBytes).toBeGreaterThan(0);

      // 8. Platform Owner, Internal Auditor & IT Administrator restrictions
      await expect(
        reqSvc.createRequest(pec.id, auditor.id, SharedRole.INTERNAL_AUDITOR, {
          requestType: 'DATA_CORRECTION',
          targetEntity: 'Student',
          title: 'Auditor should fail',
          description: 'Read only',
        }),
      ).rejects.toThrow(ForbiddenException);
      await expect(
        reqSvc.createRequest(pec.id, platformOwner.id, SharedRole.PLATFORM_OWNER, {
          requestType: 'IT_SUPPORT',
          targetEntity: 'General',
          title: 'PO IT ticket',
          description: 'Blocked',
        }),
      ).rejects.toThrow(ForbiddenException);
      const ticket = await reqSvc.createRequest(pec.id, faculty.id, SharedRole.FACULTY, {
        requestType: 'IT_SUPPORT',
        targetEntity: 'General',
        title: `Projector calibration ${suffix}`,
        description: 'HDMI port flickering',
      });
      await expect(
        reqSvc.decideRequest(pec.id, itAdmin.id, SharedRole.IT_ADMINISTRATOR, ticket.id, 'APPROVED', 'Cannot approve'),
      ).rejects.toThrow(ForbiddenException);
    } finally {
      await prisma.$disconnect();
    }
  }, 60000);
});
