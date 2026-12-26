import {restrictSummary} from './campchamp-policy';
import { explainAccess } from './campchamp-catalog';
import { CATALOG_MODULES } from '@campusone/shared-types';
import { extraTopics, moduleAnswer } from './campchamp-modules';
import { planTopics } from './campchamp-planner';
import { Throttle } from '@nestjs/throttler';
import {
  Body,
  Post,
  Controller,
  ForbiddenException,
  Get,
  Header,
  Headers,
  Param,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { AccessScope, Role as DbRole } from '@prisma/client';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { RbacService } from '../rbac/rbac.service';
import { AuditService } from '../rbac/audit.service';
import { AttendanceService } from '../attendance/attendance.service';

import { snapshot, balance } from './campchamp-snapshot';
export { balance };
@Controller('campchamp')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class CampChampController {
  constructor(
    private db: PrismaService,
    private permissions: RbacService,
    private attendance: AttendanceService,
    private audit: AuditService,
  ) {}

  @Post('interpret')
  @Throttle({ default: { limit: 8, ttl: 60000 } })
  @Roles(...Object.values(Role).filter((r) => r !== Role.INTERNAL_AUDITOR))
  @Header('Cache-Control', 'private, no-store')
  async interpret(@Body('question') question: unknown) {
    return { topics: await planTopics(question) };
  }

  @Throttle({ default: { limit: 45, ttl: 60000 } })
  @Get(':topic')
  @Roles(...Object.values(Role))
  @Header('Cache-Control', 'private, no-store')
  async answer(
    @Req() req: { user: JwtPayload },
    @Param('topic') topic: string,
    @Headers('x-campus-subject') child?: string,
  ) {
    const liveEntry = CATALOG_MODULES.find((m) => topic === 'module-' + m.code);
    const accessEntry = CATALOG_MODULES.find((m) => topic === 'access-' + m.code);
    const actor = req.user;
    const { sub, institutionId, role, sessionId } = actor;
    const roleCode = role as unknown as DbRole;
    const deny = (): never => {
      throw new ForbiddenException('Unavailable in this workspace');
    };
    if (
      !sub ||
      !institutionId ||
      !sessionId ||
      (!liveEntry &&
        !accessEntry &&
        !['attendance', 'marks', 'fees', 'alerts', 'requests', ...extraTopics].includes(topic))
    )
      return deny();
    const personal = role === Role.STUDENT || role === Role.PARENT;
    const academic = ['attendance', 'marks', 'fees'].includes(topic);
    if (child && (role !== Role.PARENT || (!academic && !liveEntry))) return deny();
    const run = async () => {
      const access = academic
        ? await this.permissions.evaluatePermission(
            institutionId,
            sub,
            roleCode,
            topic,
            PermissionAction.VIEW,
          )
        : null;
      if (academic && !access?.allowed) return deny();
      // Resolve identity from the authenticated session, never from the chat text.
      return this.db.withTenant(institutionId, async (tx) => {
        const now = new Date();
        const session = await tx.session.findFirst({
          where: {
            id: sessionId,
            institutionId,
            userId: sub,
            revokedAt: null,
            expiresAt: { gt: now },
          },
          select: { id: true },
        });
        const account = await tx.user.findFirst({
          where: { id: sub, institutionId, isActive: true },
          select: { role: true, secondaryRoles: true },
        });
        if (!session || !account) return deny();
        if (account.role !== roleCode && !account.secondaryRoles.includes(roleCode)) {
          const binding = await tx.userRoleAssignment.findFirst({
            where: {
              institutionId,
              userId: sub,
              role: { code: roleCode, institutionId },
              revokedAt: null,
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { id: true },
          });
          if (!binding) return deny();
        }
        if (!accessEntry) await restrictSummary(tx,actor,topic);
        if (liveEntry) return snapshot(tx, actor, liveEntry.code, this.permissions, child);
        if (accessEntry) return { text: await explainAccess(tx, actor, accessEntry.code) };
        if (extraTopics.some((key) => key === topic)) {
          return { text: await moduleAnswer(tx, actor, topic, this.permissions) };
        }
        if (topic === 'alerts') {
          const count = await tx.notification.count({
            where: { institutionId, userId: sub, read: false },
          });
          return { text: 'Unread notifications: ' + count };
        }
        if (topic === 'requests') {
          const count = await tx.changeRequest.count({
            where: { institutionId, requesterId: sub, requesterRole: roleCode, status: 'PENDING' },
          });
          return { text: 'Your pending requests in this role: ' + count };
        }
        if (!access) return deny();
        if (!personal) {
          // Explicit aggregate policy. Never return a roster, names or scores to staff.
          const limits = await tx.userScopeAssignment.findMany({
            where: { institutionId, userId: sub, roleCode },
            select: { scope: true, targetId: true },
          });
          const institution =
            access.scopes.includes(AccessScope.INSTITUTION) &&
            limits.every((s) => s.scope === AccessScope.INSTITUTION);
          if (topic === 'fees') {
            if (
              !institution ||
              ![Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.ACCOUNTS_MANAGER].includes(role)
            )
              return deny();
            const rows = await tx.feeInvoice.findMany({
              where: { institutionId },
              select: { amountPaise: true, paidPaise: true, status: true },
            });
            return { text: 'College total · ' + balance(rows) };
          }
          const college =
            institution &&
            (role === Role.PRINCIPAL ||
              (topic === 'marks' && [Role.EXAM_CONTROLLER, Role.VICE_PRINCIPAL].includes(role)));
          const dept =
            role === Role.HOD &&
            access.scopes.includes(AccessScope.DEPARTMENT) &&
            limits.length > 0 &&
            limits.every((s) => s.scope === AccessScope.DEPARTMENT);
          const teacher =
            role === Role.FACULTY &&
            access.scopes.includes(AccessScope.SUBJECT) &&
            limits.every((s) => s.scope === AccessScope.SUBJECT || s.scope === AccessScope.SECTION);
          const advisor =
            role === Role.CLASS_ADVISOR &&
            access.scopes.includes(AccessScope.SECTION) &&
            limits.every((s) => s.scope === AccessScope.SECTION);
          if (!college && !dept && !teacher && !advisor) return deny();
          const ids = (key: AccessScope) =>
            limits.filter((s) => s.scope === key).map((s) => s.targetId);
          const sections = ids(AccessScope.SECTION),
            subjects = ids(AccessScope.SUBJECT);
          const departments = ids(AccessScope.DEPARTMENT);
          const allocations = teacher
            ? await tx.facultyAllocation.findMany({
                where: {
                  institutionId,
                  facultyUserId: sub,
                  ...(sections.length ? { sectionId: { in: sections } } : {}),
                  ...(subjects.length ? { subjectId: { in: subjects } } : {}),
                },
                select: { sectionId: true, subjectId: true },
              })
            : [];
          if (teacher && !allocations.length) return deny();
          const groups =
            college || teacher
              ? []
              : await tx.section.findMany({
                  where: {
                    institutionId,
                    ...(advisor
                      ? {
                          classAdvisorId: sub,
                          ...(sections.length ? { id: { in: sections } } : {}),
                        }
                      : {
                          batch: {
                            institutionId,
                            course: {
                              institutionId,
                              programme: { institutionId, departmentId: { in: departments } },
                            },
                          },
                        }),
                  },
                  select: { id: true },
                });
          if (!college && !teacher && !groups.length) return deny();
          const subjectIds = dept
            ? (
                await tx.subject.findMany({
                  where: { institutionId, departmentId: { in: departments } },
                  select: { id: true },
                })
              ).map((s) => s.id)
            : [];
          const filter: {
            sectionId?: string | { in: string[] };
            subjectId?: string | { in: string[] };
          }[] = teacher
            ? allocations.map((a) => ({ sectionId: a.sectionId, subjectId: a.subjectId }))
            : college
              ? [{}]
              : [
                  {
                    sectionId: { in: groups.map((s) => s.id) },
                    ...(dept ? { subjectId: { in: subjectIds } } : {}),
                  },
                ];
          const label = college
            ? 'College'
            : dept
              ? 'Your department'
              : teacher
                ? 'Your assigned classes'
                : 'Your advisory classes';
          if (topic === 'attendance') {
            const count = await tx.attendanceSession.count({
              where: { institutionId, OR: filter },
            });
            return { text: label + ' · Attendance sessions recorded: ' + count };
          }
          const conditions = [];
          for (const pair of college ? [] : filter) {
            const students = await tx.student.findMany({
              where: { institutionId, sectionId: pair.sectionId },
              select: { id: true },
            });
            conditions.push({
              studentId: { in: students.map((s) => s.id) },
              assessment: { institutionId, subjectId: pair.subjectId },
            });
          }
          const count = await tx.markEntry.count({
            where: {
              institutionId,
              state: 'PUBLISHED',
              assessment: { institutionId },
              ...(college ? {} : { OR: conditions }),
            },
          });
          return { text: label + ' · Published mark entries (including versions): ' + count };
        }
        const parent = role === Role.PARENT;
        if (
          !access.scopes.includes(parent ? AccessScope.LINKED_INDIVIDUAL : AccessScope.INDIVIDUAL)
        )
          return deny();
        const choices = parent
          ? (
              await tx.studentParent.findMany({
                where: {
                  institutionId,
                  verified: true,
                  parent: { institutionId, userId: sub },
                  student: { institutionId },
                },
                select: { student: { select: { id: true, fullName: true, registerNumber: true } } },
              })
            ).map((x) => x.student)
          : await tx.student.findMany({
              where: { institutionId, userId: sub },
              select: { id: true, fullName: true, registerNumber: true },
            });
        if (!choices.length)
          return {
            text: parent
              ? 'No verified student link. Contact the college office.'
              : 'No linked student record. Contact the college office.',
          };
        if (!child && parent && choices.length > 1)
          return {
            text: 'Choose a linked student.',
            choices: choices.map((c) => ({
              id: c.id,
              name: c.fullName + ' · ' + c.registerNumber,
            })),
          };
        const student = child
          ? choices.find((c) => c.id === child)
          : choices.length === 1
            ? choices[0]
            : undefined;
        if (!student) return deny();
        const prefix = parent ? student.fullName + ' · ' : '';
        const where = { institutionId, studentId: student.id };
        if (topic === 'fees') {
          const rows = await tx.feeInvoice.findMany({
            where,
            select: { amountPaise: true, paidPaise: true, status: true },
          });
          return { text: prefix + balance(rows) };
        }
        if (topic === 'marks') {
          const marks = await tx.markEntry.findMany({
            where: { ...where, state: 'PUBLISHED', assessment: { institutionId } },
            orderBy: [{ version: 'desc' }, { createdAt: 'desc' }],
            distinct: ['assessmentId'],
            select: {
              assessmentId: true,
              score: true,
              assessment: { select: { name: true, maxMarks: true } },
            },
          });
          return {
            text:
              prefix +
              (marks.length
                ? 'Published marks\n' +
                  marks
                    .slice(0, 8)
                    .map((m) => m.assessment.name + ': ' + m.score + ' / ' + m.assessment.maxMarks)
                    .join('\n') +
                  (marks.length > 8 ? '\nOpen Results for the rest.' : '')
                : 'No published marks yet.'),
          };
        }
        return { studentId: student.id, prefix };
      });
    };
    const log = (outcome: 'ALLOW' | 'DENY' | 'ERROR') =>
      this.audit.recordStandalone(institutionId, {
        actorId: sub,
        actorRole: role,
        moduleKey: 'campchamp',
        entity: topic,
        action: 'CAMPCHAMP_VIEW',
        outcome,
      });
    try {
      const result = await run();
      let response;
      if ('studentId' in result && result.studentId) {
        const summary = await this.attendance.studentSummary(institutionId, result.studentId, {
          sub,
          role,
        });
        response = {
          text:
            result.prefix +
            (summary.total
              ? 'Attendance: ' + summary.percentage + '% · ' + summary.total + ' sessions recorded.'
              : 'No attendance recorded yet.'),
        };
      } else response = result;
      await log('ALLOW');
      return { source: 'campchamp-v1', sub, institutionId, role, ...response };
    } catch (e) {
      await log(e instanceof ForbiddenException ? 'DENY' : 'ERROR');
      throw e;
    }
  }
}
