import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ScopeResolverService } from '../rbac/scope.service';

export interface StudentCsvRow {
  registerNumber: string;
  fullName: string;
  email: string;
  sectionId: string;
}

export interface UpdateStudentDto {
  fullName?: string;
  email?: string;
  phone?: string;
  sectionId?: string;
  status?: string;
}

@Injectable()
export class CollegeService {
  constructor(
    private prisma: PrismaService,
    private scopeResolver: ScopeResolverService,
  ) {}

  async listStudents(institutionId: string, sectionId?: string, actor?: { sub: string; role: string }) {
    const scopeFilter: Prisma.StudentWhereInput = {};
    if (actor) {
      const resolved = await this.scopeResolver.resolve(institutionId, actor.sub, actor.role);
      if (resolved.ownStudentId !== null) {
        scopeFilter.id = resolved.ownStudentId;
      } else if (actor.role === Role.PARENT) {
        scopeFilter.id = { in: resolved.linkedChildIds };
      } else if (!resolved.hasInstitutionWide && !resolved.hasPlatformWide) {
        const orClauses: Prisma.StudentWhereInput[] = [];
        if (resolved.sectionIds.length > 0) orClauses.push({ sectionId: { in: resolved.sectionIds } });
        if (resolved.batchIds.length > 0) orClauses.push({ section: { batchId: { in: resolved.batchIds } } });
        if (resolved.departmentIds.length > 0) orClauses.push({ section: { batch: { course: { departmentId: { in: resolved.departmentIds } } } } });
        if (resolved.programmeIds.length > 0) orClauses.push({ section: { batch: { course: { programmeId: { in: resolved.programmeIds } } } } });
        if (orClauses.length > 0) {
          scopeFilter.OR = orClauses;
        } else if (([Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.PLATFORM_OWNER] as string[]).includes(actor.role)) {
          scopeFilter.id = { in: [] };
        }
      }
    }
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.student.findMany({
        where: { institutionId, ...(sectionId ? { sectionId } : {}), ...scopeFilter },
        include: { section: true },
        orderBy: { registerNumber: 'asc' },
      }),
    );
  }

  listFaculty(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.user.findMany({
        where: { institutionId, role: { in: [Role.FACULTY, Role.HOD, Role.CLASS_ADVISOR, Role.PROGRAMME_COORDINATOR] } },
        select: { id: true, fullName: true, email: true, role: true },
      }),
    );
  }

  async createStudent(institutionId: string, data: StudentCsvRow) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.student.findUnique({
        where: { institutionId_registerNumber: { institutionId, registerNumber: data.registerNumber } },
      });
      if (existing) {
        throw new ConflictException(`Duplicate register number: ${data.registerNumber}`);
      }
      return tx.student.create({ data: { institutionId, ...data } });
    });
  }

  async updateStudent(institutionId: string, actorId: string, id: string, dto: UpdateStudentDto) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.student.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('Student not found');
      const updated = await tx.student.update({
        where: { id },
        data: {
          ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.sectionId !== undefined ? { sectionId: dto.sectionId } : {}),
          ...(dto.status !== undefined ? { status: dto.status } : {}),
        },
        include: { section: true },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'STUDENT_UPDATED',
          entity: 'Student',
          entityId: id,
          metadata: { updatedFields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  async importStudentsCsv(institutionId: string, rows: StudentCsvRow[]) {
    const errors: Array<{ row: number; registerNumber: string; error: string }> = [];
    let imported = 0;

    for (let i = 0; i < rows.length; i++) {
      try {
        await this.createStudent(institutionId, rows[i]);
        imported++;
      } catch (err) {
        errors.push({
          row: i + 1,
          registerNumber: rows[i]?.registerNumber ?? '',
          error: err instanceof Error ? err.message : 'Unknown error',
        });
      }
    }
    return { imported, failed: errors.length, errors };
  }

  async linkParentToStudent(
    institutionId: string,
    actorId: string,
    parentId: string,
    studentId: string,
    relationship: string,
    verified = false,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const link = await tx.studentParent.upsert({
        where: { institutionId_parentId_studentId: { institutionId, parentId, studentId } },
        update: { relationship, verified, verifiedBy: verified ? actorId : null },
        create: { institutionId, parentId, studentId, relationship, verified, verifiedBy: verified ? actorId : null },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'PARENT_STUDENT_LINKED', entity: 'StudentParent', entityId: link.id, metadata: { parentId, studentId, verified } },
      });
      return link;
    });
  }

  async verifyParentLink(institutionId: string, actorId: string, linkId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.studentParent.findUnique({ where: { id: linkId } });
      if (!existing) throw new NotFoundException('Parent-student link not found');
      const updated = await tx.studentParent.update({
        where: { id: linkId },
        data: { verified: true, verifiedBy: actorId },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'PARENT_LINK_VERIFIED', entity: 'StudentParent', entityId: linkId },
      });
      return updated;
    });
  }

  async getLinkedChildren(institutionId: string, parentUserId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const parent = await tx.parent.findUnique({
        where: { institutionId_userId: { institutionId, userId: parentUserId } },
        include: { children: { where: { verified: true }, include: { student: { include: { section: true } } } } },
      });
      return parent ? parent.children.map((c) => c.student) : [];
    });
  }

  listParentsWithLinks(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.parent.findMany({
        where: { institutionId },
        include: { children: { include: { student: { select: { id: true, registerNumber: true, fullName: true } } } } },
        orderBy: { fullName: 'asc' },
      }),
    );
  }

  async promoteSection(
    institutionId: string,
    actorId: string,
    fromSectionId: string,
    toSectionId: string,
    holdStudentIds: string[] = [],
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const students = await tx.student.findMany({
        where: { institutionId, sectionId: fromSectionId, status: 'ACTIVE' },
      });
      const holdSet = new Set(holdStudentIds);
      let promoted = 0;
      let held = 0;
      for (const s of students) {
        if (holdSet.has(s.id)) {
          await tx.student.update({ where: { id: s.id }, data: { status: 'DETAINED_OR_HOLD' } });
          held++;
        } else {
          await tx.student.update({ where: { id: s.id }, data: { sectionId: toSectionId } });
          promoted++;
        }
      }
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'STUDENTS_PROMOTED',
          entity: 'Section',
          entityId: toSectionId,
          metadata: { fromSectionId, toSectionId, promoted, held },
        },
      });
      return { promoted, held };
    });
  }
}
