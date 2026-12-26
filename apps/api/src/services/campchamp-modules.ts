import { ForbiddenException } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { AccessScope, Prisma, Role as DbRole } from '@prisma/client';
import { RbacService } from '../rbac/rbac.service';

export const extraTopics = [
  'programmes',
  'library',
  'transport',
  'menu',
  'placement',
  'certificates',
  'hostel',
  'devices',
  'complaints',
  'campaigns',
  'leads',
  'followups',
  'files',
  'roles',
  'permissions',
  'students',
  'departments',
  'policies',
  'risks',
  'incidents',
  'audit',
  'modules',
  'timetable',
  'calendar',
  'reviews',
  'payments',
  'exams',
  'users',
  'sessions',
  'patches',
  'findings',
  'controls',
  'obligations',
  'exceptions',
  'reports',
] as const;
export async function moduleAnswer(
  tx: Prisma.TransactionClient,
  user: JwtPayload,
  topic: string,
  rbac: RbacService,
) {
  const { institutionId, sub, role } = user;
  const roleCode = role as unknown as DbRole;
  const deny = (): never => {
    throw new ForbiddenException('Unavailable in this workspace');
  };
  const grant = async (key: string, scope: AccessScope = AccessScope.INSTITUTION) => {
    const permission = await rbac.evaluatePermission(
      institutionId,
      sub,
      roleCode,
      key,
      PermissionAction.VIEW,
    );
    if (!permission.allowed || !permission.scopes.includes(scope)) deny();
    const filters = await tx.userScopeAssignment.findMany({
      where: { institutionId, userId: sub, roleCode },
      select: { scope: true },
    });
    if (filters.some((l) => l.scope !== AccessScope.INSTITUTION)) deny();
  };
  const shared: Record<string, string> = {
    library: 'library',
    transport: 'transport',
    menu: 'mess',
    placement: 'placement',
    files: 'storage',
    certificates: 'certificates',
    timetable: 'timetable',
  };
  if (Object.hasOwn(shared, topic)) {
    const check = await rbac.evaluatePermission(
      institutionId,
      sub,
      roleCode,
      shared[topic],
      PermissionAction.VIEW,
    );
    if (check.explicitRuleExists && !check.allowed) return deny();
    if (
      check.allowed &&
      !check.scopes.includes(AccessScope.INSTITUTION) &&
      !['files', 'certificates', 'timetable'].includes(topic)
    )
      return deny();
  }
  const student = async () => {
    if (role !== Role.STUDENT) return deny();
    const s = await tx.student.findFirst({
      where: { institutionId, userId: sub },
      select: { id: true, sectionId: true },
    });
    return s || deny();
  };
  const today = new Date();
  const day = new Date(today.getTime() + 330 * 60000).getUTCDay();
  const date = (d: Date) =>
    d.toLocaleDateString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  const scope = { institutionId };
  switch (topic) {
    case 'sessions':
      return (
        'Your active sign-ins: ' +
        (await tx.session.count({
          where: { institutionId, userId: sub, expiresAt: { gt: today }, revokedAt: null },
        }))
      );
    case 'permissions':
    case 'reports': {
      const permissions = await tx.rolePermission.findMany({
        where: {
          institutionId,
          role: { institutionId, code: roleCode },
          permission: { action: topic === 'reports' ? 'EXPORT' : 'VIEW' },
        },
        select: { permission: { select: { moduleKey: true } } },
      });
      const names = [...new Set(permissions.map((p) => p.permission.moduleKey))].sort();
      return (
        (topic === 'reports' ? 'Export grants' : 'View grants') +
        ' for this role: ' +
        (names.join(', ') || 'none recorded') +
        '. Record restrictions still apply.'
      );
    }
    case 'files': {
      const usage = await tx.storedFile.aggregate({
        where: { institutionId, uploadedById: sub },
        _sum: { sizeBytes: true },
        _count: true,
      });
      return (
        'Your uploads: ' +
        usage._count +
        ' files · ' +
        ((usage._sum.sizeBytes ?? 0) / 1048576).toFixed(2) +
        ' MiB'
      );
    }
    case 'library': {
      const books = await tx.libraryBook.aggregate({
        where: scope,
        _sum: { totalCopies: true, availCopies: true },
      });
      return books._sum.totalCopies == null
        ? 'No catalogue records.'
        : (books._sum.availCopies ?? 0) + ' of ' + books._sum.totalCopies + ' library copies available.';
    }
    case 'transport': {
      const routes = await tx.transportRoute.findMany({
        where: scope,
        select: { routeCode: true, origin: true },
        orderBy: { routeCode: 'asc' },
        take: 8,
      });
      return routes.length
        ? 'Bus routes (up to 8)\n' + routes.map((r) => r.routeCode + ' · ' + r.origin).join('\n')
        : 'No bus routes listed.';
    }
    case 'menu': {
      const meals = await tx.messMenu.findMany({
        where: { institutionId, dayOfWeek: day },
        select: { mealType: true, items: true },
        take: 8,
      });
      return meals.length
        ? 'Today’s menu\n' + meals.map((m) => m.mealType + ': ' + m.items.slice(0, 180)).join('\n')
        : 'No menu listed for today.';
    }
    case 'placement': {
      const drives = await tx.placementDrive.findMany({
        where: { institutionId, driveDate: { gte: today } },
        orderBy: { driveDate: 'asc' },
        select: { companyName: true, roleTitle: true, driveDate: true },
        take: 5,
      });
      return drives.length
        ? 'Upcoming drives\n' +
            drives.map((d) => date(d.driveDate) + ' · ' + d.companyName + ' · ' + d.roleTitle).join('\n')
        : 'No upcoming drives listed.';
    }
    case 'certificates': {
      if (role !== Role.STUDENT) {
        if (
          ![Role.REGISTRAR, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(
            role,
          )
        )
          return deny();
        await grant('students');
        return 'Certificate requests recorded: ' + (await tx.certificateRequest.count({ where: scope }));
      }
      const rows = await tx.certificateRequest.findMany({
        where: { institutionId, studentId: (await student()).id },
        orderBy: { createdAt: 'desc' },
        select: { certType: true, status: true },
        take: 5,
      });
      return rows.length
        ? 'Recent certificate requests\n' + rows.map((r) => r.certType + ' · ' + r.status).join('\n')
        : 'No certificate requests found.';
    }
    case 'hostel': {
      if (role === Role.HOSTEL_WARDEN) {
        await grant('hostel', AccessScope.ASSIGNED_CASES);
        return (
          'Your assigned hostel records: ' +
          (await tx.hostelAllocation.count({ where: { institutionId, wardenUserId: sub } }))
        );
      }
      if (role !== Role.STUDENT) return deny();
      const hostel = await rbac.evaluatePermission(
        institutionId,
        sub,
        roleCode,
        'hostel',
        PermissionAction.VIEW,
      );
      if (hostel.explicitRuleExists && !hostel.allowed) return deny();
      const r = await tx.hostelAllocation.findFirst({
        where: { institutionId, studentId: (await student()).id },
        orderBy: { createdAt: 'desc' },
        select: { hostelBlock: true, roomNumber: true, status: true },
      });
      return r
        ? 'Latest room allocation: ' + r.hostelBlock + ' · ' + r.roomNumber + ' · ' + r.status
        : 'No room allocation found.';
    }
    case 'timetable': {
      const filter =
        role === Role.STUDENT
          ? { sectionId: (await student()).sectionId }
          : role === Role.FACULTY
            ? { facultyId: sub }
            : deny();
      const rows = await tx.timetableEntry.findMany({
        where: { institutionId, dayOfWeek: day, ...filter },
        select: { period: true, room: true, subjectId: true },
        orderBy: { period: 'asc' },
        take: 15,
      });
      const subjects = await tx.subject.findMany({
        where: { institutionId, id: { in: rows.map((r) => r.subjectId) } },
        select: { id: true, name: true },
      });
      return rows.length
        ? 'Today’s regular timetable\n' +
            rows
              .map(
                (r) =>
                  'Period ' +
                  r.period +
                  ' · ' +
                  (subjects.find((s) => s.id === r.subjectId)?.name || 'Class') +
                  ' · ' +
                  r.room,
              )
              .join('\n')
        : 'No regular classes listed for today.';
    }
    case 'programmes': {
      if (role !== Role.DEAN && role !== Role.PROGRAMME_COORDINATOR) return deny();
      const key = role === Role.DEAN ? 'policies' : 'setup';
      const permission = await rbac.evaluatePermission(
        institutionId,
        sub,
        roleCode,
        key,
        PermissionAction.VIEW,
      );
      if (!permission.allowed || !permission.scopes.includes(AccessScope.PROGRAMME)) return deny();
      const assignments = await tx.userScopeAssignment.findMany({
        where: { institutionId, userId: sub, roleCode },
        select: { scope: true, targetId: true },
      });
      if (!assignments.length || assignments.some((a) => a.scope !== AccessScope.PROGRAMME))
        return deny();
      const programmes = await tx.programme.findMany({
        where: { institutionId, id: { in: assignments.map((a) => a.targetId) } },
        select: { name: true },
        take: 10,
      });
      return programmes.length
        ? 'Your programmes (up to 10): ' + programmes.map((p) => p.name).join(', ')
        : 'No current programme found.';
    }
    case 'calendar':
      await grant('setup');
      return 'Academic years recorded: ' + (await tx.academicYear.count({ where: scope }));
    case 'devices':
      await grant('devices');
      return (
        'Online attendance devices: ' +
        (await tx.attendanceDevice.count({ where: { institutionId, status: 'ONLINE' } }))
      );
    case 'complaints': {
      if (role !== Role.GRIEVANCE_OFFICER) return deny();
      await grant('complaints', AccessScope.ASSIGNED_CASES);
      return (
        'Unresolved cases assigned to you: ' +
        (await tx.complaint.count({
          where: { institutionId, assignedToId: sub, status: { not: 'RESOLVED' } },
        }))
      );
    }
    case 'leads':
    case 'followups': {
      const assigned = role === Role.ADMISSION_COUNSELLOR;
      await grant('crm', assigned ? AccessScope.ASSIGNED_LEAD : AccessScope.INSTITUTION);
      const count = await tx.admissionEnquiry.count({
        where: {
          institutionId,
          ...(assigned
            ? {
                counsellorId: sub,
                assignments: {
                  some: { institutionId, counsellorUserId: sub, active: true, unassignedAt: null },
                },
              }
            : {}),
          ...(topic === 'followups' ? { followUpAt: { lte: today }, contactOptOut: false } : {}),
        },
      });
      return (
        (assigned ? 'Assigned to you' : 'College') +
        (topic === 'followups'
          ? ' · Enquiries with follow-up dates reached (opt-outs excluded): '
          : ' · All enquiries: ') +
        count
      );
    }
    case 'campaigns': {
      const own = role === Role.DIGITAL_MARKETING;
      await grant('marketing', own ? AccessScope.DELEGATED_UNIT : AccessScope.INSTITUTION);
      return (
        (own ? 'Campaigns you created: ' : 'College campaigns: ') +
        (await tx.marketingCampaign.count({
          where: { institutionId, ...(own ? { createdBy: sub } : {}) },
        }))
      );
    }
    case 'students':
      await grant('students');
      return (
        'Active student records: ' +
        (await tx.student.count({ where: { institutionId, status: 'ACTIVE' } }))
      );
    case 'users':
      await grant('people');
      return 'Active accounts: ' + (await tx.user.count({ where: { institutionId, isActive: true } }));
    case 'roles':
      await grant('rbac');
      return 'Custom roles recorded: ' + (await tx.customRole.count({ where: scope }));
    case 'departments':
      await grant('setup');
      return 'Departments: ' + (await tx.department.count({ where: scope }));
    case 'policies':
      await grant('policies');
      return 'Policy records: ' + (await tx.institutionalPolicy.count({ where: scope }));
    case 'modules':
      await grant('platform');
      return (
        'Enabled modules in this institution: ' +
        (await tx.moduleFlag.count({ where: { institutionId, enabled: true } }))
      );
    case 'audit':
      await grant('audit');
      return 'Audit events recorded in this institution: ' + (await tx.auditLog.count({ where: scope }));
    case 'payments':
      if (![Role.ACCOUNTS_STAFF, Role.ACCOUNTS_MANAGER].includes(role)) return deny();
      await grant('fees');
      return (
        'Paid invoices: ' + (await tx.feeInvoice.count({ where: { institutionId, status: 'PAID' } }))
      );
    case 'exams':
      if (![Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER].includes(role)) return deny();
      await grant('marks');
      return 'Assessments recorded: ' + (await tx.assessment.count({ where: scope }));
    case 'reviews':
      await grant('rbac');
      return 'Access review campaigns: ' + (await tx.accessReviewCampaign.count({ where: scope }));
    case 'risks':
    case 'incidents': {
      const own = role === Role.IT_ADMINISTRATOR;
      await grant('grc', own ? AccessScope.DELEGATED_UNIT : AccessScope.INSTITUTION);
      const where = { institutionId, ...(own ? { ownerUserId: sub } : {}) };
      return (
        (own ? 'Your records' : 'College records') +
        (topic === 'risks'
          ? ' · Risks: ' + (await tx.grcRisk.count({ where }))
          : ' · Incidents: ' + (await tx.securityIncident.count({ where })))
      );
    }
    case 'patches':
      await grant('grc');
      return 'Patch records: ' + (await tx.patchRecord.count({ where: scope }));
    case 'findings':
      await grant('grc');
      return 'GRC findings: ' + (await tx.grcFinding.count({ where: scope }));
    case 'controls':
      await grant('grc');
      return 'GRC controls: ' + (await tx.grcControl.count({ where: scope }));
    case 'obligations':
      await grant('grc');
      return 'GRC obligations: ' + (await tx.grcObligation.count({ where: scope }));
    case 'exceptions':
      await grant('grc');
      return 'GRC exceptions: ' + (await tx.grcException.count({ where: scope }));
    default:
      return deny();
  }
}
