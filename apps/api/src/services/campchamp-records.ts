import { ForbiddenException } from '@nestjs/common';
import { AccessScope, Prisma, Role as DbRole } from '@prisma/client';
import { evaluateBaselineCatalogDecision, JwtPayload, Role } from '@campusone/shared-types';

export const recordCodes = ['W10', 'W11', 'A07', 'A08', 'A09', 'C14', 'S01', 'G10'];
type Grant = { allowed: boolean; scopes: AccessScope[] };
type Limit = { scope: AccessScope; targetId: string };

export async function recordSummary(
  tx: Prisma.TransactionClient,
  u: JwtPayload,
  code: string,
  exact: Grant,
  grants: Grant[],
  limits: Limit[],
) {
  const { institutionId, sub, role } = u;
  const rule = evaluateBaselineCatalogDecision(role, code, 'View');
  const scope = rule.scopeCode;
  const deny = (): never => {
    throw new ForbiddenException('Unavailable in this workspace');
  };
  if (!rule.allowed || !scope || !exact.allowed || !grants.length) return deny();
  const faculty = scope === 'C' && role === Role.FACULTY;
  const hodNote = role === Role.HOD && code === 'A09';
  const modes = [
    rule.scopeValidator,
    ...(hodNote ? ['DEPARTMENT'] : []),
    ...(faculty ? ['SUBJECT'] : []),
  ];
  if (
    grants.some(
      (g) => !g.allowed || !g.scopes.some((s) => s === 'INSTITUTION' || modes.includes(s)),
    )
  )
    return deny();
  if (limits.some((l) => l.scope !== 'INSTITUTION' && !modes.includes(l.scope))) return deny();
  const ids = (mode: AccessScope) => limits.filter((l) => l.scope === mode).map((l) => l.targetId);
  const departments = ids('DEPARTMENT'),
    programmes = ids('PROGRAMME');
  if ((scope === 'D' && !departments.length) || (scope === 'G' && !programmes.length))
    return deny();
  // There is no general unit-to-row or mandate-to-row join in CampusOne.
  // Never reinterpret a restricted assignment as institution-wide access.
  if (
    scope === 'Q' &&
    (!exact.scopes.includes('INSTITUTION') || limits.some((l) => l.scope !== 'INSTITUTION'))
  )
    return deny();
  if (
    scope === 'B' &&
    limits.some(
      (l) =>
        l.scope !== 'INSTITUTION' && !(hodNote && l.scope === 'DEPARTMENT') && l.targetId !== sub,
    )
  )
    return deny();
  const now = new Date();
  const own = scope === 'B';
  const result = (label: string, n: number) => ({
    text: label + ': ' + n + (n ? '' : ' · No matching records in this workspace.'),
  });
  switch (code) {
    case 'W10':
      return result(
        own ? 'Published website items you own' : 'Published pages and downloads',
        await tx.websiteItem.count({
          where: { institutionId, status: 'PUBLISHED', ...(own ? { ownerId: sub } : {}) },
        }),
      );
    case 'W11':
      return result(
        scope === 'D'
          ? 'Active departmental events and announcements'
          : own
            ? 'Your active events and announcements'
            : 'Active events and announcements',
        await tx.campusAnnouncement.count({
          where: {
            institutionId,
            status: 'PUBLISHED',
            startsAt: { lte: now },
            OR: [{ endsAt: null }, { endsAt: { gt: now } }],
            ...(scope === 'D'
              ? { departmentId: { in: departments } }
              : own
                ? { ownerId: sub }
                : {}),
          },
        }),
      );
    case 'C14':
      return result(
        own ? 'Your completed admissions transfers' : 'Completed admissions transfers',
        await tx.admissionTransfer.count({
          where: { institutionId, status: 'COMPLETED', ...(own ? { operatorId: sub } : {}) },
        }),
      );
    case 'G10':
      return result(
        own
          ? 'Verified recovery records for your operations'
          : 'Verified backup and restore records',
        await tx.recoveryEvidence.count({
          where: { institutionId, status: 'VERIFIED', ...(own ? { operatorId: sub } : {}) },
        }),
      );
    case 'S01':
      return result(
        'Students available to your service',
        await tx.serviceStudentAccess.count({
          where: {
            institutionId,
            operatorId: sub,
            serviceRole: role as unknown as DbRole,
            status: 'ACTIVE',
            expiresAt: { gt: now },
            student: { institutionId, status: 'ACTIVE' },
          },
        }),
      );
  }
  let studentId: string | undefined;
  let classFilter: Prisma.LearningItemWhereInput;
  let sections: string[] = [];
  if (scope === 'S') {
    const pupils = await tx.student.findMany({
      where: { institutionId, userId: sub, status: 'ACTIVE' },
      select: { id: true, sectionId: true },
      take: 2,
    });
    if (pupils.length !== 1 || ids('INDIVIDUAL').some((id) => id !== sub && id !== pupils[0].id))
      return deny();
    studentId = pupils[0].id;
    classFilter = { sectionId: pupils[0].sectionId };
  } else if (faculty) {
    const pairs = await tx.facultyAllocation.findMany({
      where: {
        institutionId,
        facultyUserId: sub,
        ...(ids('SECTION').length ? { sectionId: { in: ids('SECTION') } } : {}),
        ...(ids('SUBJECT').length ? { subjectId: { in: ids('SUBJECT') } } : {}),
      },
      select: { sectionId: true, subjectId: true },
    });
    if (!pairs.length) return deny();
    classFilter = { OR: pairs };
  } else if (scope === 'B' && code === 'A09') {
    return result(
      'Mentoring sessions you completed',
      await tx.mentoringRecord.count({
        where: {
          institutionId,
          advisorId: sub,
          status: 'COMPLETED',
          ...(departments.length
            ? {
                section: {
                  institutionId,
                  batch: {
                    institutionId,
                    course: { institutionId, departmentId: { in: departments } },
                  },
                },
              }
            : {}),
        },
      }),
    );
  } else {
    const where: Prisma.SectionWhereInput =
      scope === 'C'
        ? { classAdvisorId: sub, ...(ids('SECTION').length ? { id: { in: ids('SECTION') } } : {}) }
        : {
            batch: {
              institutionId,
              course: {
                institutionId,
                ...(scope === 'D'
                  ? { departmentId: { in: departments } }
                  : { programmeId: { in: programmes } }),
              },
            },
          };
    sections = (
      await tx.section.findMany({ where: { institutionId, ...where }, select: { id: true } })
    ).map((s) => s.id);
    if (!sections.length) return deny();
    classFilter = { sectionId: { in: sections } };
  }
  if (code === 'A07')
    return result(
      'Published resources and assignments',
      await tx.learningItem.count({
        where: { institutionId, ...classFilter, status: 'PUBLISHED' },
      }),
    );
  if (code === 'A08')
    return result(
      studentId
        ? 'Your submitted or reviewed assignments'
        : 'Submitted or reviewed assignments in your classes',
      await tx.learningSubmission.count({
        where: {
          institutionId,
          ...(studentId ? { studentId } : {}),
          status: { in: ['SUBMITTED', 'REVIEWED'] },
          item: { institutionId, kind: 'ASSIGNMENT', status: 'PUBLISHED', ...classFilter },
        },
      }),
    );
  if (code === 'A09' && scope === 'C')
    return result(
      'Completed mentoring sessions in your advisory classes',
      await tx.mentoringRecord.count({
        where: { institutionId, advisorId: sub, sectionId: { in: sections }, status: 'COMPLETED' },
      }),
    );
  return deny();
}
