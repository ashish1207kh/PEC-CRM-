import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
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
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.hostelAllocation.create({ data: { institutionId, ...data, wardenUserId: actorId } }),
    );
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

  // Library
  listLibraryBooks(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.libraryBook.findMany({ where: { institutionId }, include: { issues: { where: { returnedAt: null } } }, orderBy: { title: 'asc' } }),
    );
  }

  async issueBook(institutionId: string, bookId: string, studentId: string, days = 14) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const book = await tx.libraryBook.findUnique({ where: { id: bookId } });
      if (!book || book.availCopies <= 0) throw new BadRequestException('Book not available for issue');
      await tx.libraryBook.update({ where: { id: bookId }, data: { availCopies: book.availCopies - 1 } });
      return tx.libraryIssue.create({
        data: { institutionId, bookId, studentId, dueAt: new Date(Date.now() + days * 24 * 60 * 60 * 1000) },
      });
    });
  }

  async returnBook(institutionId: string, issueId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const issue = await tx.libraryIssue.findUnique({ where: { id: issueId } });
      if (!issue || issue.returnedAt) throw new NotFoundException('Active issue record not found');
      const lateDays = Math.max(0, Math.floor((Date.now() - issue.dueAt.getTime()) / (24 * 60 * 60 * 1000)));
      const finePaise = lateDays * 200; // ₹2/day placeholder when POL-LIB-TRN awaiting confirmation
      await tx.libraryBook.update({ where: { id: issue.bookId }, data: { availCopies: { increment: 1 } } });
      return tx.libraryIssue.update({ where: { id: issueId }, data: { returnedAt: new Date(), finePaise } });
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

  registerPlacement(institutionId: string, driveId: string, studentId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.placementRegistration.upsert({
        where: { institutionId_driveId_studentId: { institutionId, driveId, studentId } },
        update: {},
        create: { institutionId, driveId, studentId },
      }),
    );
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
