import { randomUUID } from 'node:crypto';
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role as DbRole } from '@prisma/client';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { boxCoxGradeCohort } from '../marks/marks.service';

@Injectable()
export class OperationsService {
  constructor(private prisma: PrismaService) {}

  // Hostel
  listHostel(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.hostelAllocation.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  allocateHostel(institutionId: string, actorId: string, data: { studentId: string; hostelBlock: string; roomNumber: string }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stu = await tx.student.findFirst({ where: { institutionId, OR: [{ id: data.studentId }, { registerNumber: data.studentId }] } });
      const targetId = stu?.id ?? data.studentId;
      const alloc = await tx.hostelAllocation.create({
        data: { institutionId, studentId: targetId, hostelBlock: data.hostelBlock, roomNumber: data.roomNumber, wardenUserId: actorId },
      });
      if (stu) {
        await tx.serviceStudentAccess.upsert({
          where: {
            institutionId_operatorId_serviceRole_studentId: {
              institutionId,
              operatorId: actorId,
              serviceRole: DbRole.HOSTEL_WARDEN,
              studentId: stu.id,
            },
          },
          update: { status: 'ACTIVE', expiresAt: new Date(Date.now() + 365 * 86400000) },
          create: {
            institutionId,
            sourceKey: `SSA-HST-${randomUUID().slice(0, 10)}`,
            status: 'ACTIVE',
            serviceRole: DbRole.HOSTEL_WARDEN,
            expiresAt: new Date(Date.now() + 365 * 86400000),
            operatorId: actorId,
            studentId: stu.id,
          },
        });
      }
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'HOSTEL_ALLOCATED', entity: 'HostelAllocation', entityId: alloc.id },
      });
      return alloc;
    });
  }

  transferHostelRoom(institutionId: string, actorId: string, id: string, hostelBlock: string, roomNumber: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.hostelAllocation.findFirst({ where: { id, institutionId } });
      if (!existing || existing.status !== 'ACTIVE') throw new NotFoundException('Active hostel allocation not found');
      const updated = await tx.hostelAllocation.update({
        where: { id },
        data: { hostelBlock: hostelBlock.trim(), roomNumber: roomNumber.trim() },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'HOSTEL_TRANSFERRED', entity: 'HostelAllocation', entityId: id, metadata: { hostelBlock, roomNumber } },
      });
      return updated;
    });
  }

  vacateHostelRoom(institutionId: string, actorId: string, id: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.hostelAllocation.findFirst({ where: { id, institutionId } });
      if (!existing || existing.status !== 'ACTIVE') throw new NotFoundException('Active hostel allocation not found');
      const updated = await tx.hostelAllocation.update({ where: { id }, data: { status: 'VACATED' } });
      await tx.serviceStudentAccess.updateMany({
        where: { institutionId, studentId: existing.studentId, serviceRole: DbRole.HOSTEL_WARDEN, status: 'ACTIVE' },
        data: { status: 'REVOKED' },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'HOSTEL_VACATED', entity: 'HostelAllocation', entityId: id },
      });
      return updated;
    });
  }

  // Transport
  listTransport(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.transportRoute.findMany({ where: { institutionId }, orderBy: { routeCode: 'asc' } }),
    );
  }

  createTransportRoute(
    institutionId: string,
    data: { routeCode: string; origin: string; vehicleNo: string; capacity?: number; feePaise?: number },
  ) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.transportRoute.create({ data: { institutionId, ...data } }),
    );
  }

  async allocateTransport(institutionId: string, actorId: string, routeId: string, studentIdInput: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const route = await tx.transportRoute.findFirst({ where: { id: routeId, institutionId } });
      if (!route) throw new NotFoundException('Transport route not found');
      const stu = await tx.student.findFirst({ where: { institutionId, OR: [{ id: studentIdInput }, { registerNumber: studentIdInput }] } });
      if (!stu) throw new NotFoundException('Student not found');
      const activeCount = await tx.serviceStudentAccess.count({
        where: { institutionId, serviceRole: DbRole.TRANSPORT_MANAGER, status: 'ACTIVE', sourceKey: { startsWith: `SSA-TRN-${route.routeCode}:` } },
      });
      if (activeCount >= route.capacity) {
        throw new ConflictException(`Route ${route.routeCode} is at full capacity (${route.capacity} seats)`);
      }
      const access = await tx.serviceStudentAccess.upsert({
        where: {
          institutionId_operatorId_serviceRole_studentId: {
            institutionId,
            operatorId: actorId,
            serviceRole: DbRole.TRANSPORT_MANAGER,
            studentId: stu.id,
          },
        },
        update: { status: 'ACTIVE', sourceKey: `SSA-TRN-${route.routeCode}:${stu.id.slice(0, 8)}`, expiresAt: new Date(Date.now() + 365 * 86400000) },
        create: {
          institutionId,
          sourceKey: `SSA-TRN-${route.routeCode}:${stu.id.slice(0, 8)}`,
          status: 'ACTIVE',
          serviceRole: DbRole.TRANSPORT_MANAGER,
          expiresAt: new Date(Date.now() + 365 * 86400000),
          operatorId: actorId,
          studentId: stu.id,
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'TRANSPORT_ALLOCATED', entity: 'ServiceStudentAccess', entityId: access.id, metadata: { routeCode: route.routeCode, studentId: stu.id } },
      });
      return access;
    });
  }

  // Library
  listLibraryBooks(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.libraryBook.findMany({ where: { institutionId }, include: { issues: { where: { returnedAt: null } } }, orderBy: { title: 'asc' } }),
    );
  }

  createLibraryBook(institutionId: string, actorId: string, data: { isbn: string; title: string; author: string; totalCopies?: number }) {
    const total = Math.max(1, Number(data.totalCopies) || 5);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const book = await tx.libraryBook.create({
        data: { institutionId, isbn: data.isbn.trim(), title: data.title.trim(), author: data.author.trim(), totalCopies: total, availCopies: total },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'LIBRARY_BOOK_CREATED', entity: 'LibraryBook', entityId: book.id },
      });
      return book;
    });
  }

  async issueBook(institutionId: string, bookId: string, studentId: string, days = 14) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stock = await tx.libraryBook.updateMany({
        where: { institutionId, id: bookId, availCopies: { gt: 0 } },
        data: { availCopies: { decrement: 1 } },
      });
      if (stock.count !== 1) throw new BadRequestException('Book not available for issue');
      return tx.libraryIssue.create({
        data: { institutionId, bookId, studentId, dueAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000) },
      });
    });
  }

  async renewBook(institutionId: string, actorId: string, issueId: string, extraDays = 7) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const issue = await tx.libraryIssue.findFirst({ where: { id: issueId, institutionId } });
      if (!issue || issue.returnedAt) throw new NotFoundException('Active issue record not found');
      const updated = await tx.libraryIssue.update({
        where: { id: issueId },
        data: { dueAt: new Date(issue.dueAt.getTime() + Math.max(1, extraDays) * 86400000) },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'LIBRARY_ISSUE_RENEWED', entity: 'LibraryIssue', entityId: issueId, metadata: { extraDays } },
      });
      return updated;
    });
  }

  async returnBook(institutionId: string, issueId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const issue = await tx.libraryIssue.findUnique({ where: { id: issueId } });
      if (!issue || issue.returnedAt) throw new NotFoundException('Active issue record not found');
      const lateDays = Math.max(0, Math.floor((Date.now() - issue.dueAt.getTime()) / (24 * 60 * 60 * 1000)));
      const finePaise = lateDays * 200; // ₹2/day placeholder when POL-LIB-TRN awaiting confirmation
      const returned = await tx.libraryIssue.updateMany({
        where: { institutionId, id: issueId, returnedAt: null },
        data: { returnedAt: new Date(), finePaise },
      });
      if (returned.count !== 1) throw new NotFoundException('Active issue record not found');
      await tx.libraryBook.update({ where: { id: issue.bookId, institutionId }, data: { availCopies: { increment: 1 } } });
      return tx.libraryIssue.findUniqueOrThrow({ where: { id: issueId, institutionId } });
    });
  }

  // Placement
  listPlacementDrives(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.placementDrive.findMany({ where: { institutionId }, include: { registrations: true }, orderBy: { driveDate: 'asc' } }),
    );
  }

  createPlacementDrive(
    institutionId: string,
    data: { companyName: string; roleTitle: string; minCgpa: number; maxArrears: number; driveDate: string },
  ) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.placementDrive.create({ data: { institutionId, ...data, driveDate: new Date(data.driveDate) } }),
    );
  }

  async registerPlacement(institutionId: string, driveId: string, studentId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const drive = await tx.placementDrive.findFirst({ where: { id: driveId, institutionId } });
      if (!drive) throw new NotFoundException('Placement drive not found');
      const latestResult = await tx.semesterResult.findFirst({
        where: { institutionId, studentId, published: true },
        orderBy: [{ semesterNo: 'desc' }, { version: 'desc' }],
      });
      if (latestResult && (latestResult.cgpa < drive.minCgpa || latestResult.arrearsCount > drive.maxArrears)) {
        throw new ForbiddenException(`Eligibility not met (Required CGPA >= ${drive.minCgpa}, Max Arrears <= ${drive.maxArrears})`);
      }
      return tx.placementRegistration.upsert({
        where: { institutionId_driveId_studentId: { institutionId, driveId, studentId } },
        update: {},
        create: { institutionId, driveId, studentId },
      });
    });
  }

  async updatePlacementStatus(
    institutionId: string,
    actorId: string,
    regId: string,
    status: 'REGISTERED' | 'SHORTLISTED' | 'SELECTED' | 'OFFERED' | 'REJECTED',
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.placementRegistration.findFirst({ where: { id: regId, institutionId } });
      if (!existing) throw new NotFoundException('Placement registration not found');
      const updated = await tx.placementRegistration.update({ where: { id: regId }, data: { status } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: `PLACEMENT_STATUS_${status}`, entity: 'PlacementRegistration', entityId: regId },
      });
      return updated;
    });
  }

  // S01 Service-Specific Student Access
  listServiceAccess(institutionId: string, actor: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.serviceStudentAccess.findMany({
        where: {
          institutionId,
          ...([Role.LIBRARIAN, Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.MESS_MANAGER, Role.PLACEMENT_OFFICER].includes(actor.role)
            ? { operatorId: actor.sub, serviceRole: actor.role as unknown as DbRole }
            : {}),
        },
        include: { student: { select: { id: true, registerNumber: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  grantServiceAccess(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    data: { studentId: string; serviceRole?: Role; expiresAt?: string },
  ) {
    const svcRole = (data.serviceRole ?? actorRole) as unknown as DbRole;
    const expiry = data.expiresAt ? new Date(data.expiresAt) : new Date(Date.now() + 180 * 86400000);
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stu = await tx.student.findFirst({ where: { institutionId, OR: [{ id: data.studentId }, { registerNumber: data.studentId }] } });
      if (!stu) throw new NotFoundException('Student not found');
      const access = await tx.serviceStudentAccess.upsert({
        where: {
          institutionId_operatorId_serviceRole_studentId: {
            institutionId,
            operatorId: actorId,
            serviceRole: svcRole,
            studentId: stu.id,
          },
        },
        update: { status: 'ACTIVE', expiresAt: expiry },
        create: {
          institutionId,
          sourceKey: `SSA-${randomUUID().slice(0, 10)}`,
          status: 'ACTIVE',
          serviceRole: svcRole,
          expiresAt: expiry,
          operatorId: actorId,
          studentId: stu.id,
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'SERVICE_STUDENT_ACCESS_GRANTED', entity: 'ServiceStudentAccess', entityId: access.id },
      });
      return access;
    });
  }

  revokeServiceAccess(institutionId: string, actorId: string, id: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.serviceStudentAccess.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('Service access record not found');
      const updated = await tx.serviceStudentAccess.update({ where: { id }, data: { status: 'REVOKED' } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'SERVICE_STUDENT_ACCESS_REVOKED', entity: 'ServiceStudentAccess', entityId: id },
      });
      return updated;
    });
  }

  // Certificates
  listCertificates(institutionId: string, actor?: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor?.role === Role.STUDENT) {
        const stu = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!stu) return [];
        return tx.certificateRequest.findMany({ where: { institutionId, studentId: stu.id }, orderBy: { createdAt: 'desc' } });
      }
      return tx.certificateRequest.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } });
    });
  }

  async requestCertificate(
    institutionId: string,
    actor: { sub: string; role: Role },
    studentIdInput: string | undefined,
    certType: string,
    purpose: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      let targetStudentId = studentIdInput?.trim() || '';
      if (actor.role === Role.STUDENT) {
        const own = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!own) throw new ForbiddenException('Student profile not linked to your account');
        if (targetStudentId && targetStudentId !== own.id && targetStudentId !== own.registerNumber) {
          throw new ForbiddenException('Students can only request certificates for themselves');
        }
        targetStudentId = own.id;
      }
      if (!targetStudentId) throw new BadRequestException('Target student ID is required');
      return tx.certificateRequest.create({
        data: { institutionId, studentId: targetStudentId, certType, purpose },
      });
    });
  }

  approveCertificate(institutionId: string, actorId: string, id: string, status: 'APPROVED' | 'ISSUED' | 'REJECTED') {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.certificateRequest.update({ where: { id }, data: { status, approvedBy: actorId } }),
    );
  }

  // Semester Results & Official Box-Cox / Fixed Cohort Publication (COE / Principal only)
  async publishCohortResults(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    semesterNo: number,
    subjectId: string,
    cohortScores: Array<{ studentId: string; camScore: number; eseScore: number; total: number }>,
  ) {
    if (![Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(actorRole)) {
      throw new ForbiddenException('Only Controller of Examinations or Principal can publish semester results');
    }

    const graded = boxCoxGradeCohort(
      cohortScores.map((c) => ({ studentId: c.studentId, total: c.total, esePct: c.eseScore })),
    );
    const mode = graded[0]?.mode ?? 'FIXED';

    return this.prisma.withTenant(institutionId, async (tx) => {
      const results = [];
      for (let i = 0; i < cohortScores.length; i++) {
        const item = cohortScores[i];
        const g = graded[i];
        const sgpa = g.points;
        const arrearsCount = g.passed ? 0 : 1;

        const latest = await tx.semesterResult.findFirst({
          where: { institutionId, studentId: item.studentId, semesterNo },
          orderBy: { version: 'desc' },
        });
        const nextVer = latest ? latest.version + 1 : 1;

        const sr = await tx.semesterResult.create({
          data: {
            institutionId,
            studentId: item.studentId,
            semesterNo,
            sgpa,
            cgpa: sgpa,
            arrearsCount,
            gradingMode: mode,
            published: true,
            publishedAt: new Date(),
            version: nextVer,
          },
        });
        await tx.resultSubject.create({
          data: {
            institutionId,
            resultId: sr.id,
            subjectId,
            camScore: item.camScore,
            eseScore: item.eseScore,
            totalScore: item.total,
            letterGrade: g.grade,
            gradePoints: g.points,
            passed: g.passed,
          },
        });
        results.push(sr);
      }

      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'SEMESTER_RESULTS_PUBLISHED', entity: 'SemesterResult', metadata: { semesterNo, subjectId, gradingMode: mode, count: results.length } },
      });
      return { gradingMode: mode, publishedCount: results.length };
    });
  }

  getPublishedSemesterResults(institutionId: string, studentUserIdOrId: string, actor?: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const student = await tx.student.findFirst({
        where: { institutionId, OR: [{ id: studentUserIdOrId }, { userId: studentUserIdOrId }] },
      });
      if (!student) return [];
      if (actor?.role === Role.STUDENT && student.userId !== actor.sub) {
        throw new ForbiddenException('Students can only view their own semester results');
      }
      if (actor?.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        if (!parent || !parent.children.some((c) => c.studentId === student.id)) {
          throw new ForbiddenException('Parents can only view verified linked children');
        }
      }
      return tx.semesterResult.findMany({
        where: { institutionId, studentId: student.id, published: true },
        include: { subjects: true },
        orderBy: [{ semesterNo: 'asc' }, { version: 'desc' }],
      });
    });
  }
}
