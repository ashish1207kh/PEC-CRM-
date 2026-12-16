import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface UpdateInstitutionProfileDto {
  name?: string;
  tneaCode?: string;
  subtitle?: string;
  accreditation?: string;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
}

@Injectable()
export class SetupService {
  constructor(private prisma: PrismaService) {}

  async getPublicProfile(code = 'PEC01') {
    const inst = await this.prisma.institution.findUnique({
      where: { code: code.trim().toUpperCase() },
      select: {
        id: true,
        code: true,
        name: true,
        tneaCode: true,
        subtitle: true,
        accreditation: true,
        address: true,
        phone: true,
        email: true,
        website: true,
      },
    });
    if (!inst) {
      throw new NotFoundException(`Institution "${code}" not found.`);
    }
    return this.prisma.withTenant(inst.id, async (tx) => {
      const [departments, programmes, courses] = await Promise.all([
        tx.department.findMany({
          where: { institutionId: inst.id },
          select: { code: true, name: true },
          orderBy: { code: 'asc' },
        }),
        tx.programme.findMany({
          where: { institutionId: inst.id },
          select: { code: true, name: true, degreeLevel: true },
          orderBy: { code: 'asc' },
        }),
        tx.course.findMany({
          where: { institutionId: inst.id },
          select: { code: true, name: true, durationYears: true },
          orderBy: { code: 'asc' },
        }),
      ]);
      const { id: _internalId, ...publicInstitution } = inst;
      return { institution: publicInstitution, departments, programmes, courses };
    });
  }

  getOverview(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [institution, campuses, departments, programmes, courses, regulations, academicYears, batches, sections, subjects, allocations] =
        await Promise.all([
          tx.institution.findUnique({ where: { id: institutionId } }),
          tx.campus.findMany({ where: { institutionId } }),
          tx.department.findMany({ where: { institutionId } }),
          tx.programme.findMany({ where: { institutionId } }),
          tx.course.findMany({ where: { institutionId } }),
          tx.regulation.findMany({ where: { institutionId } }),
          tx.academicYear.findMany({ where: { institutionId }, include: { semesters: true } }),
          tx.batch.findMany({ where: { institutionId } }),
          tx.section.findMany({ where: { institutionId }, include: { batch: { include: { course: true } } } }),
          tx.subject.findMany({ where: { institutionId } }),
          tx.facultyAllocation.findMany({ where: { institutionId }, include: { subject: true } }),
        ]);
      return { institution, campuses, departments, programmes, courses, regulations, academicYears, batches, sections, subjects, allocations };
    });
  }

  updateInstitutionProfile(institutionId: string, actorId: string, dto: UpdateInstitutionProfileDto) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const updated = await tx.institution.update({
        where: { id: institutionId },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.tneaCode !== undefined ? { tneaCode: dto.tneaCode.trim() } : {}),
          ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() } : {}),
          ...(dto.accreditation !== undefined ? { accreditation: dto.accreditation.trim() } : {}),
          ...(dto.address !== undefined ? { address: dto.address.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.email !== undefined ? { email: dto.email.trim() } : {}),
          ...(dto.website !== undefined ? { website: dto.website.trim() } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'INSTITUTION_PROFILE_UPDATED',
          entity: 'Institution',
          entityId: institutionId,
          metadata: { updatedFields: Object.keys(dto) },
        },
      });
      return updated;
    });
  }

  createDepartment(institutionId: string, data: { campusId: string; name: string; code: string }) {
    return this.prisma.withTenant(institutionId, (tx) => tx.department.create({ data: { institutionId, ...data } }));
  }

  createProgramme(institutionId: string, data: { departmentId: string; name: string; code: string; degreeLevel?: string }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.programme.create({ data: { institutionId, departmentId: data.departmentId, name: data.name, code: data.code, degreeLevel: data.degreeLevel ?? 'UG' } }),
    );
  }

  createSubject(
    institutionId: string,
    data: { departmentId: string; code: string; name: string; credits: number; courseType?: string; semesterNo?: number },
  ) {
    return this.prisma.withTenant(institutionId, (tx) => tx.subject.create({ data: { institutionId, ...data } }));
  }

  assignFaculty(institutionId: string, data: { facultyUserId: string; subjectId: string; sectionId: string }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.facultyAllocation.upsert({
        where: { institutionId_facultyUserId_subjectId_sectionId: { institutionId, ...data } },
        update: {},
        create: { institutionId, ...data },
      }),
    );
  }

  createAcademicYear(institutionId: string, data: { name: string; startDate: string; endDate: string; isCurrent?: boolean }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (data.isCurrent) {
        await tx.academicYear.updateMany({ where: { institutionId }, data: { isCurrent: false } });
      }
      return tx.academicYear.create({
        data: {
          institutionId,
          name: data.name.trim(),
          startDate: new Date(data.startDate),
          endDate: new Date(data.endDate),
          isCurrent: Boolean(data.isCurrent),
        },
      });
    });
  }

  createSemester(institutionId: string, data: { academicYearId: string; number: number }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.semester.create({
        data: { institutionId, academicYearId: data.academicYearId, number: Number(data.number) },
      }),
    );
  }

  createBatch(institutionId: string, data: { courseId: string; regulationId: string; startYear: number; endYear: number }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.batch.create({
        data: {
          institutionId,
          courseId: data.courseId,
          regulationId: data.regulationId,
          startYear: Number(data.startYear),
          endYear: Number(data.endYear),
        },
      }),
    );
  }

  createSection(institutionId: string, data: { batchId: string; name: string; classAdvisorId?: string }) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.section.create({
        data: {
          institutionId,
          batchId: data.batchId,
          name: data.name.trim(),
          ...(data.classAdvisorId ? { classAdvisorId: data.classAdvisorId } : {}),
        },
      }),
    );
  }
}
