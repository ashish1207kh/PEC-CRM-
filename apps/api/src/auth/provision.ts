import {Role, Prisma, AccessScope, PermissionAction} from '@prisma/client';
const ROLE_METADATA: Array<{ code: Role; name: string; desc: string; privileged: boolean }> = [
  { code: Role.PLATFORM_OWNER, name: 'Platform Owner', desc: 'SaaS infrastructure & tenant provisioning (no student PII)', privileged: true },
  { code: Role.INSTITUTION_SUPER_ADMIN, name: 'Institution Super Admin', desc: 'Full institutional setup, roles, users and compliance', privileged: true },
  { code: Role.MANAGEMENT_ADMIN, name: 'Management', desc: 'Read-only executive institutional performance and finance summaries', privileged: true },
  { code: Role.PRINCIPAL, name: 'Principal', desc: 'Institution head, policy approvals, results and escalations', privileged: true },
  { code: Role.VICE_PRINCIPAL, name: 'Vice Principal', desc: 'Academic administration and escalated student welfare', privileged: true },
  { code: Role.DEAN, name: 'Dean', desc: 'Autonomous academic regulations, curriculum and research compliance', privileged: true },
  { code: Role.REGISTRAR, name: 'Registrar', desc: 'Official enrolment records, bonafide certificates and university compliance', privileged: true },
  { code: Role.ADMIN_OFFICER, name: 'Admin Officer', desc: 'General institutional administration and circulars', privileged: true },
  { code: Role.HOD, name: 'Head of Department', desc: 'Department workload, timetable, attendance shortages and internal mark approvals', privileged: true },
  { code: Role.PROGRAMME_COORDINATOR, name: 'Programme Coordinator', desc: 'Programme curriculum, NBA outcomes and elective mapping', privileged: false },
  { code: Role.FACULTY, name: 'Faculty', desc: 'Assigned classes, attendance marking, internal marks entry and AI scan review', privileged: false },
  { code: Role.CLASS_ADVISOR, name: 'Class Advisor', desc: 'Assigned section monitoring, DCC shortage counseling and mentoring', privileged: false },
  { code: Role.EXAM_CONTROLLER, name: 'Controller of Examinations', desc: 'Autonomous exam schedules, Box-Cox grading and official result publishing', privileged: true },
  { code: Role.EXAM_CELL_STAFF, name: 'Exam Cell Staff', desc: 'Assessment schemes, marks validation and result processing', privileged: true },
  { code: Role.ADMISSION_OFFICER, name: 'Admission Officer', desc: 'Enquiry pipeline CRM, document check and student onboarding', privileged: false },
  { code: Role.ACCOUNTS_MANAGER, name: 'Accounts Manager', desc: 'Fee structures, refund approvals and financial reconciliation', privileged: true },
  { code: Role.ACCOUNTS_STAFF, name: 'Accounts Staff', desc: 'Fee invoices and counter receipt collection', privileged: false },
  { code: Role.LIBRARIAN, name: 'Librarian', desc: 'Book catalogue, issue/return tracking and overdue fines', privileged: false },
  { code: Role.HOSTEL_WARDEN, name: 'Hostel Warden', desc: 'Hostel rooms, resident allocations and hostel complaints', privileged: false },
  { code: Role.TRANSPORT_MANAGER, name: 'Transport Manager', desc: 'Campus buses, routes and student bus pass allocations', privileged: false },
  { code: Role.MESS_MANAGER, name: 'Mess Manager', desc: 'Daily menus, food quality ratings and hygiene inspections', privileged: false },
  { code: Role.PLACEMENT_OFFICER, name: 'Placement Officer', desc: 'Campus recruitment drives, eligibility checks and offers', privileged: false },
  { code: Role.IT_ADMINISTRATOR, name: 'IT Administrator', desc: 'Attendance hardware devices, integration health and logs', privileged: true },
  { code: Role.GRIEVANCE_OFFICER, name: 'Grievance Officer', desc: 'Assigned grievance investigation, escalation and closure', privileged: false },
  { code: Role.INTERNAL_AUDITOR, name: 'Internal Auditor', desc: 'Strictly read-only compliance, policy and audit trail inspection', privileged: true },
  { code: Role.ATTENDANCE_OPERATOR, name: 'Attendance Operator', desc: 'RFID/Biometric device sync monitoring and exception logs', privileged: false },
  { code: Role.STUDENT, name: 'Student', desc: 'Personal attendance, published marks, timetable, fees and services', privileged: false },
  { code: Role.PARENT, name: 'Parent', desc: 'Verified linked child attendance, published results and fee status', privileged: false },
  { code: Role.DIGITAL_MARKETING, name: 'Digital Marketing', desc: 'Campaign catalogue, spend tracking, imports and aggregate funnel reports (no applicant contacts)', privileged: false },
  { code: Role.ADMISSION_COUNSELLOR, name: 'Admission Counsellor', desc: 'Assigned leads, follow-ups, visits, counselling notes and verification handoff', privileged: false },
];

