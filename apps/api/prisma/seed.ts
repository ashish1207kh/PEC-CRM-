import {
  AccessScope,
  EnquiryStage,
  MarksState,
  PermissionAction,
  PolicyStatus,
  PrismaClient,
  Role,
} from '@prisma/client';
import * as argon2 from 'argon2';

const prisma = new PrismaClient();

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

async function seedCollege(
  code: string,
  name: string,
  domain: string,
  fullDataset: boolean,
  passwordHash: string,
) {
  const isPec = code === 'PEC01';
  const instProfile = isPec
    ? {
        name,
        tneaCode: '1110',
        subtitle: 'An Autonomous Institution • Affiliated to Anna University, Chennai',
        accreditation: 'AICTE Approved • NAAC A+ • NBA Accredited',
        address: 'Poonamallee - Tiruvallur Road, Aranvayal Kuppam Village, Aranvayal Post, Tiruvallur - 602025',
        phone: '044-27620331 / +91-9585504013',
        email: 'admissions@prathyusha.edu.in',
        website: 'https://prathyusha.edu.in',
      }
    : {
        name,
        tneaCode: '2020',
        subtitle: 'Affiliated Engineering Institution',
        accreditation: 'AICTE Approved',
        address: 'Tambaram Campus, Chennai - 600045',
        phone: '044-22390000',
        email: 'info@tech02.edu',
        website: 'https://tech02.edu',
      };
  const college = await prisma.institution.upsert({
    where: { code },
    update: instProfile,
    create: { code, ...instProfile },
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_institution_id', ${college.id}, true)`;

    await tx.platformTenant.upsert({
      where: { institutionId: college.id },
      update: {},
      create: { institutionId: college.id, subscriptionTier: 'AUTONOMOUS_ENTERPRISE', maxStudents: 5000, healthStatus: 'HEALTHY' },
    });

    // 1. Seed 28 RoleDefinitions & Permissions
    const roleDefMap = new Map<Role, string>();
    for (const r of ROLE_METADATA) {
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
    await grant(Role.PARENT, 'fees', PermissionAction.VIEW, AccessScope.LINKED_INDIVIDUAL);

    // 2. Seed Users across all 28 Roles (for PEC01) or Admin only (for TECH02)
    const usersSpec: Array<{ email: string; fullName: string; role: Role; secondaryRoles?: Role[]; isActive?: boolean; activationToken?: string }> = fullDataset
      ? [
          { email: `superadmin@${domain}`, fullName: 'Platform Owner (SaaS)', role: Role.PLATFORM_OWNER },
          { email: `admin@${domain}`, fullName: 'Dr. Kavitha Raman (College Super Admin)', role: Role.INSTITUTION_SUPER_ADMIN },
          { email: `management@${domain}`, fullName: 'Shri P. Raja Rao (Management)', role: Role.MANAGEMENT_ADMIN },
          { email: `principal@${domain}`, fullName: 'Dr. P.L.N. Ramesh (Principal)', role: Role.PRINCIPAL },
          { email: `vp@${domain}`, fullName: 'Dr. S. Padmapriya (Vice Principal)', role: Role.VICE_PRINCIPAL },
          { email: `dean@${domain}`, fullName: 'Dr. M. Thiyagarajan (Dean Academics)', role: Role.DEAN },
          { email: `registrar@${domain}`, fullName: 'Prof. R. Subramanian (Registrar)', role: Role.REGISTRAR },
          { email: `adminofficer@${domain}`, fullName: 'K. Muruganandam (Admin Officer)', role: Role.ADMIN_OFFICER },
          { email: `hod@${domain}`, fullName: 'Dr. Meenakshi S (HOD CSE)', role: Role.HOD, secondaryRoles: [Role.FACULTY] },
          { email: `progcoord@${domain}`, fullName: 'Dr. V. Malathi (Programme Coordinator)', role: Role.PROGRAMME_COORDINATOR },
          { email: `faculty@${domain}`, fullName: 'Prof. Arvind Kumar (Faculty)', role: Role.FACULTY },
          { email: `advisor@${domain}`, fullName: 'Prof. Deepa Lakshmi (Class Advisor CSE-A)', role: Role.CLASS_ADVISOR },
          { email: `coe@${domain}`, fullName: 'Dr. R. Balasubramanian (COE)', role: Role.EXAM_CONTROLLER },
          { email: `exam@${domain}`, fullName: 'S. Kartikeyan (Exam Cell Staff)', role: Role.EXAM_CELL_STAFF },
          { email: `admissions@${domain}`, fullName: 'Priya Nair (Admission Officer)', role: Role.ADMISSION_OFFICER },
          { email: `accountsmanager@${domain}`, fullName: 'L. Narayanan (Accounts Manager)', role: Role.ACCOUNTS_MANAGER },
          { email: `accounts@${domain}`, fullName: 'S. Venkat (Accounts Staff)', role: Role.ACCOUNTS_STAFF },
          { email: `librarian@${domain}`, fullName: 'G. Annapoorani (Librarian)', role: Role.LIBRARIAN },
          { email: `warden@${domain}`, fullName: 'T. Senthilkumar (Hostel Warden)', role: Role.HOSTEL_WARDEN },
          { email: `transport@${domain}`, fullName: 'R. Manikandan (Transport Manager)', role: Role.TRANSPORT_MANAGER },
          { email: `mess@${domain}`, fullName: 'M. Selvam (Mess Manager)', role: Role.MESS_MANAGER },
          { email: `placement@${domain}`, fullName: 'V. Karthik (Placement Officer)', role: Role.PLACEMENT_OFFICER },
          { email: `itadmin@${domain}`, fullName: 'D. Praveen (IT Administrator)', role: Role.IT_ADMINISTRATOR },
          { email: `grievance@${domain}`, fullName: 'Dr. K. Anitha (Grievance Officer)', role: Role.GRIEVANCE_OFFICER },
          { email: `auditor@${domain}`, fullName: 'CA R. Srinivasan (Internal Auditor)', role: Role.INTERNAL_AUDITOR },
          { email: `attoperator@${domain}`, fullName: 'B. Vignesh (Attendance Operator)', role: Role.ATTENDANCE_OPERATOR },
          { email: `student@${domain}`, fullName: 'Aarav Krishnan (Student)', role: Role.STUDENT },
          { email: `parent@${domain}`, fullName: 'Krishnan V (Parent)', role: Role.PARENT },
          { email: `marketing@${domain}`, fullName: 'Kavya Natarajan (Digital Marketing)', role: Role.DIGITAL_MARKETING },
          { email: `counsellor@${domain}`, fullName: 'Riya Narayanan (Admission Counsellor)', role: Role.ADMISSION_COUNSELLOR },
          { email: `pending@${domain}`, fullName: 'New Joinee (Pending Activation)', role: Role.FACULTY, isActive: false, activationToken: 'ACTIVATE-PEC-01' },
        ]
      : [{ email: `admin@${domain}`, fullName: `${name} Admin`, role: Role.INSTITUTION_SUPER_ADMIN }];

    const userMap = new Map<string, string>();
    for (const u of usersSpec) {
      const rec = await tx.user.upsert({
        where: { institutionId_email: { institutionId: college.id, email: u.email } },
        update: { role: u.role, secondaryRoles: u.secondaryRoles ?? [] },
        create: {
          institutionId: college.id,
          email: u.email,
          passwordHash,
          fullName: u.fullName,
          role: u.role,
          secondaryRoles: u.secondaryRoles ?? [],
          isActive: u.isActive ?? true,
          activationToken: u.activationToken ?? null,
        },
      });
      userMap.set(u.email, rec.id);

      const primaryRoleId = roleDefMap.get(u.role)!;
      const existingAssign = await tx.userRoleAssignment.findFirst({
        where: { institutionId: college.id, userId: rec.id, roleId: primaryRoleId, revokedAt: null },
      });
      if (!existingAssign) {
        await tx.userRoleAssignment.create({
          data: { institutionId: college.id, userId: rec.id, roleId: primaryRoleId, isPrimary: true },
        });
      }
      for (const secRole of u.secondaryRoles ?? []) {
        const secId = roleDefMap.get(secRole)!;
        const hasSec = await tx.userRoleAssignment.findFirst({
          where: { institutionId: college.id, userId: rec.id, roleId: secId, revokedAt: null },
        });
        if (!hasSec) {
          await tx.userRoleAssignment.create({
            data: { institutionId: college.id, userId: rec.id, roleId: secId, isPrimary: false },
          });
        }
      }
    }

    if (!fullDataset) return;

    // 3. Seed Institutional Policies (Verified R2024 vs Awaiting Confirmation)
    const policies: Array<{
      code: string;
      category: string;
      title: string;
      source: string;
      version: string;
      year: string;
      status: PolicyStatus;
      rules: Record<string, unknown>;
    }> = [
      {
        code: 'POL-ATT-2024',
        category: 'ATTENDANCE',
        title: 'UG R2024 Attendance Eligibility & Relaxation (No OD)',
        source: 'REGULATIONS2024ug.pdf Clauses 10, 14.2.1.4, 17.1.2, Table 12',
        version: 'V2.0 (27 Sep 2024)',
        year: '2024-25 onwards',
        status: PolicyStatus.ACTIVE,
        rules: {
          minAttendancePct: 75,
          odAllowed: false,
          maxMedicalRelaxationPct: 10,
          minWithExemptionPct: 65,
          requiresDccRecommendation: true,
          requiresHoiApproval: true,
          shortageGradeCode: 'SA',
          contributesToCamMarks: false,
          bands: { H_PLUS: 95, H: 85, M: 75, L_BELOW: 75 },
        },
      },
      {
        code: 'POL-ASM-2024',
        category: 'ASSESSMENT',
        title: 'UG R2024 CAM & ESE Component Split',
        source: 'REGULATIONS2024ug.pdf Clause 14.1, Tables 7-9',
        version: 'V2.0 (27 Sep 2024)',
        year: '2024-25 onwards',
        status: PolicyStatus.ACTIVE,
        rules: {
          THEORY: { camWeight: 40, eseWeight: 60, camComponents: { ut1: 2.5, it1: 10, ut2: 2.5, it2: 10, assignment: 15 } },
          INTEGRATED: { camWeight: 50, eseWeight: 50 },
          PRACTICAL: { camWeight: 60, eseWeight: 40, camContinuous: 45, modelPractical: 15 },
        },
      },
      {
        code: 'POL-EXM-2024',
        category: 'EXAMINATION',
        title: 'UG R2024 Passing Minimum, CAM Expiry & Grading Mode',
        source: 'REGULATIONS2024ug.pdf Clauses 11.2.2, 15.1, 16, 17.1',
        version: 'V2.0 (27 Sep 2024)',
        year: '2024-25 onwards',
        status: PolicyStatus.ACTIVE,
        rules: {
          minEsePct: 45,
          minTotalPct: 50,
          camValidAttempts: 3,
          fourthAttemptZeroCam100Ese: true,
          boxCoxMinStrength: 31,
          fixedGrades: { O: 91, 'A+': 81, A: 71, 'B+': 61, B: 56, C: 50, U: 0 },
          revaluationMaxCourses: 5,
          revaluationWindowWorkingDays: 5,
        },
      },
      {
        code: 'POL-PG-2024',
        category: 'PG_REGULATION',
        title: 'PG R2024 (MBA / M.Tech) Evaluation & Passing Rules',
        source: 'REGULATIONS2024pg.pdf (Awaiting PDF Parse & COE Confirmation)',
        version: 'DRAFT',
        year: '2024-25',
        status: PolicyStatus.AWAITING_CONFIRMATION,
        rules: { pendingConfirmation: true, note: 'Confirm PG min ESE % (50% vs 45%) before activation' },
      },
      {
        code: 'POL-HR-2025',
        category: 'FACULTY_HR',
        title: 'Faculty CL / ML / Vacation & Workload Policy',
        source: 'HR-Policy-2025-26.pdf (Awaiting HR Verification)',
        version: 'DRAFT',
        year: '2025-26',
        status: PolicyStatus.AWAITING_CONFIRMATION,
        rules: { pendingConfirmation: true },
      },
      {
        code: 'POL-FEE-001',
        category: 'FINANCE',
        title: 'Fee Schedules, Late Fines & Refund Thresholds',
        source: 'Accounts & Finance Office (To Be Confirmed)',
        version: 'DRAFT',
        year: '2026-27',
        status: PolicyStatus.AWAITING_CONFIRMATION,
        rules: { pendingConfirmation: true },
      },
    ];

    for (const p of policies) {
      const pol = await tx.institutionalPolicy.upsert({
        where: { institutionId_policyCode: { institutionId: college.id, policyCode: p.code } },
        update: { title: p.title, officialSource: p.source, status: p.status },
        create: {
          institutionId: college.id,
          policyCode: p.code,
          category: p.category,
          title: p.title,
          officialSource: p.source,
          sourceVersion: p.version,
          academicYear: p.year,
          status: p.status,
        },
      });
      await tx.policyVersion.upsert({
        where: { institutionId_policyId_versionNumber: { institutionId: college.id, policyId: pol.id, versionNumber: 1 } },
        update: { rulesJson: p.rules as object, status: p.status },
        create: {
          institutionId: college.id,
          policyId: pol.id,
          versionNumber: 1,
          rulesJson: p.rules as object,
          effectiveFrom: new Date('2024-09-27T00:00:00Z'),
          status: p.status,
          createdBy: userMap.get(`principal@${domain}`),
        },
      });
    }

    // 4. Org, Academic Hierarchy & Scopes
    await tx.moduleFlag.upsert({
      where: { institutionId_moduleKey: { institutionId: college.id, moduleKey: 'CSE_PILOT_ATTENDANCE' } },
      update: {},
      create: { institutionId: college.id, moduleKey: 'CSE_PILOT_ATTENDANCE', enabled: true },
    });
    await tx.moduleFlag.upsert({
      where: { institutionId_moduleKey: { institutionId: college.id, moduleKey: 'CSE_PILOT_AI_MARKS' } },
      update: {},
      create: { institutionId: college.id, moduleKey: 'CSE_PILOT_AI_MARKS', enabled: true },
    });

    const campus = await tx.campus.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'MAIN' } },
      update: {},
      create: { institutionId: college.id, name: 'Aranvayalkuppam Main Campus', code: 'MAIN' },
    });

    const deptCse = await tx.department.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'CSE' } },
      update: {},
      create: { institutionId: college.id, campusId: campus.id, name: 'Computer Science & Engineering', code: 'CSE', hodUserId: userMap.get(`hod@${domain}`) },
    });
    const extraDepts: Array<{ code: string; name: string; progCode?: string; progName?: string; degree?: string }> = [
      { code: 'AIDS', name: 'Artificial Intelligence & Data Science', progCode: 'BTECH-AIDS', progName: 'B.Tech. AI & Data Science', degree: 'UG' },
      { code: 'AIML', name: 'CSE (Artificial Intelligence & Machine Learning)', progCode: 'BE-AIML', progName: 'B.E. CSE (AI & Machine Learning)', degree: 'UG' },
      { code: 'ECE', name: 'Electronics & Communication Engineering', progCode: 'BE-ECE', progName: 'B.E. Electronics & Communication Engineering', degree: 'UG' },
      { code: 'IT', name: 'Information Technology', progCode: 'BTECH-IT', progName: 'B.Tech. Information Technology', degree: 'UG' },
      { code: 'CSBS', name: 'Computer Science & Business Systems', progCode: 'BTECH-CSBS', progName: 'B.Tech. CSBS (TCS)', degree: 'UG' },
      { code: 'CSCS', name: 'CSE (Cyber Security)', progCode: 'BE-CSCS', progName: 'B.E. CSE (Cyber Security)', degree: 'UG' },
      { code: 'BT', name: 'Bio-Technology', progCode: 'BTECH-BT', progName: 'B.Tech. Bio-Technology', degree: 'UG' },
      { code: 'EEE', name: 'Electrical & Electronics Engineering', progCode: 'BE-EEE', progName: 'B.E. Electrical & Electronics Engineering', degree: 'UG' },
      { code: 'MECH', name: 'Mechanical Engineering', progCode: 'BE-MECH', progName: 'B.E. Mechanical Engineering', degree: 'UG' },
      { code: 'SH', name: 'Sciences & Humanities' },
      { code: 'MBA', name: 'Management Studies', progCode: 'MBA-FT', progName: 'MBA Master of Business Administration', degree: 'PG' },
    ];
    for (const d of extraDepts) {
      const dept = await tx.department.upsert({
        where: { institutionId_code: { institutionId: college.id, code: d.code } },
        update: {},
        create: { institutionId: college.id, campusId: campus.id, name: d.name, code: d.code },
      });
      if (d.progCode && d.progName) {
        await tx.programme.upsert({
          where: { institutionId_code: { institutionId: college.id, code: d.progCode } },
          update: {},
          create: { institutionId: college.id, departmentId: dept.id, name: d.progName, code: d.progCode, degreeLevel: d.degree ?? 'UG' },
        });
      }
    }

    const progUg = await tx.programme.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE-UG' } },
      update: {},
      create: { institutionId: college.id, departmentId: deptCse.id, name: 'B.E. Computer Science & Engineering', code: 'BE-CSE-UG', degreeLevel: 'UG' },
    });

    const course = await tx.course.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE' } },
      update: { programmeId: progUg.id },
      create: { institutionId: college.id, departmentId: deptCse.id, programmeId: progUg.id, name: 'B.E. CSE', code: 'BE-CSE', durationYears: 4 },
    });

    const reg = await tx.regulation.upsert({
      where: { institutionId_name: { institutionId: college.id, name: 'R2024' } },
      update: {},
      create: { institutionId: college.id, name: 'R2024', year: 2024 },
    });

    const ay = await tx.academicYear.upsert({
      where: { institutionId_name: { institutionId: college.id, name: '2026-27' } },
      update: { isCurrent: true },
      create: { institutionId: college.id, name: '2026-27', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true },
    });
    for (let s = 1; s <= 8; s++) {
      await tx.semester.upsert({
        where: { institutionId_academicYearId_number: { institutionId: college.id, academicYearId: ay.id, number: s } },
        update: {},
        create: { institutionId: college.id, academicYearId: ay.id, number: s },
      });
    }

    const existingBatch = await tx.batch.findFirst({ where: { institutionId: college.id, courseId: course.id } });
    const batch = existingBatch ?? await tx.batch.create({
      data: { institutionId: college.id, courseId: course.id, regulationId: reg.id, startYear: 2024, endYear: 2028 },
    });

    const section = await tx.section.upsert({
      where: { institutionId_batchId_name: { institutionId: college.id, batchId: batch.id, name: 'CSE-A' } },
      update: { classAdvisorId: userMap.get(`advisor@${domain}`) },
      create: { institutionId: college.id, batchId: batch.id, name: 'CSE-A', classAdvisorId: userMap.get(`advisor@${domain}`) },
    });

    const subject = await tx.subject.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'CS3451' } },
      update: {},
      create: { institutionId: college.id, departmentId: deptCse.id, code: 'CS3451', name: 'Introduction to Operating Systems', credits: 4, courseType: 'THEORY', semesterNo: 4 },
    });

    await tx.facultyAllocation.upsert({
      where: { institutionId_facultyUserId_subjectId_sectionId: { institutionId: college.id, facultyUserId: userMap.get(`faculty@${domain}`)!, subjectId: subject.id, sectionId: section.id } },
      update: {},
      create: { institutionId: college.id, facultyUserId: userMap.get(`faculty@${domain}`)!, subjectId: subject.id, sectionId: section.id },
    });

    // Teaching HOD also has subject allocation when switching into the Faculty workspace
    if (userMap.has(`hod@${domain}`)) {
      await tx.facultyAllocation.upsert({
        where: { institutionId_facultyUserId_subjectId_sectionId: { institutionId: college.id, facultyUserId: userMap.get(`hod@${domain}`)!, subjectId: subject.id, sectionId: section.id } },
        update: {},
        create: { institutionId: college.id, facultyUserId: userMap.get(`hod@${domain}`)!, subjectId: subject.id, sectionId: section.id },
      });
    }

    // Assign department scope to HOD
    await tx.userScopeAssignment.upsert({
      where: { institutionId_userId_roleCode_scope_targetId: { institutionId: college.id, userId: userMap.get(`hod@${domain}`)!, roleCode: Role.HOD, scope: AccessScope.DEPARTMENT, targetId: deptCse.id } },
      update: {},
      create: { institutionId: college.id, userId: userMap.get(`hod@${domain}`)!, roleCode: Role.HOD, scope: AccessScope.DEPARTMENT, targetId: deptCse.id, label: 'CSE Department' },
    });

    const student = await tx.student.upsert({
      where: { institutionId_registerNumber: { institutionId: college.id, registerNumber: '111423104001' } },
      update: {},
      create: {
        institutionId: college.id,
        userId: userMap.get(`student@${domain}`),
        sectionId: section.id,
        registerNumber: '111423104001',
        fullName: 'Aarav Krishnan',
        email: `student@${domain}`,
        phone: '+91-9840011001',
      },
    });

    for (let i = 2; i <= 12; i++) {
      const regNo = `1114231040${String(i).padStart(2, '0')}`;
      await tx.student.upsert({
        where: { institutionId_registerNumber: { institutionId: college.id, registerNumber: regNo } },
        update: {},
        create: { institutionId: college.id, sectionId: section.id, registerNumber: regNo, fullName: `Student ${i} CSE-A`, email: `student${i}@${domain}` },
      });
    }

    const parent = await tx.parent.upsert({
      where: { institutionId_userId: { institutionId: college.id, userId: userMap.get(`parent@${domain}`)! } },
      update: {},
      create: { institutionId: college.id, userId: userMap.get(`parent@${domain}`)!, fullName: 'Krishnan V', phone: '+91-9840011000' },
    });

    await tx.studentParent.upsert({
      where: { institutionId_parentId_studentId: { institutionId: college.id, parentId: parent.id, studentId: student.id } },
      update: { verified: true },
      create: { institutionId: college.id, parentId: parent.id, studentId: student.id, relationship: 'FATHER', verified: true, verifiedBy: userMap.get(`admin@${domain}`) },
    });

    // 5. Marks Template, Assessments, Devices & Campus Operations Seed
    await tx.marksTemplate.upsert({
      where: { institutionId_templateCode: { institutionId: college.id, templateCode: 'PEC-TMPL-2024-V1' } },
      update: {},
      create: {
        institutionId: college.id,
        templateCode: 'PEC-TMPL-2024-V1',
        title: 'Prathyusha Autonomous Internal / ESE Standard Boxed Sheet (12-digit RegNo + 3-digit Marks)',
        schemaJson: { regDigits: 12, markDigits: 3, maxMarks: 100, fiducials: 4 },
      },
    });

    await tx.attendanceDevice.upsert({
      where: { institutionId_deviceCode: { institutionId: college.id, deviceCode: 'RFID-MAIN-01' } },
      update: {},
      create: { institutionId: college.id, deviceCode: 'RFID-MAIN-01', deviceType: 'RFID', location: 'Main Block CSE Wing', status: 'ONLINE' },
    });
    await tx.attendanceDevice.upsert({
      where: { institutionId_deviceCode: { institutionId: college.id, deviceCode: 'BIO-CSE-01' } },
      update: {},
      create: { institutionId: college.id, deviceCode: 'BIO-CSE-01', deviceType: 'BIOMETRIC', location: 'CS3451 Lab 2', status: 'ONLINE' },
    });

    if ((await tx.assessment.count({ where: { institutionId: college.id } })) === 0) {
      const assessment = await tx.assessment.create({
        data: { institutionId: college.id, subjectId: subject.id, name: 'Internal Test 1 (R2024 Theory)', courseType: 'THEORY', maxMarks: 100, weightage: 40 },
      });
      await tx.markEntry.create({
        data: { institutionId: college.id, assessmentId: assessment.id, studentId: student.id, camScore: 36, eseScore: 52, score: 88, state: MarksState.PUBLISHED, version: 1 },
      });
    }

    if ((await tx.admissionEnquiry.count({ where: { institutionId: college.id } })) === 0) {
      await tx.admissionEnquiry.createMany({
        data: [
          {
            institutionId: college.id,
            applicantName: 'Divya Ramesh',
            email: 'divya.r@example.com',
            phone: '9840100001',
            source: 'TNEA Counselling (Code 1110)',
            quota: 'TNEA Counselling',
            courseInterest: 'B.E. Computer Science & Engineering',
            cutoffScore: 189.5,
            twelfthPct: 95.4,
            tneaRegNo: 'TNEA-2026-441209',
            city: 'Chennai',
            notes: 'Interested in Honours AI track under R2024.',
            stage: EnquiryStage.NEW,
            counsellorId: userMap.get(`admissions@${domain}`),
          },
          {
            institutionId: college.id,
            applicantName: 'Karthik Subramanian',
            email: 'karthik.s@example.com',
            phone: '9840100002',
            source: 'Campus Walk-in',
            quota: 'Management Quota',
            courseInterest: 'B.Tech. AI & Data Science',
            cutoffScore: 181.0,
            twelfthPct: 91.8,
            city: 'Thiruvallur',
            notes: 'Visited AI & Robotics Lab with parents; requested hostel info.',
            stage: EnquiryStage.CONTACTED,
            counsellorId: userMap.get(`admissions@${domain}`),
          },
          {
            institutionId: college.id,
            applicantName: 'Nandhini Venkatesh',
            email: 'nandhini.v@example.com',
            phone: '9840100003',
            source: 'PEC Website',
            quota: 'TNEA Counselling',
            courseInterest: 'B.E. Electronics & Communication Engineering',
            cutoffScore: 176.5,
            twelfthPct: 89.2,
            tneaRegNo: 'TNEA-2026-508312',
            city: 'Kanchipuram',
            notes: 'Campus tour scheduled this Saturday morning.',
            stage: EnquiryStage.VISIT,
            counsellorId: userMap.get(`admissions@${domain}`),
          },
          {
            institutionId: college.id,
            applicantName: 'Rohan Balaji',
            email: 'rohan.b@example.com',
            phone: '9840100004',
            source: 'TANCET / MBA Portal',
            quota: 'CEETA-PG / TANCET',
            courseInterest: 'MBA Master of Business Administration',
            twelfthPct: 84.5,
            city: 'Avadi',
            notes: 'Uploaded UG consolidated marksheet & TANCET scorecard.',
            stage: EnquiryStage.APPLIED,
            counsellorId: userMap.get(`admissions@${domain}`),
          },
        ],
      });
    }

    // Seed Digital Marketing Campaigns & Spend (Section 6 & 6A)
    let tneaCampaign = await tx.marketingCampaign.findFirst({ where: { institutionId: college.id, code: 'PEC-TNEA-2026' } });
    if (!tneaCampaign && userMap.has(`marketing@${domain}`)) {
      tneaCampaign = await tx.marketingCampaign.create({
        data: {
          institutionId: college.id,
          code: 'PEC-TNEA-2026',
          name: 'TNEA Counselling Outreach 2026',
          channel: 'Education Portal',
          sourceTag: 'TNEA Counselling (Code 1110)',
          utmCampaign: 'tnea_2026_cse',
          programmeInterest: 'B.E. Computer Science & Engineering',
          intakeYear: '2026-27',
          budgetPaise: 12000000,
          status: 'ACTIVE',
          createdBy: userMap.get(`marketing@${domain}`)!,
        },
      });
      await tx.marketingCampaign.create({
        data: {
          institutionId: college.id,
          code: 'PEC-CAMPUS-OPEN-2026',
          name: 'Aranvayal Campus Open House & Lab Tour',
          channel: 'School Outreach',
          sourceTag: 'Campus Walk-in',
          utmCampaign: 'open_house_2026',
          programmeInterest: 'B.Tech. AI & Data Science',
          intakeYear: '2026-27',
          budgetPaise: 5500000,
          status: 'ACTIVE',
          createdBy: userMap.get(`marketing@${domain}`)!,
        },
      });
      await tx.campaignSpendEntry.create({
        data: {
          institutionId: college.id,
          campaignId: tneaCampaign.id,
          spendDate: new Date('2026-06-15'),
          amountPaise: 4200000,
          currency: 'INR',
          notes: 'Statewide TNEA counselling brochure & local school seminars',
          recordedBy: userMap.get(`marketing@${domain}`)!,
        },
      });
    }

    // Assign first 2 seeded enquiries explicitly to Admission Counsellor while leaving others unassigned
    if ((await tx.enquiryAssignment.count({ where: { institutionId: college.id } })) === 0 && userMap.has(`counsellor@${domain}`)) {
      const enqs = await tx.admissionEnquiry.findMany({ where: { institutionId: college.id }, orderBy: { createdAt: 'asc' }, take: 2 });
      const admOfficerId = userMap.get(`admissions@${domain}`)!;
      const counsId = userMap.get(`counsellor@${domain}`)!;
      for (const e of enqs) {
        await tx.admissionEnquiry.update({
          where: { id: e.id },
          data: {
            counsellorId: counsId,
            ...(tneaCampaign ? { campaignId: tneaCampaign.id, utmCampaign: 'tnea_2026_cse', intakeYear: '2026-27' } : {}),
            followUpAt: new Date(Date.now() + 2 * 60 * 60 * 1000),
          },
        });
        await tx.enquiryAssignment.create({
          data: { institutionId: college.id, enquiryId: e.id, counsellorUserId: counsId, assignedBy: admOfficerId, active: true, reason: 'Initial counselling allocation' },
        });
        await tx.enquiryActivity.create({
          data: { institutionId: college.id, enquiryId: e.id, actorId: counsId, activityType: 'FOLLOW_UP', summary: 'Scheduled introductory call with student & parent on R2024 curriculum.', followUpAt: new Date(Date.now() + 2 * 60 * 60 * 1000) },
        });
      }
    }

    // Seed Section 9 GRC Controls, Risks, Obligations, Findings, Access Review & Security Incident
    if ((await tx.grcControl.count({ where: { institutionId: college.id } })) === 0) {
      const adminId = userMap.get(`admin@${domain}`)!;
      const auditorId = userMap.get(`auditor@${domain}`)!;
      const itAdminId = userMap.get(`itadmin@${domain}`)!;
      const ctrl1 = await tx.grcControl.create({
        data: {
          institutionId: college.id,
          code: 'CTRL-TENANT-RLS-01',
          objective: 'Enforce strict cross-tenant isolation via PostgreSQL FORCE ROW LEVEL SECURITY and transaction-local tenant context.',
          csfFunction: 'PROTECT',
          systemName: 'PostgreSQL 16 + NestJS API',
          ownerRole: 'INSTITUTION_SUPER_ADMIN',
          operatorRole: 'IT_ADMINISTRATOR',
          reviewerRole: 'INTERNAL_AUDITOR',
          frequency: 'DAILY',
          procedureText: 'Verify campusone_app has no bypassrls privilege and run automated PEC01/TECH02 isolation suite.',
          isLegalObligation: true,
          status: 'ACTIVE',
          nextDueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });
      await tx.grcControl.createMany({
        data: [
          {
            institutionId: college.id,
            code: 'CTRL-MARKS-PUBLISH-02',
            objective: 'Prevent confidential draft or reopened marks disclosure; enforce COE human sign-off before Student/Parent visibility.',
            csfFunction: 'PROTECT',
            systemName: 'Examinations & AI Marksheet Pipeline',
            ownerRole: 'EXAM_CONTROLLER',
            operatorRole: 'FACULTY',
            reviewerRole: 'PRINCIPAL',
            frequency: 'WEEKLY',
            procedureText: 'Verify AI extractions require human review and MarksState reaches PUBLISHED strictly through COE approval.',
            isLegalObligation: true,
            status: 'ACTIVE',
          },
          {
            institutionId: college.id,
            code: 'CTRL-BACKUP-RESTORE-03',
            objective: 'Verify restorable backups of PostgreSQL and MinIO object storage without exposing student or marks PII.',
            csfFunction: 'RECOVER',
            systemName: 'Infrastructure & Backup Staging',
            ownerRole: 'IT_ADMINISTRATOR',
            operatorRole: 'IT_ADMINISTRATOR',
            reviewerRole: 'INSTITUTION_SUPER_ADMIN',
            frequency: 'QUARTERLY',
            procedureText: 'Perform isolated staging restore verification and record observed RTO/RPO.',
            isLegalObligation: false,
            status: 'ACTIVE',
          },
        ],
      });
      await tx.grcControlTest.create({
        data: { institutionId: college.id, controlId: ctrl1.id, testedBy: itAdminId, reviewerId: auditorId, result: 'PASS', evidenceRef: 'vitest://campusone.spec.ts#rls-isolation' },
      });
      const risk1 = await tx.grcRisk.create({
        data: {
          institutionId: college.id,
          code: 'RISK-CROSS-TENANT-01',
          asset: 'Student & Financial Records',
          scenario: 'Cross-institution record leakage via shared DB connection pool',
          affectedPeople: 'Students, Parents, Staff',
          likelihood: 1,
          impact: 5,
          inherentScore: 5,
          existingControls: 'PostgreSQL FORCE RLS + non-owner campusone_app + per-transaction set_config',
          residualScore: 2,
          treatment: 'MITIGATE',
          ownerUserId: adminId,
          status: 'MITIGATED',
        },
      });
      await tx.grcRisk.createMany({
        data: [
          { institutionId: college.id, code: 'RISK-MARKS-LEAK-02', asset: 'Unpublished Exam Marks', scenario: 'Premature release of draft or AI-extracted marks to students/parents', affectedPeople: 'Students, Faculty, COE', likelihood: 2, impact: 5, inherentScore: 10, existingControls: '4-step marks state machine + COE publish gate', residualScore: 3, treatment: 'MITIGATE', ownerUserId: userMap.get(`coe@${domain}`), status: 'MITIGATED' },
          { institutionId: college.id, code: 'RISK-MKT-OVERCOLLECT-03', asset: 'Admissions Leads', scenario: 'Marketing accesses personal contact PII or unconsented outreach', affectedPeople: 'Prospective Applicants', likelihood: 3, impact: 4, inherentScore: 12, existingControls: 'Role boundary + aggregate-only suppression + opt-out flag', residualScore: 4, treatment: 'MITIGATE', status: 'OPEN' },
          { institutionId: college.id, code: 'RISK-RESTORE-FAIL-04', asset: 'Campus ERP & MinIO', scenario: 'Unsuccessful backup restoration during campus server outage', affectedPeople: 'Entire Campus', likelihood: 2, impact: 5, inherentScore: 10, existingControls: 'Local recovery playbook (quarterly drill pending sign-off)', residualScore: 6, treatment: 'MITIGATE', status: 'UNASSESSED' },
        ],
      });
      await tx.grcObligation.createMany({
        data: [
          { institutionId: college.id, code: 'OBL-DPDP-MINOR-01', title: 'Verifiable guardian consent for minor accounts & data correction workflow', source: 'India Digital Personal Data Protection Framework (Example — counsel review)', applicability: 'PENDING_REVIEW', reviewerRole: 'PRINCIPAL', controlCode: 'CTRL-TENANT-RLS-01' },
          { institutionId: college.id, code: 'OBL-ANNA-R2024-02', title: 'Minimum 75% attendance & 3-attempt CAM expiry enforcement before ESE results', source: 'Anna University / PEC Autonomous R2024 V2.0', applicability: 'APPLICABLE', reviewerRole: 'EXAM_CONTROLLER', controlCode: 'CTRL-MARKS-PUBLISH-02' },
        ],
      });
      await tx.grcFinding.create({
        data: { institutionId: college.id, code: 'FND-BACKUP-DRILL-01', title: 'Complete documented quarterly staging PostgreSQL + MinIO restore drill evidence', riskId: risk1.id, controlId: ctrl1.id, ownerUserId: itAdminId, status: 'ASSIGNED', remediationPlan: 'Run isolated staging restore drill and attach SHA-256 verification log.' },
      });
      const camp = await tx.accessReviewCampaign.create({
        data: { institutionId: college.id, title: 'Q4 Privileged Role & Scope Recertification', scopeType: 'PRIVILEGED', status: 'IN_PROGRESS', dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), createdBy: adminId },
      });
      await tx.accessReviewItem.create({
        data: { institutionId: college.id, campaignId: camp.id, subjectUserId: userMap.get(`hod@${domain}`)!, roleCode: 'HOD', snapshotJson: { email: `hod@${domain}`, secondaryRoles: ['FACULTY'], departmentScope: 'CSE' }, decision: 'PENDING' },
      });
      await tx.securityIncident.create({
        data: { institutionId: college.id, code: 'INC-2026-DRILL-01', title: 'Tabletop Playbook: Simulated Bulk Export Attempt Denied by Policy Engine', severity: 'LOW', category: 'ACCESS_ANOMALY', status: 'RESOLVED', ownerUserId: itAdminId, timelineJson: [{ at: new Date().toISOString(), note: 'Automated RBAC/ABAC policy engine denied export and logged AuditOutbox event.' }] },
      });
      await tx.patchRecord.create({
        data: { institutionId: college.id, packageName: 'next / @nestjs/core / prisma / opencv', currentVersion: 'Pinned in pnpm-lock & requirements.txt', targetVersion: 'Up to date (offline review baseline)', advisorySource: 'Campus Local Security Review', status: 'APPLIED', operatorId: itAdminId, notes: 'Verify checksums for disconnected LAN bundle before rollout.' },
      });
    }

    if ((await tx.changeRequest.count({ where: { institutionId: college.id } })) === 0) {
      await tx.changeRequest.createMany({
        data: [
          {
            institutionId: college.id,
            requesterId: userMap.get(`student@${domain}`)!,
            requesterRole: Role.STUDENT,
            requestType: 'DATA_CORRECTION',
            targetRole: Role.HOD,
            targetEntity: 'Student',
            targetEntityId: student.id,
            title: 'Update Student Contact Phone Number',
            description: 'Requesting update of personal mobile number in Student Profile after SIM change.',
            proposedPatchJson: { phone: '+91-9840011999' },
            status: 'PENDING',
          },
          {
            institutionId: college.id,
            requesterId: userMap.get(`faculty@${domain}`)!,
            requesterRole: Role.FACULTY,
            requestType: 'ACCESS_PERMISSION',
            targetRole: Role.INSTITUTION_SUPER_ADMIN,
            targetEntity: 'UserRole',
            targetEntityId: userMap.get(`faculty@${domain}`)!,
            title: 'Temporary Class Advisor Access for CS3451 Lab Substitute',
            description: 'Requesting 7-day temporary CLASS_ADVISOR role delegation during Dr. Kumar medical leave.',
            proposedPatchJson: { roleCode: 'CLASS_ADVISOR', validDays: 7 },
            status: 'PENDING',
          },
        ],
      });
    }

    if ((await tx.feeInvoice.count({ where: { institutionId: college.id } })) === 0) {
      await tx.feeInvoice.createMany({
        data: [
          { institutionId: college.id, studentId: student.id, title: 'Semester IV Tuition Fee (Example, to be confirmed)', amountPaise: 4500000, paidPaise: 4500000, status: 'PAID', receiptNo: `RCP-${code}-0001`, paidAt: new Date() },
          { institutionId: college.id, studentId: student.id, title: 'Autonomous Exam & Lab Fee (Example, to be confirmed)', amountPaise: 350000, paidPaise: 0, status: 'PENDING' },
        ],
      });
    }

    if ((await tx.libraryBook.count({ where: { institutionId: college.id } })) === 0) {
      await tx.libraryBook.create({
        data: { institutionId: college.id, isbn: '978-1119800361', title: 'Operating System Concepts (Silberschatz)', author: 'Abraham Silberschatz', totalCopies: 12, availCopies: 11 },
      });
    }

    if ((await tx.transportRoute.count({ where: { institutionId: college.id } })) === 0) {
      await tx.transportRoute.create({
        data: { institutionId: college.id, routeCode: 'R-07-ANNA', origin: 'Anna Nagar West -> Thiruvallur Campus', vehicleNo: 'TN-20-PEC-107', capacity: 55, feePaise: 2400000 },
      });
    }

    if ((await tx.placementDrive.count({ where: { institutionId: college.id } })) === 0) {
      await tx.placementDrive.create({
        data: { institutionId: college.id, companyName: 'Zoho Corporation', roleTitle: 'Software Developer', minCgpa: 7.5, maxArrears: 0, driveDate: new Date('2026-09-15T09:00:00Z') },
      });
    }

    if ((await tx.messMenu.count({ where: { institutionId: college.id } })) === 0) {
      await tx.messMenu.create({
        data: { institutionId: college.id, dayOfWeek: 1, mealType: 'LUNCH', items: 'Steamed Rice, Sambar, Poriyal, Rasam, Curd, Appalam' },
      });
    }

    if ((await tx.notification.count({ where: { institutionId: college.id } })) === 0) {
      await tx.notification.create({
        data: {
          institutionId: college.id,
          userId: userMap.get(`student@${domain}`)!,
          title: 'R2024 Internal Test 1 Results Published',
          body: 'Your CS3451 Internal Test 1 marks (88/100) are published under Autonomous R2024.',
        },
      });
    }
  }, { timeout: 60000, maxWait: 10000 });
}

async function main() {
  const passwordHash = await argon2.hash('CampusOne@123', { type: argon2.argon2id });
  await seedCollege('PEC01', 'Prathyusha Engineering College, Chennai', 'prathyusha.edu', true, passwordHash);
  await seedCollege('TECH02', 'Tech Institute of Science', 'tech02.edu', false, passwordHash);
  console.log('Seeded PEC01 (28 roles, R2024 policies, full ops) and TECH02');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
