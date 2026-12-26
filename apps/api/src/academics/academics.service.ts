import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Role } from '@campusone/shared-types';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../rbac/audit.service';

@Injectable()
export class AcademicsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async listLearningItems(institutionId: string, actor: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor.role === Role.STUDENT) {
        const stu = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!stu) return [];
        return tx.learningItem.findMany({
          where: { institutionId, sectionId: stu.sectionId, status: 'PUBLISHED' },
          include: {
            subject: { select: { code: true, name: true } },
            section: { select: { name: true } },
            learningSubmissionRows: { where: { studentId: stu.id } },
          },
          orderBy: { createdAt: 'desc' },
        });
      }
      if (actor.role === Role.FACULTY) {
        const allocs = await tx.facultyAllocation.findMany({
          where: { institutionId, facultyUserId: actor.sub },
          select: { sectionId: true, subjectId: true },
        });
        if (allocs.length === 0) return [];
        return tx.learningItem.findMany({
          where: { institutionId, OR: allocs },
          include: {
            subject: { select: { code: true, name: true } },
            section: { select: { name: true } },
            _count: { select: { learningSubmissionRows: true } },
          },
          orderBy: { createdAt: 'desc' },
        });
      }
      return tx.learningItem.findMany({
        where: { institutionId },
        include: {
          subject: { select: { code: true, name: true } },
          section: { select: { name: true } },
          _count: { select: { learningSubmissionRows: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async createLearningItem(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    dto: { title: string; kind: 'RESOURCE' | 'ASSIGNMENT'; sectionId: string; subjectId: string; dueAt?: string; publish?: boolean },
  ) {
    if (!dto.title?.trim() || !dto.sectionId || !dto.subjectId) {
      throw new BadRequestException('Title, sectionId, and subjectId are required.');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actorRole === Role.FACULTY) {
        const alloc = await tx.facultyAllocation.findFirst({
          where: { institutionId, facultyUserId: actorId, sectionId: dto.sectionId, subjectId: dto.subjectId },
        });
        if (!alloc) {
          throw new ForbiddenException('You can only post learning items for sections and subjects assigned to you.');
        }
      }
      const status = dto.publish === false ? 'DRAFT' : 'PUBLISHED';
      const created = await tx.learningItem.create({
        data: {
          institutionId,
          sourceKey: `LI-${randomUUID().slice(0, 12)}`,
          status,
          title: dto.title.trim(),
          kind: dto.kind || 'ASSIGNMENT',
          dueAt: dto.dueAt ? new Date(dto.dueAt) : null,
          authorId: actorId,
          sectionId: dto.sectionId,
          subjectId: dto.subjectId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'learning',
        action: 'LEARNING_ITEM_CREATED',
        entity: 'LearningItem',
        entityId: created.id,
        metadata: { kind: created.kind, status: created.status, sectionId: dto.sectionId, subjectId: dto.subjectId },
      });
      return created;
    });
  }

  async publishLearningItem(institutionId: string, actorId: string, actorRole: Role, id: string, status: 'PUBLISHED' | 'ARCHIVED') {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.learningItem.findFirst({ where: { id, institutionId } });
      if (!existing) throw new NotFoundException('Learning item not found');
      if (actorRole === Role.FACULTY && existing.authorId !== actorId) {
        throw new ForbiddenException('Only the authoring faculty or HOD/Admin can update this learning item.');
      }
      const updated = await tx.learningItem.update({ where: { id }, data: { status } });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'learning',
        action: `LEARNING_ITEM_${status}`,
        entity: 'LearningItem',
        entityId: id,
      });
      return updated;
    });
  }

  async listSubmissions(institutionId: string, actor: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor.role === Role.STUDENT) {
        const stu = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!stu) return [];
        return tx.learningSubmission.findMany({
          where: { institutionId, studentId: stu.id },
          include: { item: { select: { title: true, kind: true, dueAt: true } } },
          orderBy: { createdAt: 'desc' },
        });
      }
      if (actor.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        const childIds = parent?.children.map((c) => c.studentId) ?? [];
        if (!childIds.length) return [];
        return tx.learningSubmission.findMany({
          where: { institutionId, studentId: { in: childIds } },
          include: { item: { select: { title: true, kind: true, dueAt: true } }, student: { select: { fullName: true, registerNumber: true } } },
          orderBy: { createdAt: 'desc' },
        });
      }
      return tx.learningSubmission.findMany({
        where: { institutionId },
        include: {
          item: { select: { title: true, kind: true, dueAt: true, subjectId: true, sectionId: true } },
          student: { select: { fullName: true, registerNumber: true } },
        },
        orderBy: { createdAt: 'desc' },
      });
    });
  }

  async submitAssignment(institutionId: string, actorId: string, actorRole: Role, itemId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stu = await tx.student.findFirst({ where: { institutionId, userId: actorId } });
      if (!stu) throw new ForbiddenException('Active student profile is required to submit assignments.');
      const item = await tx.learningItem.findFirst({ where: { id: itemId, institutionId } });
      if (!item || item.status !== 'PUBLISHED') {
        throw new NotFoundException('Published assignment not found.');
      }
      if (item.sectionId !== stu.sectionId) {
        throw new ForbiddenException('This assignment belongs to a different class section.');
      }
      const existing = await tx.learningSubmission.findUnique({
        where: { institutionId_studentId_itemId: { institutionId, studentId: stu.id, itemId } },
      });
      if (existing) {
        throw new ConflictException('Assignment already submitted.');
      }
      const sub = await tx.learningSubmission.create({
        data: {
          institutionId,
          sourceKey: `SUB-${randomUUID().slice(0, 12)}`,
          status: 'SUBMITTED',
          submittedAt: new Date(),
          studentId: stu.id,
          itemId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'submissions',
        action: 'ASSIGNMENT_SUBMITTED',
        entity: 'LearningSubmission',
        entityId: sub.id,
        metadata: { itemId, studentId: stu.id },
      });
      return sub;
    });
  }

  async reviewSubmission(institutionId: string, actorId: string, actorRole: Role, submissionId: string, status: 'REVIEWED' | 'RETURNED') {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const sub = await tx.learningSubmission.findFirst({
        where: { id: submissionId, institutionId },
        include: { item: true },
      });
      if (!sub) throw new NotFoundException('Submission not found.');
      if (actorRole === Role.FACULTY) {
        const alloc = await tx.facultyAllocation.findFirst({
          where: { institutionId, facultyUserId: actorId, sectionId: sub.item.sectionId, subjectId: sub.item.subjectId },
        });
        if (!alloc) throw new ForbiddenException('Submission belongs to an unassigned section or subject.');
      }
      const updated = await tx.learningSubmission.update({
        where: { id: submissionId },
        data: { status },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'submissions',
        action: `SUBMISSION_${status}`,
        entity: 'LearningSubmission',
        entityId: submissionId,
      });
      return updated;
    });
  }

  async listMentoring(institutionId: string, actor: { sub: string; role: Role }) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      if (actor.role === Role.STUDENT) {
        const stu = await tx.student.findFirst({ where: { institutionId, userId: actor.sub } });
        if (!stu) return [];
        return tx.mentoringRecord.findMany({
          where: { institutionId, studentId: stu.id },
          include: { student: { select: { fullName: true, registerNumber: true } }, advisor: { select: { fullName: true } } },
          orderBy: { meetingAt: 'desc' },
        });
      }
      if (actor.role === Role.PARENT) {
        const parent = await tx.parent.findUnique({
          where: { institutionId_userId: { institutionId, userId: actor.sub } },
          include: { children: { where: { verified: true } } },
        });
        const childIds = parent?.children.map((c) => c.studentId) ?? [];
        if (!childIds.length) return [];
        return tx.mentoringRecord.findMany({
          where: { institutionId, studentId: { in: childIds } },
          include: { student: { select: { fullName: true, registerNumber: true } }, advisor: { select: { fullName: true } } },
          orderBy: { meetingAt: 'desc' },
        });
      }
      return tx.mentoringRecord.findMany({
        where: { institutionId, ...(actor.role === Role.FACULTY ? { advisorId: actor.sub } : {}) },
        include: {
          student: { select: { fullName: true, registerNumber: true } },
          section: { select: { name: true } },
          advisor: { select: { fullName: true } },
        },
        orderBy: { meetingAt: 'desc' },
      });
    });
  }

  async createMentoring(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    dto: { studentId: string; meetingAt: string; followUpAt?: string; status?: 'SCHEDULED' | 'COMPLETED' },
  ) {
    if (!dto.studentId || !dto.meetingAt) {
      throw new BadRequestException('studentId and meetingAt are required.');
    }
    return this.prisma.withTenant(institutionId, async (tx) => {
      const stu = await tx.student.findFirst({ where: { id: dto.studentId, institutionId } });
      if (!stu) throw new NotFoundException('Student not found.');
      const rec = await tx.mentoringRecord.create({
        data: {
          institutionId,
          sourceKey: `MNT-${randomUUID().slice(0, 12)}`,
          status: dto.status || 'COMPLETED',
          meetingAt: new Date(dto.meetingAt),
          followUpAt: dto.followUpAt ? new Date(dto.followUpAt) : null,
          advisorId: actorId,
          studentId: stu.id,
          sectionId: stu.sectionId,
        },
      });
      await this.audit.recordInTx(tx, institutionId, {
        actorId,
        actorRole,
        moduleKey: 'advising',
        action: 'MENTORING_RECORD_CREATED',
        entity: 'MentoringRecord',
        entityId: rec.id,
        metadata: { studentId: stu.id, status: rec.status },
      });
      return rec;
    });
  }
}
