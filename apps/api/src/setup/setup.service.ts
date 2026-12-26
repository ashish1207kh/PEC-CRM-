import { randomUUID } from 'node:crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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

  listWebsiteItems(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.websiteItem.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
    );
  }

  createWebsiteItem(
    institutionId: string,
    actorId: string,
    data: { title: string; kind: 'PAGE' | 'DOWNLOAD' | 'REGULATION'; publish?: boolean },
  ) {
    if (!data.title?.trim()) throw new BadRequestException('Website item title is required');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.websiteItem.create({
        data: {
          institutionId,
          sourceKey: `WEB-${randomUUID().slice(0, 12)}`,
          status: data.publish === false ? 'DRAFT' : 'PUBLISHED',
          title: data.title.trim(),
          kind: (data.kind || 'PAGE').toUpperCase(),
          ownerId: actorId,
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'WEBSITE_ITEM_CREATED', entity: 'WebsiteItem', entityId: created.id },
      });
      return created;
    });
  }

  publishWebsiteItem(institutionId: string, actorId: string, id: string, status: 'PUBLISHED' | 'ARCHIVED') {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const item = await tx.websiteItem.findFirst({ where: { id, institutionId } });
      if (!item) throw new NotFoundException('Website item not found');
      const updated = await tx.websiteItem.update({ where: { id }, data: { status } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: `WEBSITE_ITEM_${status}`, entity: 'WebsiteItem', entityId: id },
      });
      return updated;
    });
  }

  listAnnouncements(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.campusAnnouncement.findMany({
        where: { institutionId },
        include: { department: { select: { code: true, name: true } } },
        orderBy: { startsAt: 'desc' },
      }),
    );
  }

  createAnnouncement(
    institutionId: string,
    actorId: string,
    data: { title: string; kind: 'EVENT' | 'ANNOUNCEMENT' | 'CIRCULAR'; startsAt?: string; endsAt?: string; departmentId?: string; publish?: boolean },
  ) {
    if (!data.title?.trim()) throw new BadRequestException('Announcement title is required');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const created = await tx.campusAnnouncement.create({
        data: {
          institutionId,
          sourceKey: `ANN-${randomUUID().slice(0, 12)}`,
          status: data.publish === false ? 'DRAFT' : 'PUBLISHED',
          title: data.title.trim(),
          kind: (data.kind || 'ANNOUNCEMENT').toUpperCase(),
          startsAt: data.startsAt ? new Date(data.startsAt) : new Date(),
          endsAt: data.endsAt ? new Date(data.endsAt) : null,
          ownerId: actorId,
          departmentId: data.departmentId || null,
        },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'CAMPUS_ANNOUNCEMENT_CREATED', entity: 'CampusAnnouncement', entityId: created.id },
      });
      return created;
    });
  }

  publishAnnouncement(institutionId: string, actorId: string, id: string, status: 'PUBLISHED' | 'ARCHIVED') {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const ann = await tx.campusAnnouncement.findFirst({ where: { id, institutionId } });
      if (!ann) throw new NotFoundException('Announcement not found');
      const updated = await tx.campusAnnouncement.update({ where: { id }, data: { status } });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: `CAMPUS_ANNOUNCEMENT_${status}`, entity: 'CampusAnnouncement', entityId: id },
      });
      return updated;
    });
  }

  listHolidays(institutionId: string) {
    return this.prisma.withTenant(institutionId, (tx) =>
      tx.academicHoliday.findMany({ where: { institutionId }, orderBy: { date: 'asc' } }),
    );
  }

  createHoliday(institutionId: string, actorId: string, data: { date: string; title: string }) {
    if (!data.date || !data.title?.trim()) throw new BadRequestException('Holiday date and title are required');
    return this.prisma.withTenant(institutionId, async (tx) => {
      const dt = new Date(data.date);
      const created = await tx.academicHoliday.upsert({
        where: { institutionId_date: { institutionId, date: dt } },
        update: { title: data.title.trim() },
        create: { institutionId, date: dt, title: data.title.trim() },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ACADEMIC_HOLIDAY_SAVED', entity: 'AcademicHoliday', entityId: created.id },
      });
      return created;
    });
  }

  async getPublicContent(code = 'PEC01') {
    const inst = await this.prisma.institution.findUnique({ where: { code: code.trim().toUpperCase() }, select: { id: true } });
    if (!inst) return { websiteItems: [], announcements: [], holidays: [] };
    const now = new Date();
    return this.prisma.withTenant(inst.id, async (tx) => {
      const [websiteItems, announcements, holidays] = await Promise.all([
        tx.websiteItem.findMany({
          where: { institutionId: inst.id, status: 'PUBLISHED' },
          select: { id: true, title: true, kind: true, createdAt: true },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        tx.campusAnnouncement.findMany({
          where: {
            institutionId: inst.id,
            status: 'PUBLISHED',
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
          },
          select: { id: true, title: true, kind: true, startsAt: true, endsAt: true },
          orderBy: { startsAt: 'desc' },
          take: 30,
        }),
        tx.academicHoliday.findMany({
          where: { institutionId: inst.id },
          select: { id: true, date: true, title: true },
          orderBy: { date: 'asc' },
          take: 30,
        }),
      ]);
      return { websiteItems, announcements, holidays };
    });
  }
}