const CORE_MODULES = [
  'rbac', 'policies', 'setup', 'crm', 'marketing', 'grc', 'reports', 'people', 'timetable', 'attendance',
  'marks', 'results', 'fees', 'complaints', 'mess', 'hostel', 'transport',
  'library', 'placement', 'certificates', 'audit', 'devices', 'platform',
];
export async function provision(tx:Prisma.TransactionClient,college:{id:string}) {
    const roleDefMap = new Map<Role, string>();
    for (const r of ROLE_METADATA) {
      if(r.code===Role.PLATFORM_OWNER)continue;
      const def = await tx.roleDefinition.upsert({
        where: { institutionId_code: { institutionId: college.id, code: r.code } },
        update: { name: r.name, description: r.desc, isPrivileged: r.privileged },
        create: { institutionId: college.id, code: r.code, name: r.name, description: r.desc, isPrivileged: r.privileged },
      });
      roleDefMap.set(r.code, def.id);
    }

    const permMap = new Map<string, string>();
    const seedActions: PermissionAction[] = [
      PermissionAction.VIEW, PermissionAction.CREATE, PermissionAction.EDIT, PermissionAction.EDIT_DRAFT,
      PermissionAction.SUBMIT, PermissionAction.APPROVE, PermissionAction.REJECT, PermissionAction.PUBLISH,
      PermissionAction.EXPORT, PermissionAction.ASSIGN, PermissionAction.CONFIGURE, PermissionAction.AUDIT,
      PermissionAction.REOPEN_APPROVED,
    ];
    for (const mod of CORE_MODULES) {
      for (const act of seedActions) {
        const perm = await tx.permission.upsert({
          where: { institutionId_moduleKey_action: { institutionId: college.id, moduleKey: mod, action: act } },
          update: {},
          create: { institutionId: college.id, moduleKey: mod, action: act, description: `${act} access on ${mod}` },
        });
        permMap.set(`${mod}:${act}`, perm.id);
      }
    }

    const grant = async (roleCode: Role, mod: string, act: PermissionAction, scope: AccessScope = AccessScope.INSTITUTION) => {
      const roleId = roleDefMap.get(roleCode);
      const permissionId = permMap.get(`${mod}:${act}`);
      if (!roleId || !permissionId) return;
      await tx.rolePermission.upsert({
        where: { institutionId_roleId_permissionId: { institutionId: college.id, roleId, permissionId } },
        update: { scope },
        create: { institutionId: college.id, roleId, permissionId, scope },
      });
    };

    // Baseline Matrix adhering strictly to separation of duties (include VIEW alongside domain write/approve actions)
    await grant(Role.PLATFORM_OWNER, 'platform', PermissionAction.VIEW);
    await grant(Role.PLATFORM_OWNER, 'platform', PermissionAction.CONFIGURE);
    await grant(Role.PLATFORM_OWNER, 'audit', PermissionAction.VIEW);

    for (const act of seedActions) {
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'rbac', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'policies', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'setup', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'people', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'students', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'marks', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'attendance', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'crm', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'fees', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'grc', act);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'reports', PermissionAction.EXPORT);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'audit', PermissionAction.VIEW);
    }

    await grant(Role.MANAGEMENT_ADMIN, 'audit', PermissionAction.VIEW);
    await grant(Role.MANAGEMENT_ADMIN, 'fees', PermissionAction.VIEW);
    await grant(Role.MANAGEMENT_ADMIN, 'crm', PermissionAction.VIEW);
    await grant(Role.MANAGEMENT_ADMIN, 'marketing', PermissionAction.VIEW);
    await grant(Role.MANAGEMENT_ADMIN, 'grc', PermissionAction.VIEW);
    await grant(Role.MANAGEMENT_ADMIN, 'reports', PermissionAction.EXPORT);
    await grant(Role.MANAGEMENT_ADMIN, 'results', PermissionAction.VIEW);

    await grant(Role.PRINCIPAL, 'policies', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'policies', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'rbac', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'rbac', PermissionAction.ASSIGN);
    await grant(Role.PRINCIPAL, 'attendance', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'attendance', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'marks', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'marks', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'marks', PermissionAction.PUBLISH);
    await grant(Role.PRINCIPAL, 'results', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'results', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'crm', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'students', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'fees', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'fees', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'complaints', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'marketing', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'grc', PermissionAction.VIEW);
    await grant(Role.PRINCIPAL, 'grc', PermissionAction.APPROVE);
    await grant(Role.PRINCIPAL, 'reports', PermissionAction.EXPORT);
    await grant(Role.PRINCIPAL, 'audit', PermissionAction.VIEW);

    await grant(Role.VICE_PRINCIPAL, 'complaints', PermissionAction.APPROVE);
    await grant(Role.VICE_PRINCIPAL, 'marks', PermissionAction.VIEW);
    await grant(Role.DEAN, 'policies', PermissionAction.VIEW, AccessScope.PROGRAMME);
    await grant(Role.DEAN, 'policies', PermissionAction.APPROVE, AccessScope.PROGRAMME);
    await grant(Role.DEAN, 'marks', PermissionAction.VIEW, AccessScope.PROGRAMME);
    await grant(Role.REGISTRAR, 'certificates', PermissionAction.APPROVE);
    await grant(Role.REGISTRAR, 'crm', PermissionAction.VIEW);
    await grant(Role.REGISTRAR, 'crm', PermissionAction.EDIT);
    await grant(Role.REGISTRAR, 'students', PermissionAction.VIEW);
    await grant(Role.REGISTRAR, 'students', PermissionAction.CREATE);
    await grant(Role.REGISTRAR, 'students', PermissionAction.EDIT);
    await grant(Role.ADMIN_OFFICER, 'setup', PermissionAction.VIEW);
    await grant(Role.ADMIN_OFFICER, 'setup', PermissionAction.EDIT);
    await grant(Role.ADMIN_OFFICER, 'students', PermissionAction.VIEW);
    await grant(Role.ADMIN_OFFICER, 'students', PermissionAction.CREATE);
    await grant(Role.ADMIN_OFFICER, 'students', PermissionAction.EDIT);

    await grant(Role.HOD, 'timetable', PermissionAction.VIEW, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'timetable', PermissionAction.CREATE, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'attendance', PermissionAction.VIEW, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'attendance', PermissionAction.CREATE, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'attendance', PermissionAction.APPROVE, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'marks', PermissionAction.VIEW, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'marks', PermissionAction.APPROVE, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'marks', PermissionAction.REJECT, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'students', PermissionAction.VIEW, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'grc', PermissionAction.VIEW, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'grc', PermissionAction.APPROVE, AccessScope.DEPARTMENT);
    await grant(Role.HOD, 'reports', PermissionAction.EXPORT, AccessScope.DEPARTMENT);
    await grant(Role.PROGRAMME_COORDINATOR, 'setup', PermissionAction.VIEW, AccessScope.PROGRAMME);
    await grant(Role.PROGRAMME_COORDINATOR, 'setup', PermissionAction.EDIT_DRAFT, AccessScope.PROGRAMME);

    await grant(Role.FACULTY, 'attendance', PermissionAction.VIEW, AccessScope.SUBJECT);
    await grant(Role.FACULTY, 'attendance', PermissionAction.CREATE, AccessScope.SUBJECT);
    await grant(Role.FACULTY, 'marks', PermissionAction.VIEW, AccessScope.SUBJECT);
    await grant(Role.FACULTY, 'marks', PermissionAction.EDIT_DRAFT, AccessScope.SUBJECT);
    await grant(Role.FACULTY, 'marks', PermissionAction.SUBMIT, AccessScope.SUBJECT);
    await grant(Role.FACULTY, 'students', PermissionAction.VIEW, AccessScope.SUBJECT);
    await grant(Role.CLASS_ADVISOR, 'attendance', PermissionAction.VIEW, AccessScope.SECTION);
    await grant(Role.CLASS_ADVISOR, 'attendance', PermissionAction.APPROVE, AccessScope.SECTION);
    await grant(Role.CLASS_ADVISOR, 'marks', PermissionAction.VIEW, AccessScope.SECTION);
    await grant(Role.CLASS_ADVISOR, 'students', PermissionAction.VIEW, AccessScope.SECTION);

    await grant(Role.EXAM_CONTROLLER, 'marks', PermissionAction.VIEW);
    await grant(Role.EXAM_CONTROLLER, 'marks', PermissionAction.EDIT_DRAFT);
    await grant(Role.EXAM_CONTROLLER, 'marks', PermissionAction.APPROVE);
    await grant(Role.EXAM_CONTROLLER, 'marks', PermissionAction.PUBLISH);
    await grant(Role.EXAM_CONTROLLER, 'marks', PermissionAction.REOPEN_APPROVED);
    await grant(Role.EXAM_CONTROLLER, 'results', PermissionAction.VIEW);
    await grant(Role.EXAM_CONTROLLER, 'results', PermissionAction.PUBLISH);
    await grant(Role.EXAM_CELL_STAFF, 'marks', PermissionAction.VIEW);
    await grant(Role.EXAM_CELL_STAFF, 'marks', PermissionAction.EDIT_DRAFT);
    await grant(Role.EXAM_CELL_STAFF, 'marks', PermissionAction.APPROVE);

    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.VIEW);
    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.CREATE);
    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.EDIT);
    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.ASSIGN);
    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.APPROVE);
    await grant(Role.ADMISSION_OFFICER, 'crm', PermissionAction.EXPORT);
    await grant(Role.ADMISSION_OFFICER, 'marketing', PermissionAction.VIEW);
    await grant(Role.ADMISSION_OFFICER, 'students', PermissionAction.CREATE);
    await grant(Role.DIGITAL_MARKETING, 'marketing', PermissionAction.VIEW, AccessScope.DELEGATED_UNIT);
    await grant(Role.DIGITAL_MARKETING, 'marketing', PermissionAction.CREATE, AccessScope.DELEGATED_UNIT);
    await grant(Role.DIGITAL_MARKETING, 'marketing', PermissionAction.EDIT, AccessScope.DELEGATED_UNIT);
    await grant(Role.DIGITAL_MARKETING, 'marketing', PermissionAction.EXPORT, AccessScope.DELEGATED_UNIT);
    await grant(Role.ADMISSION_COUNSELLOR, 'crm', PermissionAction.VIEW, AccessScope.ASSIGNED_LEAD);
    await grant(Role.ADMISSION_COUNSELLOR, 'crm', PermissionAction.EDIT, AccessScope.ASSIGNED_LEAD);
    await grant(Role.ADMISSION_COUNSELLOR, 'crm', PermissionAction.SUBMIT, AccessScope.ASSIGNED_LEAD);
    await grant(Role.ACCOUNTS_MANAGER, 'fees', PermissionAction.VIEW);
    await grant(Role.ACCOUNTS_MANAGER, 'fees', PermissionAction.CREATE);
    await grant(Role.ACCOUNTS_MANAGER, 'fees', PermissionAction.CONFIGURE);
    await grant(Role.ACCOUNTS_MANAGER, 'fees', PermissionAction.APPROVE);
    await grant(Role.ACCOUNTS_STAFF, 'fees', PermissionAction.VIEW);
    await grant(Role.ACCOUNTS_STAFF, 'fees', PermissionAction.CREATE);
    await grant(Role.LIBRARIAN, 'library', PermissionAction.VIEW);
    await grant(Role.LIBRARIAN, 'library', PermissionAction.CREATE);
    await grant(Role.HOSTEL_WARDEN, 'hostel', PermissionAction.VIEW, AccessScope.ASSIGNED_CASES);
    await grant(Role.HOSTEL_WARDEN, 'hostel', PermissionAction.EDIT, AccessScope.ASSIGNED_CASES);
    await grant(Role.TRANSPORT_MANAGER, 'transport', PermissionAction.VIEW);
    await grant(Role.TRANSPORT_MANAGER, 'transport', PermissionAction.EDIT);
    await grant(Role.MESS_MANAGER, 'mess', PermissionAction.VIEW);
    await grant(Role.MESS_MANAGER, 'mess', PermissionAction.EDIT);
    await grant(Role.PLACEMENT_OFFICER, 'placement', PermissionAction.VIEW);
    await grant(Role.PLACEMENT_OFFICER, 'placement', PermissionAction.CREATE);
    await grant(Role.IT_ADMINISTRATOR, 'devices', PermissionAction.VIEW);
    await grant(Role.IT_ADMINISTRATOR, 'devices', PermissionAction.CONFIGURE);
    await grant(Role.IT_ADMINISTRATOR, 'grc', PermissionAction.VIEW, AccessScope.DELEGATED_UNIT);
    await grant(Role.IT_ADMINISTRATOR, 'grc', PermissionAction.CREATE, AccessScope.DELEGATED_UNIT);
    await grant(Role.IT_ADMINISTRATOR, 'grc', PermissionAction.EDIT, AccessScope.DELEGATED_UNIT);
    await grant(Role.GRIEVANCE_OFFICER, 'complaints', PermissionAction.VIEW, AccessScope.ASSIGNED_CASES);
    await grant(Role.GRIEVANCE_OFFICER, 'complaints', PermissionAction.APPROVE, AccessScope.ASSIGNED_CASES);

    await grant(Role.INTERNAL_AUDITOR, 'audit', PermissionAction.AUDIT);
    await grant(Role.INTERNAL_AUDITOR, 'audit', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'policies', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'rbac', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'marks', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'attendance', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'crm', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'fees', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'students', PermissionAction.VIEW);
    await grant(Role.INTERNAL_AUDITOR, 'marketing', PermissionAction.VIEW, AccessScope.AUDIT_MANDATE);
    await grant(Role.INTERNAL_AUDITOR, 'grc', PermissionAction.VIEW, AccessScope.AUDIT_MANDATE);
    await grant(Role.INTERNAL_AUDITOR, 'reports', PermissionAction.EXPORT, AccessScope.AUDIT_MANDATE);
    await grant(Role.INTERNAL_AUDITOR, 'audit', PermissionAction.EXPORT);

    await grant(Role.ATTENDANCE_OPERATOR, 'attendance', PermissionAction.VIEW);
    await grant(Role.ATTENDANCE_OPERATOR, 'devices', PermissionAction.VIEW);
    await grant(Role.ATTENDANCE_OPERATOR, 'devices', PermissionAction.SUBMIT);
    await grant(Role.STUDENT, 'attendance', PermissionAction.VIEW, AccessScope.INDIVIDUAL);
    await grant(Role.STUDENT, 'attendance', PermissionAction.SUBMIT, AccessScope.INDIVIDUAL);
    await grant(Role.STUDENT, 'marks', PermissionAction.VIEW, AccessScope.INDIVIDUAL);
    await grant(Role.STUDENT, 'fees', PermissionAction.VIEW, AccessScope.INDIVIDUAL);
    await grant(Role.PARENT, 'attendance', PermissionAction.VIEW, AccessScope.LINKED_INDIVIDUAL);
    await grant(Role.PARENT, 'marks', PermissionAction.VIEW, AccessScope.LINKED_INDIVIDUAL);
return roleDefMap.get(Role.INSTITUTION_SUPER_ADMIN)!;}
