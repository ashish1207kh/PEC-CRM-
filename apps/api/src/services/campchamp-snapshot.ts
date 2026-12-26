import { recordCodes, recordSummary } from './campchamp-records';
import { ForbiddenException } from '@nestjs/common';
import {
  evaluateBaselineCatalogDecision,
  JwtPayload,
  PermissionAction,
  Role,
} from '@campusone/shared-types';
import { Prisma, Role as DbRole, AccessScope } from '@prisma/client';
import { RbacService } from '../rbac/rbac.service';
import { domains } from './campchamp-catalog';

export async function snapshot(
  tx: Prisma.TransactionClient,
  u: JwtPayload,
  code: string,
  rbac: RbacService,
  child?: string,
): Promise<{ text: string; choices?: { id: string; name: string }[] }> {
  const { institutionId, role, sub } = u,
    tenant = { institutionId },
    roleCode = role as unknown as DbRole;
  const deny = (): never => {
    throw new ForbiddenException('Unavailable in this workspace');
  };
  const baseline = evaluateBaselineCatalogDecision(role, code, 'View');
  const scope = baseline.scopeCode;
  if (!baseline.allowed || !scope || (child && scope !== 'L')) return deny();
  const overrides: Record<string, string> = {
    A01: 'people',
    A19: 'marks',
    A20: 'marks',
    S01: 'people',
    G11: 'privacy',
  };
  const key = overrides[code] ?? domains[code[0]]?.[Number(code.slice(1)) - 1];
  if (!key) return deny();
  const exact = await rbac.evaluatePermission(
    institutionId,
    sub,
    roleCode,
    code,
    PermissionAction.VIEW,
  );
  const domain = await rbac.evaluatePermission(
    institutionId,
    sub,
    roleCode,
    key,
    PermissionAction.VIEW,
  );
  const grants = [exact, domain].filter((g) => g.explicitRuleExists || g.allowed);
  if (grants.some((g) => !g.allowed)) return deny();
  const flags = await tx.moduleFlag.findMany({
    where: { institutionId, moduleKey: { in: [code, key] }, enabled: false },
    select: { departmentId: true },
  });
  if (flags.length) return deny();
  const limits = await tx.userScopeAssignment.findMany({
    where: { institutionId, userId: sub, roleCode },
    select: { scope: true, targetId: true },
  });
  const ok = (...s: string[]) =>
    grants.every((g) => g.scopes.some((v) => s.includes(v) || v === 'INSTITUTION'));
  const full = grants.length > 0 && ok() && limits.every((l) => l.scope === 'INSTITUTION');
  const own = { institutionId, requesterId: sub, requesterRole: roleCode };
  const answer = (text: string) => ({ text });
  const count = async (label: string, n: Promise<number>) => answer(label + ': ' + (await n));
  if (recordCodes.includes(code)) return recordSummary(tx, u, code, exact, grants, limits);
  if (scope === 'B' && limits.some((l) => l.scope !== 'INSTITUTION')) return deny();
  if (scope === 'Q' && (!full || !exact.allowed)) return deny();
  if (
    scope === 'P' &&
    code !== 'W01' &&
    !full &&
    !(grants.length && ok('PLATFORM') && !limits.length)
  )
    return deny();
  if (
    scope === 'F' &&
    (!grants.length || !ok('ASSIGNED_LEAD') || limits.some((l) => l.scope !== 'ASSIGNED_LEAD'))
  )
    return deny();
  if (
    scope === 'K' &&
    (!grants.length || !ok('ASSIGNED_CASES') || limits.some((l) => l.scope !== 'ASSIGNED_CASES'))
  )
    return deny();
  if (scope === 'L' && !grants.length && ['A10', 'A19', 'F01', 'F02', 'F04'].includes(code))
    return deny();
  if (
    scope === 'S' &&
    !grants.length &&
    ['A10', 'A11', 'A12', 'A19', 'F01', 'F02', 'F04'].includes(code)
  )
    return deny();
  if ((scope === 'S' && !ok('INDIVIDUAL')) || (scope === 'L' && !ok('LINKED_INDIVIDUAL')))
    return deny();
  const personal = (role === Role.STUDENT || role === Role.PARENT) && ['S', 'L'].includes(scope);
  const ids = (s: AccessScope) => limits.filter((l) => l.scope === s).map((l) => l.targetId);
  let sections: string[] | undefined,
    studentIds: string[] | undefined,
    subjects: string[] | undefined;
  let prefix = '';
  if (personal && /^(A(?!02)|F|S0[349])/.test(code)) {
    const rows =
      scope === 'L'
        ? (
            await tx.studentParent.findMany({
              where: {
                institutionId,
                verified: true,
                parent: { institutionId, userId: sub },
                student: { institutionId },
              },
              select: { student: { select: { id: true, sectionId: true, fullName: true } } },
            })
          ).map((x) => x.student)
        : await tx.student.findMany({
            where: { institutionId, userId: sub },
            select: { id: true, sectionId: true, fullName: true },
          });
    if (scope === 'L' && limits.length) {
      const allowed = rows.filter((s) =>
        limits.every((l) => l.scope === 'INSTITUTION' || l.targetId === s.id || l.targetId === sub),
      );
      if (!allowed.length) return deny();
      rows.splice(0, rows.length, ...allowed);
    }
    if (scope === 'L' && !child && rows.length > 1)
      return {
        text: 'Choose a linked student.',
        choices: rows.map((s) => ({ id: s.id, name: s.fullName })),
      };
    const row = child ? rows.find((s) => s.id === child) : rows.length === 1 ? rows[0] : undefined;
    if (
      !row ||
      limits.some((l) => l.scope !== 'INSTITUTION' && l.targetId !== row.id && l.targetId !== sub)
    )
      return deny();
    studentIds = [row.id];
    sections = [row.sectionId];
    prefix = scope === 'L' ? row.fullName + ' · ' : 'Your ';
  }
  if (['G', 'D', 'C'].includes(scope)) {
    const mode = baseline.scopeValidator as AccessScope;
    if (!grants.length || !ok(mode, ...(scope === 'C' && role === Role.FACULTY ? ['SUBJECT'] : [])))
      return deny();
    if (
      limits.some(
        (l) =>
          l.scope !== mode && !(scope === 'C' && role === Role.FACULTY && l.scope === 'SUBJECT'),
      )
    )
      return deny();
    if (scope === 'C' && role === Role.FACULTY) {
      const pairs = await tx.facultyAllocation.findMany({
        where: {
          institutionId,
          facultyUserId: sub,
          ...(ids('SECTION').length ? { sectionId: { in: ids('SECTION') } } : {}),
          ...(ids('SUBJECT').length ? { subjectId: { in: ids('SUBJECT') } } : {}),
        },
        select: { sectionId: true, subjectId: true },
      });
      sections = pairs.map((p) => p.sectionId);
      subjects = pairs.map((p) => p.subjectId);
      if (!sections.length) return deny();
      // Keep section and subject together on marks and roll calls.
      if (['A06', 'A10', 'A11', 'A15', 'A16', 'A19', 'A20'].includes(code)) {
        if (code === 'A06')
          return count(
            'Your scheduled periods',
            tx.timetableEntry.count({ where: { institutionId, facultyId: sub, OR: pairs } }),
          );
        if (code === 'A10' || code === 'A11')
          return count(
            'Assigned class sessions',
            tx.attendanceSession.count({
              where: { institutionId, OR: pairs, ...(code === 'A11' ? { state: 'ACTIVE' } : {}) },
            }),
          );
        const clauses = await Promise.all(
          pairs.map(async (p) => ({
            assessment: { institutionId, subjectId: p.subjectId },
            studentId: {
              in: (
                await tx.student.findMany({
                  where: { institutionId, sectionId: p.sectionId },
                  select: { id: true },
                })
              ).map((s) => s.id),
            },
          })),
        );
        return count(
          code === 'A15'
            ? 'Draft entries'
            : code === 'A16'
              ? 'Faculty-verified entries'
              : 'Published entries including versions',
          tx.markEntry.count({
            where: {
              institutionId,
              OR: clauses,
              state: code === 'A15' ? 'DRAFT' : code === 'A16' ? 'FACULTY_VERIFIED' : 'PUBLISHED',
            },
          }),
        );
      }
    } else {
      if (scope !== 'C' && !ids(mode).length) return deny();
      const filter =
        scope === 'C'
          ? { classAdvisorId: sub, ...(ids(mode).length ? { id: { in: ids(mode) } } : {}) }
          : {
              batch: {
                institutionId,
                course: {
                  institutionId,
                  ...(scope === 'D'
                    ? { departmentId: { in: ids(mode) } }
                    : { programmeId: { in: ids(mode) } }),
                },
              },
            };
      sections = (
        await tx.section.findMany({ where: { institutionId, ...filter }, select: { id: true } })
      ).map((x) => x.id);
    }
    prefix = 'Assigned scope · ';
  }
  if (sections && !studentIds && ['A03', 'A16', 'A19', 'A20'].includes(code))
    studentIds = (
      await tx.student.findMany({
        where: { institutionId, sectionId: { in: sections } },
        select: { id: true },
      })
    ).map((x) => x.id);
  const broad = full && (scope === 'T' || ((scope === 'B' || scope === 'Q') && exact.allowed));
  const records = () => {
    if (!broad && !studentIds) return deny();
    return { institutionId, ...(studentIds ? { studentId: { in: studentIds } } : {}) };
  };
  const all = () => (broad ? tenant : deny());
  const section = () => (sections ? { institutionId, sectionId: { in: sections } } : all());
  const lead: Prisma.AdmissionEnquiryWhereInput =
    scope === 'F'
      ? {
          institutionId,
          counsellorId: sub,
          assignments: {
            some: { institutionId, counsellorUserId: sub, active: true, unassignedAt: null },
          },
          ...(limits.length ? { id: { in: ids('ASSIGNED_LEAD') } } : {}),
        }
      : { institutionId };
  const crm = () => (scope === 'F' || broad ? lead : deny());
  const campaign = role === Role.DIGITAL_MARKETING;
  const marketing = () =>
    campaign && grants.length && ok('DELEGATED_UNIT') && !limits.length
      ? { institutionId, createdBy: sub }
      : all();
  const assigned = {
    institutionId,
    assignedToId: sub,
    ...(limits.length ? { id: { in: ids('ASSIGNED_CASES') } } : {}),
  };
  const now = new Date();
  switch (code) {
    case 'W01':
      return count(
        'Unread notifications',
        tx.notification.count({ where: { institutionId, userId: sub, read: false } }),
      );
    case 'W02': {
      const me = await tx.user.findFirst({
        where: { institutionId, id: sub },
        select: { mfaEnabled: true },
      });
      return me ? answer('Two-step sign-in is ' + (me.mfaEnabled ? 'on.' : 'off.')) : deny();
    }
    case 'W03':
      return count(
        'Provisioning records for this institution',
        tx.platformTenant.count({ where: scope === 'P' ? tenant : all() }),
      );
    case 'W04':
      return count('Campuses', tx.campus.count({ where: all() }));
    case 'W05':
      return count('Active accounts', tx.user.count({ where: { ...all(), isActive: true } }));
    case 'W06':
      return count('Role definitions', tx.roleDefinition.count({ where: all() }));
    case 'W07':
      return count(
        'Your pending access requests',
        tx.changeRequest.count({
          where: { ...own, requestType: 'ACCESS_PERMISSION', status: 'PENDING' },
        }),
      );
    case 'W08':
      return count(
        'Programmes',
        tx.programme.count({
          where:
            scope === 'D'
              ? { institutionId, departmentId: { in: ids('DEPARTMENT') } }
              : scope === 'G'
                ? { institutionId, id: { in: ids('PROGRAMME') } }
                : all(),
        }),
      );
    case 'W09':
      return count(
        'Teaching assignments',
        tx.facultyAllocation.count({
          where: scope === 'S' ? { institutionId, facultyUserId: sub } : section(),
        }),
      );
    case 'W12': {
      const me = await tx.user.findFirst({
        where: { institutionId, id: sub },
        select: { role: true, secondaryRoles: true },
      });
      return me
        ? answer(
            'Permanent workspace roles: ' +
              [...new Set([me.role, ...me.secondaryRoles])].join(', ').replace(/_/g, ' '),
          )
        : deny();
    }
    case 'A01':
      return count(
        prefix + 'active student records',
        tx.student.count({
          where: {
            ...section(),
            ...(studentIds ? { id: { in: studentIds } } : {}),
            status: 'ACTIVE',
          },
        }),
      );
    case 'A02':
      return count(
        'Verified guardian links',
        tx.studentParent.count({
          where: {
            ...(personal ? tenant : all()),
            verified: true,
            ...(personal
              ? role === Role.PARENT
                ? { parent: { institutionId, userId: sub } }
                : { student: { institutionId, userId: sub } }
              : {}),
          },
        }),
      );
    case 'A03':
      return count(
        prefix + 'certificate requests',
        tx.certificateRequest.count({ where: records() }),
      );
    case 'A04':
      return sections
        ? answer(
            'Distinct batches in your sections: ' +
              (
                await tx.section.findMany({
                  where: { institutionId, id: { in: sections } },
                  distinct: ['batchId'],
                  select: { batchId: true },
                })
              ).length,
          )
        : count('Academic years', tx.academicYear.count({ where: all() }));
    case 'A05':
      return sections
        ? answer(
            'Distinct subjects on the timetable: ' +
              (
                await tx.timetableEntry.findMany({
                  where: { ...section(), ...(subjects ? { subjectId: { in: subjects } } : {}) },
                  distinct: ['subjectId'],
                  select: { subjectId: true },
                })
              ).length,
          )
        : count('Courses', tx.course.count({ where: all() }));
    case 'A06':
      return count(
        prefix + 'weekly timetable periods',
        tx.timetableEntry.count({ where: section() }),
      );
    case 'A10':
      return personal
        ? count(prefix + 'attendance records', tx.attendanceRecord.count({ where: records() }))
        : count(prefix + 'attendance sessions', tx.attendanceSession.count({ where: section() }));
    case 'A11':
      return personal
        ? count(
            'Your QR or RFID check-ins',
            tx.attendanceRecord.count({ where: { ...records(), source: { in: ['QR', 'RFID'] } } }),
          )
        : count(
            'Active attendance sessions',
            tx.attendanceSession.count({ where: { ...all(), state: 'ACTIVE' } }),
          );
    case 'A12':
      return count(
        'Corrections you requested',
        tx.attendanceCorrection.count({ where: { institutionId, requestedBy: sub } }),
      );
    case 'A13':
      return sections
        ? answer(
            'Assessments for timetabled subjects: ' +
              (await tx.assessment.count({
                where: {
                  institutionId,
                  subjectId: {
                    in:
                      subjects ??
                      (
                        await tx.timetableEntry.findMany({
                          where: section(),
                          distinct: ['subjectId'],
                          select: { subjectId: true },
                        })
                      ).map((x) => x.subjectId),
                  },
                },
              })),
          )
        : count('Assessments', tx.assessment.count({ where: all() }));
    case 'A14':
      return count(
        'Your marksheet uploads',
        tx.marksUpload.count({ where: { institutionId, uploadedBy: sub } }),
      );
    case 'A15':
      return deny(); // Faculty allocation branch above.
    case 'A16':
      return count(
        'Entries in review',
        tx.markEntry.count({
          where: {
            ...records(),
            state: { in: ['FACULTY_VERIFIED', 'HOD_APPROVED', 'EXAM_CELL_VALIDATED'] },
          },
        }),
      );
    case 'A17':
      return count('Graded semester records', tx.semesterResult.count({ where: all() }));
    case 'A18':
      return count(
        'Your pending reopening requests',
        tx.changeRequest.count({
          where: { ...own, requestType: 'MARKS_REOPEN', status: 'PENDING' },
        }),
      );
    case 'A19':
      return count(
        prefix + 'published mark entries including versions',
        tx.markEntry.count({ where: { ...records(), state: 'PUBLISHED' } }),
      );
    case 'A20':
      return count(
        prefix + 'published semester results',
        tx.semesterResult.count({ where: { ...records(), published: true } }),
      );
    case 'C01':
      return count(
        campaign ? 'Campaigns you created' : 'Campaigns',
        tx.marketingCampaign.count({ where: marketing() }),
      );
    case 'C02':
      return count(
        'Campaign spend entries',
        tx.campaignSpendEntry.count({ where: { institutionId, campaign: marketing() } }),
      );
    case 'C03':
      return count(
        'Your import batches',
        tx.campaignImportBatch.count({ where: { institutionId, importedBy: sub } }),
      );
    case 'C04': {
      const filter = campaign
        ? {
            institutionId,
            campaignId: {
              in: (
                await tx.marketingCampaign.findMany({ where: marketing(), select: { id: true } })
              ).map((c) => c.id),
            },
          }
        : all();
      return answer(
        'Enquiries: ' +
          (await tx.admissionEnquiry.count({ where: filter })) +
          ' · Admitted: ' +
          (await tx.admissionEnquiry.count({ where: { ...filter, stage: 'ADMITTED' } })),
      );
    }
    case 'C05':
      return count(
        'New enquiries',
        tx.admissionEnquiry.count({ where: { ...crm(), stage: 'NEW' } }),
      );
    case 'C06':
      return count(
        'Active assignments',
        tx.enquiryAssignment.count({
          where: {
            institutionId,
            active: true,
            unassignedAt: null,
            enquiry: crm(),
            ...(scope === 'F' ? { counsellorUserId: sub } : {}),
          },
        }),
      );
    case 'C07': {
      const rows = await tx.admissionEnquiry.groupBy({ by: ['stage'], where: crm(), _count: true });
      return answer(
        rows.map((r) => r.stage + ' ' + r._count).join(' · ') || 'No enquiries in scope.',
      );
    }
    case 'C08':
      return count(
        'Logged activities',
        tx.enquiryActivity.count({ where: { institutionId, enquiry: crm() } }),
      );
    case 'C09':
      return count(
        'Follow-ups due, excluding opt-outs',
        tx.admissionEnquiry.count({
          where: { ...crm(), followUpAt: { lte: now }, contactOptOut: false },
        }),
      );
    case 'C10':
      return count(
        'Contact opt-outs',
        tx.admissionEnquiry.count({ where: { ...crm(), contactOptOut: true } }),
      );
    case 'C11':
      return count(
        'Applications with a linked file',
        tx.admissionEnquiry.count({
          where: { ...crm(), stage: 'APPLIED', documentFileId: { not: null } },
        }),
      );
    case 'C12':
      return count(
        'Enquiries handed off',
        tx.admissionEnquiry.count({ where: { ...crm(), handoffAt: { not: null } } }),
      );
    case 'C13':
      return count(
        'Admitted enquiries',
        tx.admissionEnquiry.count({ where: { ...crm(), stage: 'ADMITTED' } }),
      );
    case 'F01':
      return personal
        ? count(prefix + 'fee invoices', tx.feeInvoice.count({ where: records() }))
        : count('Fee structures', tx.feeStructure.count({ where: all() }));
    case 'F02': {
      const rows = await tx.feeInvoice.findMany({
        where: records(),
        select: { status: true, amountPaise: true, paidPaise: true },
      });
      return answer(prefix + balance(rows));
    }
    case 'F03':
      return count(
        'Collections you recorded',
        tx.feeTransaction.count({ where: { institutionId, collectedBy: sub } }),
      );
    case 'F04':
      return count(
        prefix + 'invoices with receipts',
        tx.feeInvoice.count({ where: { ...records(), receiptNo: { not: null } } }),
      );
    case 'F05':
      return count(
        'Your pending fee adjustments',
        tx.changeRequest.count({
          where: { ...own, requestType: 'FEE_ADJUSTMENT', status: 'PENDING' },
        }),
      );
    case 'F06':
      return count('Recorded fee transactions', tx.feeTransaction.count({ where: all() }));
    case 'S02':
      return count(
        'Catalogue titles with copies available',
        tx.libraryBook.count({
          where: {
            ...(scope === 'T' && !grants.length && !limits.length ? tenant : all()),
            availCopies: { gt: 0 },
          },
        }),
      );
    case 'S03':
      return count(
        prefix + 'outstanding loans',
        tx.libraryIssue.count({ where: { ...records(), returnedAt: null } }),
      );
    case 'S04':
      return count(
        'Active room allocations',
        tx.hostelAllocation.count({
          where: {
            ...(personal ? records() : { institutionId, wardenUserId: sub }),
            status: 'ACTIVE',
          },
        }),
      );
    case 'S05':
      return count(
        'Transport routes',
        tx.transportRoute.count({ where: personal ? tenant : all() }),
      );
    case 'S06':
      return count('Menu entries', tx.messMenu.count({ where: personal ? tenant : all() }));
    case 'S07':
      return count(
        'Your campus requests',
        tx.changeRequest.count({ where: { ...own, requestType: 'HOSTEL_MESS' } }),
      );
    case 'S08':
      return count(
        'Upcoming drives',
        tx.placementDrive.count({
          where: { ...(personal ? tenant : all()), driveDate: { gte: now } },
        }),
      );
    case 'S09':
      return count(
        prefix + 'placement registrations',
        tx.placementRegistration.count({ where: records() }),
      );
    case 'S10':
      return count(
        'Grievances',
        tx.complaint.count({
          where: scope === 'K' ? assigned : { institutionId, reporterId: sub },
        }),
      );
    case 'S11':
      return count(
        'Unresolved assigned cases',
        tx.complaint.count({ where: { ...assigned, status: { not: 'RESOLVED' } } }),
      );
    case 'S12':
      return count(
        'Your uploaded files',
        tx.storedFile.count({ where: { institutionId, uploadedById: sub } }),
      );
    case 'S13':
      return count(
        'Your support requests',
        tx.changeRequest.count({ where: { ...own, requestType: 'IT_SUPPORT' } }),
      );
    case 'S14':
      return count(
        'Pending support tickets for your role',
        tx.changeRequest.count({
          where: {
            institutionId,
            targetRole: roleCode,
            requestType: 'IT_SUPPORT',
            status: 'PENDING',
          },
        }),
      );
    case 'S15':
      return count(
        'Campus service requests',
        tx.changeRequest.count({ where: { ...all(), requestType: 'HOSTEL_MESS' } }),
      );
    case 'G01':
      return count('Controls', tx.grcControl.count({ where: all() }));
    case 'G02':
      return count(
        'Control tests you performed',
        tx.grcControlTest.count({ where: { institutionId, testedBy: sub } }),
      );
    case 'G03':
      return count(
        'Risks you own',
        tx.grcRisk.count({ where: { institutionId, ownerUserId: sub } }),
      );
    case 'G04':
      return count(
        'Reviews assigned to you',
        tx.accessReviewItem.count({ where: { institutionId, reviewerId: sub } }),
      );
    case 'G05':
      return count(
        'Open findings assigned to you',
        tx.grcFinding.count({ where: { institutionId, ownerUserId: sub, status: 'OPEN' } }),
      );
    case 'G06':
      return count(
        'Your expired exceptions',
        tx.grcException.count({
          where: { institutionId, requestedBy: sub, expiresAt: { lt: now } },
        }),
      );
    case 'G07':
      return count(
        'Audit events in this institution',
        tx.auditLog.count({ where: scope === 'P' ? tenant : all() }),
      );
    case 'G08':
      return count(
        'Incidents you own',
        tx.securityIncident.count({ where: { institutionId, ownerUserId: sub } }),
      );
    case 'G09':
      return count(
        'Patch records assigned to you',
        tx.patchRecord.count({ where: { institutionId, operatorId: sub } }),
      );
    case 'G11':
      return count(
        'Your recorded consent decisions',
        tx.dpdpConsent.count({ where: { institutionId, userId: sub } }),
      );
    case 'G12':
      return count(
        'Attendance devices marked online',
        tx.attendanceDevice.count({
          where: { ...(scope === 'P' ? tenant : all()), status: 'ONLINE' },
        }),
      );
    case 'G13':
      return answer(
        'Controls: ' +
          (await tx.grcControl.count({ where: all() })) +
          ' · Risks: ' +
          (await tx.grcRisk.count({ where: all() })) +
          ' · Findings: ' +
          (await tx.grcFinding.count({ where: all() })),
      );
    default:
      return deny();
  }
}

export function balance(rows: { amountPaise: number; paidPaise: number; status: string }[]) {
  if (!rows.length) return 'No fee invoices found.';
  if (
    rows.some(
      (x) =>
        ![
          'PAID',
          'CANCELLED',
          'PENDING',
          'PARTIAL',
          'PARTIALLY_PAID',
          'OVERDUE',
          'UNPAID',
        ].includes(x.status),
    )
  )
    return 'Check the Fees page for the latest balance.';
  const due = rows.reduce(
    (n, x) =>
      n + (['CANCELLED', 'PAID'].includes(x.status) ? 0 : Math.max(0, x.amountPaise - x.paidPaise)),
    0,
  );
  return (
    'Pending fees: ' +
    new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(due / 100)
  );
}
