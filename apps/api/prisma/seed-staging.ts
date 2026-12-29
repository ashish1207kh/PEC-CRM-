import {
  AccessScope,
  AttendanceStatus,
  EnquiryStage,
  MarksState,
  PermissionAction,
  PolicyStatus,
  PrismaClient,
  Role,
  SessionState,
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
  { code: Role.DIGITAL_MARKETING, name: 'Digital Marketing', desc: 'Campaign catalogue, spend tracking and aggregate funnel reports (no applicant contacts)', privileged: false },
  { code: Role.ADMISSION_COUNSELLOR, name: 'Admission Counsellor', desc: 'Assigned leads, follow-ups, visits, counselling notes and verification handoff', privileged: false },
];

const CORE_MODULES = [
  'rbac', 'policies', 'setup', 'crm', 'marketing', 'grc', 'reports', 'people', 'students',
  'timetable', 'attendance', 'marks', 'results', 'fees', 'complaints', 'mess', 'hostel',
  'transport', 'library', 'placement', 'certificates', 'audit', 'devices', 'platform',
];

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Akash', 'Ananya', 'Arjun', 'Deepak', 'Divya', 'Gokul', 'Harini', 'Karthik',
  'Kavya', 'Keerthana', 'Madhav', 'Meera', 'Nandhini', 'Nikhil', 'Pooja', 'Pranav', 'Priya', 'Rahul',
  'Rohan', 'Roshni', 'Sanjay', 'Shreya', 'Siddharth', 'Sneha', 'Surya', 'Swathi', 'Varun', 'Vikram',
];

const LAST_NAMES = [
  'Krishnan', 'Subramanian', 'Natarajan', 'Venkatesh', 'Balaji', 'Raman', 'Sundaram', 'Murugan',
  'Narayanan', 'Ramesh', 'Srinivasan', 'Raghavan', 'Prakash', 'Kumar', 'Selvam',
];

function syntheticName(idx: number): string {
  return `${FIRST_NAMES[idx % FIRST_NAMES.length]} ${LAST_NAMES[Math.floor(idx / FIRST_NAMES.length) % LAST_NAMES.length]}`;
}

async function seedStagingCollege(
  code: string,
  name: string,
  domain: string,
  fullDataset: boolean,
  passwordHash: string,
) {
  const college = await prisma.institution.upsert({
    where: { code },
    update: {
      name,
      tneaCode: fullDataset ? '1199' : '2299',
      subtitle: 'Staging Sandbox • Affiliated to Anna University, Chennai',
      accreditation: 'AICTE Approved • Staging QA Environment',
      address: 'Synthetic Staging Campus, Tiruvallur - 602025',
      phone: '044-00000000',
      email: `admissions@${domain}`,
      website: 'https://campusone.staging.local',
      isActive: true,
    },
    create: {
      code,
      name,
      tneaCode: fullDataset ? '1199' : '2299',
      subtitle: 'Staging Sandbox • Affiliated to Anna University, Chennai',
      accreditation: 'AICTE Approved • Staging QA Environment',
      address: 'Synthetic Staging Campus, Tiruvallur - 602025',
      phone: '044-00000000',
      email: `admissions@${domain}`,
      website: 'https://campusone.staging.local',
      isActive: true,
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_institution_id', ${college.id}, true)`;

    await tx.platformTenant.upsert({
      where: { institutionId: college.id },
      update: { maxStudents: 5000, healthStatus: 'HEALTHY' },
      create: {
        institutionId: college.id,
        subscriptionTier: 'AUTONOMOUS_ENTERPRISE',
        maxStudents: 5000,
        healthStatus: 'HEALTHY',
      },
    });

    // 1. Seed 30 Roles & Permissions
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

    await grant(Role.PLATFORM_OWNER, 'platform', PermissionAction.VIEW);
    await grant(Role.PLATFORM_OWNER, 'platform', PermissionAction.CONFIGURE);
    await grant(Role.PLATFORM_OWNER, 'audit', PermissionAction.VIEW);

    for (const act of seedActions) {
      for (const m of ['rbac', 'policies', 'setup', 'people', 'students', 'marks', 'attendance', 'crm', 'fees', 'grc']) {
        await grant(Role.INSTITUTION_SUPER_ADMIN, m, act);
      }
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'reports', PermissionAction.EXPORT);
      await grant(Role.INSTITUTION_SUPER_ADMIN, 'audit', PermissionAction.VIEW);
    }

    for (const m of ['audit', 'fees', 'crm', 'marketing', 'grc', 'results']) {
      await grant(Role.MANAGEMENT_ADMIN, m, PermissionAction.VIEW);
    }
    await grant(Role.MANAGEMENT_ADMIN, 'reports', PermissionAction.EXPORT);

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

    for (const m of ['audit', 'policies', 'rbac', 'marks', 'attendance', 'crm', 'fees', 'students']) {
      await grant(Role.INTERNAL_AUDITOR, m, PermissionAction.VIEW);
    }
    await grant(Role.INTERNAL_AUDITOR, 'audit', PermissionAction.AUDIT);
    await grant(Role.INTERNAL_AUDITOR, 'audit', PermissionAction.EXPORT);
    await grant(Role.INTERNAL_AUDITOR, 'marketing', PermissionAction.VIEW, AccessScope.AUDIT_MANDATE);
    await grant(Role.INTERNAL_AUDITOR, 'grc', PermissionAction.VIEW, AccessScope.AUDIT_MANDATE);
    await grant(Role.INTERNAL_AUDITOR, 'reports', PermissionAction.EXPORT, AccessScope.AUDIT_MANDATE);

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

    // 2. Seed Users across 30 Roles
    const usersSpec: Array<{ email: string; fullName: string; role: Role; secondaryRoles?: Role[] }> = fullDataset
      ? [
          { email: `superadmin@${domain}`, fullName: 'Platform Owner (Staging)', role: Role.PLATFORM_OWNER },
          { email: `admin@${domain}`, fullName: 'Dr. Kavitha Raman (Staging Admin)', role: Role.INSTITUTION_SUPER_ADMIN },
          { email: `management@${domain}`, fullName: 'Shri P. Raja Rao (Staging Management)', role: Role.MANAGEMENT_ADMIN },
          { email: `principal@${domain}`, fullName: 'Dr. P.L.N. Ramesh (Staging Principal)', role: Role.PRINCIPAL },
          { email: `vp@${domain}`, fullName: 'Dr. S. Padmapriya (Staging VP)', role: Role.VICE_PRINCIPAL },
          { email: `dean@${domain}`, fullName: 'Dr. M. Thiyagarajan (Staging Dean)', role: Role.DEAN },
          { email: `registrar@${domain}`, fullName: 'Prof. R. Subramanian (Staging Registrar)', role: Role.REGISTRAR },
          { email: `adminofficer@${domain}`, fullName: 'K. Muruganandam (Admin Officer)', role: Role.ADMIN_OFFICER },
          { email: `hod@${domain}`, fullName: 'Dr. Meenakshi S (HOD CSE)', role: Role.HOD, secondaryRoles: [Role.FACULTY] },
          { email: `progcoord@${domain}`, fullName: 'Dr. V. Malathi (Prog Coordinator)', role: Role.PROGRAMME_COORDINATOR },
          { email: `faculty@${domain}`, fullName: 'Prof. Arvind Kumar (Staging Faculty)', role: Role.FACULTY },
          { email: `advisor@${domain}`, fullName: 'Prof. Deepa Lakshmi (Class Advisor)', role: Role.CLASS_ADVISOR },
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
          { email: `student@${domain}`, fullName: 'Aarav Krishnan (Staging Student)', role: Role.STUDENT },
          { email: `parent@${domain}`, fullName: 'Krishnan V (Staging Parent)', role: Role.PARENT },
          { email: `marketing@${domain}`, fullName: 'Kavya Natarajan (Digital Marketing)', role: Role.DIGITAL_MARKETING },
          { email: `counsellor@${domain}`, fullName: 'Riya Narayanan (Admission Counsellor)', role: Role.ADMISSION_COUNSELLOR },
        ]
      : [
          { email: `admin@${domain}`, fullName: `${name} Super Admin`, role: Role.INSTITUTION_SUPER_ADMIN },
          { email: `student@${domain}`, fullName: `${name} Isolation Student`, role: Role.STUDENT },
        ];

    const userMap = new Map<string, string>();
    for (const u of usersSpec) {
      const rec = await tx.user.upsert({
        where: { institutionId_email: { institutionId: college.id, email: u.email } },
        update: { role: u.role, secondaryRoles: u.secondaryRoles ?? [], passwordHash, isActive: true },
        create: {
          institutionId: college.id,
          email: u.email,
          passwordHash,
          fullName: u.fullName,
          role: u.role,
          secondaryRoles: u.secondaryRoles ?? [],
          isActive: true,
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

    if (!fullDataset) {
      const campusT2 = await tx.campus.upsert({
        where: { institutionId_code: { institutionId: college.id, code: 'MAIN' } },
        update: {},
        create: { institutionId: college.id, name: 'Tech02 Staging Campus', code: 'MAIN' },
      });
      const deptT2 = await tx.department.upsert({
        where: { institutionId_code: { institutionId: college.id, code: 'CSE' } },
        update: {},
        create: { institutionId: college.id, campusId: campusT2.id, name: 'Computer Science (TECH02)', code: 'CSE' },
      });
      const progT2 = await tx.programme.upsert({
        where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE-T2' } },
        update: {},
        create: { institutionId: college.id, departmentId: deptT2.id, name: 'B.E. CSE (TECH02)', code: 'BE-CSE-T2', degreeLevel: 'UG' },
      });
      const courseT2 = await tx.course.upsert({
        where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE-T2' } },
        update: {},
        create: { institutionId: college.id, departmentId: deptT2.id, programmeId: progT2.id, name: 'B.E. CSE', code: 'BE-CSE-T2', durationYears: 4 },
      });
      const regT2 = await tx.regulation.upsert({
        where: { institutionId_name: { institutionId: college.id, name: 'R2024' } },
        update: {},
        create: { institutionId: college.id, name: 'R2024', year: 2024 },
      });
      const existingBatchT2 = await tx.batch.findFirst({ where: { institutionId: college.id, courseId: courseT2.id } });
      const batchT2 = existingBatchT2 ?? await tx.batch.create({
        data: { institutionId: college.id, courseId: courseT2.id, regulationId: regT2.id, startYear: 2024, endYear: 2028 },
      });
      const sectionT2 = await tx.section.upsert({
        where: { institutionId_batchId_name: { institutionId: college.id, batchId: batchT2.id, name: 'T2-CSE-A' } },
        update: {},
        create: { institutionId: college.id, batchId: batchT2.id, name: 'T2-CSE-A' },
      });
      await tx.student.upsert({
        where: { institutionId_registerNumber: { institutionId: college.id, registerNumber: '202023104001' } },
        update: {},
        create: {
          institutionId: college.id,
          userId: userMap.get(`student@${domain}`),
          sectionId: sectionT2.id,
          registerNumber: '202023104001',
          fullName: 'Isolation Test Student (TECH02)',
          email: `student@${domain}`,
        },
      });
      return;
    }

    // 3. Institutional Policies (R2024 Staging)
    const policies: Array<{ code: string; category: string; title: string; status: PolicyStatus; rules: Record<string, unknown> }> = [
      {
        code: 'POL-ATT-2024',
        category: 'ATTENDANCE',
        title: 'UG R2024 Attendance Eligibility & Relaxation',
        status: PolicyStatus.ACTIVE,
        rules: { minAttendancePct: 75, maxMedicalRelaxationPct: 10, odAllowed: false },
      },
      {
        code: 'POL-EXM-2024',
        category: 'EXAMINATION',
        title: 'UG R2024 CAM & ESE Passing Minimum',
        status: PolicyStatus.ACTIVE,
        rules: { minEsePct: 45, minTotalPct: 50, boxCoxMinStrength: 31 },
      },
    ];
    for (const p of policies) {
      const pol = await tx.institutionalPolicy.upsert({
        where: { institutionId_policyCode: { institutionId: college.id, policyCode: p.code } },
        update: { title: p.title, status: p.status },
        create: {
          institutionId: college.id,
          policyCode: p.code,
          category: p.category,
          title: p.title,
          officialSource: 'Staging R2024 Policy',
          sourceVersion: 'V2.0-STAGING',
          academicYear: '2026-27',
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
          effectiveFrom: new Date('2026-07-01T00:00:00Z'),
          status: p.status,
          createdBy: userMap.get(`principal@${domain}`),
        },
      });
    }

    // 4. Org, 6 Departments, 10 Programmes, 4 Academic Years, 20 Sections, 24 Subjects
    const campus = await tx.campus.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'MAIN' } },
      update: {},
      create: { institutionId: college.id, name: 'PEC Staging Main Campus', code: 'MAIN' },
    });

    const deptSpecs = [
      { code: 'CSE', name: 'Computer Science & Engineering', hod: userMap.get(`hod@${domain}`) },
      { code: 'AIDS', name: 'Artificial Intelligence & Data Science' },
      { code: 'AIML', name: 'CSE (AI & Machine Learning)' },
      { code: 'ECE', name: 'Electronics & Communication Engineering' },
      { code: 'IT', name: 'Information Technology' },
      { code: 'MECH', name: 'Mechanical Engineering' },
    ];
    const deptIds: string[] = [];
    for (const d of deptSpecs) {
      const dept = await tx.department.upsert({
        where: { institutionId_code: { institutionId: college.id, code: d.code } },
        update: { name: d.name },
        create: { institutionId: college.id, campusId: campus.id, name: d.name, code: d.code, hodUserId: d.hod },
      });
      deptIds.push(dept.id);
    }

    const progSpecs = [
      { code: 'BE-CSE-UG', name: 'B.E. Computer Science & Engineering', degree: 'UG', deptIdx: 0 },
      { code: 'BTECH-AIDS', name: 'B.Tech. AI & Data Science', degree: 'UG', deptIdx: 1 },
      { code: 'BE-AIML', name: 'B.E. CSE (AI & ML)', degree: 'UG', deptIdx: 2 },
      { code: 'BE-ECE', name: 'B.E. Electronics & Communication', degree: 'UG', deptIdx: 3 },
      { code: 'BTECH-IT', name: 'B.Tech. Information Technology', degree: 'UG', deptIdx: 4 },
      { code: 'BE-MECH', name: 'B.E. Mechanical Engineering', degree: 'UG', deptIdx: 5 },
      { code: 'BE-CSCS', name: 'B.E. CSE (Cyber Security)', degree: 'UG', deptIdx: 0 },
      { code: 'BTECH-CSBS', name: 'B.Tech. Computer Science & Business Systems', degree: 'UG', deptIdx: 0 },
      { code: 'ME-CSE-PG', name: 'M.E. Computer Science & Engineering', degree: 'PG', deptIdx: 0 },
      { code: 'ME-VLSI-PG', name: 'M.E. VLSI Design', degree: 'PG', deptIdx: 3 },
    ];
    const progIds: string[] = [];
    for (const p of progSpecs) {
      const prog = await tx.programme.upsert({
        where: { institutionId_code: { institutionId: college.id, code: p.code } },
        update: { name: p.name },
        create: { institutionId: college.id, departmentId: deptIds[p.deptIdx], name: p.name, code: p.code, degreeLevel: p.degree },
      });
      progIds.push(prog.id);
    }

    const reg = await tx.regulation.upsert({
      where: { institutionId_name: { institutionId: college.id, name: 'R2024' } },
      update: {},
      create: { institutionId: college.id, name: 'R2024', year: 2024 },
    });

    const ayNames = [
      { name: '2023-24', start: '2023-07-01', end: '2024-05-31', current: false },
      { name: '2024-25', start: '2024-07-01', end: '2025-05-31', current: false },
      { name: '2025-26', start: '2025-07-01', end: '2026-05-31', current: false },
      { name: '2026-27', start: '2026-07-01', end: '2027-05-31', current: true },
    ];
    let currentAyId = '';
    for (const ayDef of ayNames) {
      const ay = await tx.academicYear.upsert({
        where: { institutionId_name: { institutionId: college.id, name: ayDef.name } },
        update: { isCurrent: ayDef.current },
        create: {
          institutionId: college.id,
          name: ayDef.name,
          startDate: new Date(ayDef.start),
          endDate: new Date(ayDef.end),
          isCurrent: ayDef.current,
        },
      });
      if (ayDef.current) currentAyId = ay.id;
    }
    for (let s = 1; s <= 8; s++) {
      await tx.semester.upsert({
        where: { institutionId_academicYearId_number: { institutionId: college.id, academicYearId: currentAyId, number: s } },
        update: {},
        create: { institutionId: college.id, academicYearId: currentAyId, number: s },
      });
    }

    // 6 Courses -> Batches -> 20 Sections
    const sectionIds: string[] = [];
    for (let cIdx = 0; cIdx < 6; cIdx++) {
      const ps = progSpecs[cIdx];
      const course = await tx.course.upsert({
        where: { institutionId_code: { institutionId: college.id, code: ps.code } },
        update: {},
        create: { institutionId: college.id, departmentId: deptIds[ps.deptIdx], programmeId: progIds[cIdx], name: ps.name, code: ps.code, durationYears: 4 },
      });
      let batch = await tx.batch.findFirst({ where: { institutionId: college.id, courseId: course.id, startYear: 2024 } });
      if (!batch) {
        batch = await tx.batch.create({
          data: { institutionId: college.id, courseId: course.id, regulationId: reg.id, startYear: 2024, endYear: 2028 },
        });
      }
      const secNames = cIdx < 2 ? ['A', 'B', 'C', 'D'] : ['A', 'B', 'C']; // 4 + 4 + 3 + 3 + 3 + 3 = 20 sections
      for (const letter of secNames) {
        const sName = `${deptSpecs[cIdx].code}-${letter}`;
        const sec = await tx.section.upsert({
          where: { institutionId_batchId_name: { institutionId: college.id, batchId: batch.id, name: sName } },
          update: {},
          create: {
            institutionId: college.id,
            batchId: batch.id,
            name: sName,
            classAdvisorId: sName === 'CSE-A' ? userMap.get(`advisor@${domain}`) : undefined,
          },
        });
        sectionIds.push(sec.id);
      }
    }

    // 24 Subjects
    const subjectIds: string[] = [];
    for (let i = 0; i < 24; i++) {
      const deptIdx = i % 6;
      const subjCode = `CS34${String(10 + i).padStart(2, '0')}`;
      const subj = await tx.subject.upsert({
        where: { institutionId_code: { institutionId: college.id, code: subjCode } },
        update: {},
        create: {
          institutionId: college.id,
          departmentId: deptIds[deptIdx],
          code: subjCode,
          name: `${deptSpecs[deptIdx].code} Core Subject ${Math.floor(i / 6) + 1}`,
          credits: i % 4 === 3 ? 3 : 4,
          courseType: i % 4 === 3 ? 'PRACTICAL' : 'THEORY',
          semesterNo: (i % 8) + 1,
        },
      });
      subjectIds.push(subj.id);
    }

    // 5. Seed 40 Faculty Users & Profiles
    const facultyUserIds: string[] = [userMap.get(`faculty@${domain}`)!];
    for (let f = 1; f <= 40; f++) {
      const fEmail = f === 1 ? `faculty@${domain}` : `faculty.stg.${String(f).padStart(2, '0')}@${domain}`;
      let uid = userMap.get(fEmail);
      if (!uid) {
        const fu = await tx.user.upsert({
          where: { institutionId_email: { institutionId: college.id, email: fEmail } },
          update: { fullName: `Prof. ${syntheticName(f + 10)}`, isActive: true },
          create: {
            institutionId: college.id,
            email: fEmail,
            passwordHash,
            fullName: `Prof. ${syntheticName(f + 10)}`,
            role: Role.FACULTY,
            isActive: true,
          },
        });
        uid = fu.id;
      }
      if (f > 1) facultyUserIds.push(uid);
      await tx.facultyProfile.upsert({
        where: { institutionId_employeeCode: { institutionId: college.id, employeeCode: `EMP-STG-${String(f).padStart(3, '0')}` } },
        update: {},
        create: {
          institutionId: college.id,
          userId: uid,
          employeeCode: `EMP-STG-${String(f).padStart(3, '0')}`,
          designation: f <= 6 ? 'Professor' : f <= 18 ? 'Associate Professor' : 'Assistant Professor',
          departmentId: deptIds[f % 6],
          qualification: f <= 12 ? 'Ph.D.' : 'M.E.',
        },
      });
    }

    await tx.facultyAllocation.upsert({
      where: { institutionId_facultyUserId_subjectId_sectionId: { institutionId: college.id, facultyUserId: userMap.get(`faculty@${domain}`)!, subjectId: subjectIds[0], sectionId: sectionIds[0] } },
      update: {},
      create: { institutionId: college.id, facultyUserId: userMap.get(`faculty@${domain}`)!, subjectId: subjectIds[0], sectionId: sectionIds[0] },
    });
    if (userMap.has(`hod@${domain}`)) {
      await tx.facultyAllocation.upsert({
        where: { institutionId_facultyUserId_subjectId_sectionId: { institutionId: college.id, facultyUserId: userMap.get(`hod@${domain}`)!, subjectId: subjectIds[0], sectionId: sectionIds[0] } },
        update: {},
        create: { institutionId: college.id, facultyUserId: userMap.get(`hod@${domain}`)!, subjectId: subjectIds[0], sectionId: sectionIds[0] },
      });
      await tx.userScopeAssignment.upsert({
        where: { institutionId_userId_roleCode_scope_targetId: { institutionId: college.id, userId: userMap.get(`hod@${domain}`)!, roleCode: Role.HOD, scope: AccessScope.DEPARTMENT, targetId: deptIds[0] } },
        update: {},
        create: { institutionId: college.id, userId: userMap.get(`hod@${domain}`)!, roleCode: Role.HOD, scope: AccessScope.DEPARTMENT, targetId: deptIds[0], label: 'CSE Department' },
      });
    }

    // 6. Seed 500 Students across 20 Sections (25/section) + 100 Parents
    const studentIds: string[] = [];
    for (let i = 1; i <= 500; i++) {
      const regNo = `119924104${String(i).padStart(3, '0')}`;
      const isPrimary = i === 1;
      const stu = await tx.student.upsert({
        where: { institutionId_registerNumber: { institutionId: college.id, registerNumber: regNo } },
        update: {},
        create: {
          institutionId: college.id,
          userId: isPrimary ? userMap.get(`student@${domain}`) : undefined,
          sectionId: sectionIds[(i - 1) % sectionIds.length],
          registerNumber: regNo,
          fullName: isPrimary ? 'Aarav Krishnan' : syntheticName(i),
          email: isPrimary ? `student@${domain}` : `student.stg.${String(i).padStart(3, '0')}@${domain}`,
          phone: `+91-9840${String(100000 + i).slice(-6)}`,
        },
      });
      studentIds.push(stu.id);
    }

    for (let p = 1; p <= 100; p++) {
      const pEmail = p === 1 ? `parent@${domain}` : `parent.stg.${String(p).padStart(3, '0')}@${domain}`;
      let pUserId = userMap.get(pEmail);
      if (!pUserId) {
        const pu = await tx.user.upsert({
          where: { institutionId_email: { institutionId: college.id, email: pEmail } },
          update: {},
          create: {
            institutionId: college.id,
            email: pEmail,
            passwordHash,
            fullName: `Parent of Student ${p}`,
            role: Role.PARENT,
            isActive: true,
          },
        });
        pUserId = pu.id;
      }
      const parentRec = await tx.parent.upsert({
        where: { institutionId_userId: { institutionId: college.id, userId: pUserId } },
        update: {},
        create: {
          institutionId: college.id,
          userId: pUserId,
          fullName: p === 1 ? 'Krishnan V' : `Guardian ${syntheticName(p + 200)}`,
          phone: `+91-9841${String(100000 + p).slice(-6)}`,
        },
      });
      await tx.studentParent.upsert({
        where: { institutionId_parentId_studentId: { institutionId: college.id, parentId: parentRec.id, studentId: studentIds[p - 1] } },
        update: { verified: true },
        create: {
          institutionId: college.id,
          parentId: parentRec.id,
          studentId: studentIds[p - 1],
          relationship: p % 2 === 0 ? 'MOTHER' : 'FATHER',
          verified: true,
          verifiedBy: userMap.get(`admin@${domain}`),
        },
      });
    }

    // 7. Seed 20 Marketing Campaigns + 1,000 Admission Leads (idempotent check)
    const campaignIds: string[] = [];
    const creatorId = userMap.get(`marketing@${domain}`) ?? userMap.get(`admin@${domain}`)!;
    for (let c = 1; c <= 20; c++) {
      const cCode = `STG-CMP-${String(c).padStart(2, '0')}`;
      const cmp = await tx.marketingCampaign.upsert({
        where: { institutionId_code: { institutionId: college.id, code: cCode } },
        update: {},
        create: {
          institutionId: college.id,
          code: cCode,
          name: `Staging Outreach Campaign #${c}`,
          channel: c % 3 === 0 ? 'Education Portal' : c % 3 === 1 ? 'School Seminar' : 'Website Organic',
          sourceTag: c % 2 === 0 ? 'TNEA Counselling' : 'Campus Walk-in',
          utmCampaign: `staging_cmp_${c}`,
          programmeInterest: progSpecs[c % progSpecs.length].name,
          intakeYear: '2026-27',
          budgetPaise: 5000000 + c * 250000,
          status: 'ACTIVE',
          createdBy: creatorId,
        },
      });
      campaignIds.push(cmp.id);
    }

    const existingLeads = await tx.admissionEnquiry.count({ where: { institutionId: college.id } });
    if (existingLeads < 1000) {
      const stages: EnquiryStage[] = [
        EnquiryStage.NEW, EnquiryStage.CONTACTED, EnquiryStage.VISIT,
        EnquiryStage.APPLIED, EnquiryStage.ADMITTED, EnquiryStage.LOST,
      ];
      const counsellorId = userMap.get(`counsellor@${domain}`) ?? userMap.get(`admissions@${domain}`);
      const batchLeads = [];
      for (let i = existingLeads + 1; i <= 1000; i++) {
        batchLeads.push({
          institutionId: college.id,
          applicantName: `Applicant ${syntheticName(i)}`,
          email: `lead.stg.${String(i).padStart(4, '0')}@example.com`,
          phone: `9842${String(100000 + i).slice(-6)}`,
          source: i % 2 === 0 ? 'TNEA Counselling (1199)' : 'PEC Staging Portal',
          quota: i % 3 === 0 ? 'Management Quota' : 'TNEA Counselling',
          courseInterest: progSpecs[i % progSpecs.length].name,
          cutoffScore: 155 + (i % 45),
          twelfthPct: 75 + (i % 24),
          tneaRegNo: i % 2 === 0 ? `TNEA-STG-${100000 + i}` : null,
          city: ['Chennai', 'Tiruvallur', 'Kanchipuram', 'Avadi', 'Vellore'][i % 5],
          stage: stages[i % stages.length],
          counsellorId,
          campaignId: campaignIds[i % campaignIds.length],
          intakeYear: '2026-27',
        });
      }
      await tx.admissionEnquiry.createMany({ data: batchLeads });
    }

    // 8. Seed 100 Fee Invoices, 500 Attendance Records, 200 Assessments & Marks
    const existingInvoices = await tx.feeInvoice.count({ where: { institutionId: college.id } });
    if (existingInvoices < 100) {
      const invoices = [];
      for (let i = existingInvoices + 1; i <= 100; i++) {
        const paid = i % 3 !== 0;
        invoices.push({
          institutionId: college.id,
          studentId: studentIds[(i - 1) % studentIds.length],
          title: `Semester ${((i - 1) % 8) + 1} Staging Tuition Fee`,
          amountPaise: 4500000,
          paidPaise: paid ? 4500000 : 0,
          status: paid ? 'PAID' : 'PENDING',
          receiptNo: paid ? `RCP-${code}-${String(i).padStart(4, '0')}` : null,
          paidAt: paid ? new Date() : null,
        });
      }
      await tx.feeInvoice.createMany({ data: invoices });
    }

    const existingRecords = await tx.attendanceRecord.count({ where: { institutionId: college.id } });
    if (existingRecords < 500) {
      const session = await tx.attendanceSession.create({
        data: {
          institutionId: college.id,
          sectionId: sectionIds[0],
          subjectId: subjectIds[0],
          facultyId: facultyUserIds[0],
          state: SessionState.COMPLETED,
          weightHours: 1.0,
          scheduledAt: new Date(),
        },
      });
      const recs = [];
      for (let i = 0; i < 500; i++) {
        recs.push({
          institutionId: college.id,
          sessionId: session.id,
          studentId: studentIds[i],
          status: i % 10 === 9 ? AttendanceStatus.ABSENT : AttendanceStatus.PRESENT,
          source: 'STAGING_SEED',
        });
      }
      await tx.attendanceRecord.createMany({ data: recs, skipDuplicates: true });
    }

    const existingAssessments = await tx.assessment.count({ where: { institutionId: college.id } });
    if (existingAssessments < 200) {
      const states: MarksState[] = [
        MarksState.PUBLISHED, MarksState.HOD_APPROVED, MarksState.FACULTY_VERIFIED, MarksState.DRAFT,
      ];
      for (let a = existingAssessments + 1; a <= 200; a++) {
        const asm = await tx.assessment.create({
          data: {
            institutionId: college.id,
            subjectId: subjectIds[(a - 1) % subjectIds.length],
            name: `Staging Assessment #${a}`,
            courseType: 'THEORY',
            maxMarks: 100,
            weightage: 40,
          },
        });
        await tx.markEntry.create({
          data: {
            institutionId: college.id,
            assessmentId: asm.id,
            studentId: studentIds[(a - 1) % studentIds.length],
            camScore: 30 + (a % 10),
            eseScore: 45 + (a % 15),
            score: 75 + (a % 25),
            state: states[a % states.length],
            version: 1,
          },
        });
      }
    }

    // 9. Library (100 books), Hostel, Transport, Mess, Placement, Complaints, Notifications, Requests
    for (let b = 1; b <= 100; b++) {
      const isbn = `978-93-0000-${String(b).padStart(3, '0')}`;
      await tx.libraryBook.upsert({
        where: { institutionId_isbn: { institutionId: college.id, isbn } },
        update: {},
        create: {
          institutionId: college.id,
          isbn,
          title: `Staging Engineering Textbook Vol. ${b}`,
          author: `Dr. ${syntheticName(b + 50)}`,
          totalCopies: 10,
          availCopies: 8,
        },
      });
    }

    if ((await tx.hostelAllocation.count({ where: { institutionId: college.id } })) === 0) {
      const hostelData = [];
      for (let h = 1; h <= 20; h++) {
        hostelData.push({
          institutionId: college.id,
          studentId: studentIds[h],
          hostelBlock: h % 2 === 0 ? 'Block-B' : 'Block-A',
          roomNumber: `${100 + h}`,
          wardenUserId: userMap.get(`warden@${domain}`),
          status: 'ACTIVE',
        });
      }
      await tx.hostelAllocation.createMany({ data: hostelData });
    }

    if ((await tx.transportRoute.count({ where: { institutionId: college.id } })) === 0) {
      await tx.transportRoute.createMany({
        data: [
          { institutionId: college.id, routeCode: 'STG-R01', origin: 'Anna Nagar -> Staging Campus', vehicleNo: 'TN-20-STG-001', capacity: 55, feePaise: 2400000 },
          { institutionId: college.id, routeCode: 'STG-R02', origin: 'Tambaram -> Staging Campus', vehicleNo: 'TN-20-STG-002', capacity: 55, feePaise: 2600000 },
        ],
      });
    }

    if ((await tx.messMenu.count({ where: { institutionId: college.id } })) === 0) {
      await tx.messMenu.create({
        data: { institutionId: college.id, dayOfWeek: 1, mealType: 'LUNCH', items: 'Steamed Rice, Sambar, Poriyal, Curd (Staging)' },
      });
    }

    if ((await tx.placementDrive.count({ where: { institutionId: college.id } })) === 0) {
      await tx.placementDrive.create({
        data: { institutionId: college.id, companyName: 'Zoho Staging Corp', roleTitle: 'Member Technical Staff', minCgpa: 7.5, maxArrears: 0, driveDate: new Date('2026-10-15T09:00:00Z') },
      });
    }

    if ((await tx.complaint.count({ where: { institutionId: college.id } })) === 0) {
      await tx.complaint.create({
        data: {
          institutionId: college.id,
          reporterId: userMap.get(`student@${domain}`)!,
          assignedToId: userMap.get(`grievance@${domain}`),
          category: 'CAMPUS_FACILITY',
          description: 'Staging sample ticket: Lab workstation keyboard replacement',
          status: 'OPEN',
        },
      });
    }

    if ((await tx.notification.count({ where: { institutionId: college.id } })) === 0) {
      await tx.notification.create({
        data: {
          institutionId: college.id,
          userId: userMap.get(`student@${domain}`)!,
          category: 'ACADEMIC',
          priority: 'NORMAL',
          title: 'Staging R2024 Internal Assessment Published',
          body: 'Sample staging notification for Cloud QA verification.',
        },
      });
    }

    if ((await tx.changeRequest.count({ where: { institutionId: college.id } })) === 0) {
      await tx.changeRequest.create({
        data: {
          institutionId: college.id,
          requesterId: userMap.get(`student@${domain}`)!,
          requesterRole: Role.STUDENT,
          requestType: 'DATA_CORRECTION',
          targetRole: Role.HOD,
          targetEntity: 'Student',
          targetEntityId: studentIds[0],
          title: 'Staging Contact Phone Update Request',
          description: 'Idempotent staging change request record.',
          status: 'PENDING',
        },
      });
    }

    await tx.marksTemplate.upsert({
      where: { institutionId_templateCode: { institutionId: college.id, templateCode: 'PEC-TMPL-2024-V1' } },
      update: {},
      create: {
        institutionId: college.id,
        templateCode: 'PEC-TMPL-2024-V1',
        title: 'Staging Standard Boxed Marksheet',
        schemaJson: { regDigits: 12, markDigits: 3, maxMarks: 100, fiducials: 4 },
      },
    });
  }, { timeout: 120000, maxWait: 15000 });
}

async function main() {
  const seedPassword = process.env.STAGING_SEED_PASSWORD?.trim();
  if (!seedPassword || seedPassword.length < 8) {
    throw new Error('STAGING_SEED_PASSWORD env var (>= 8 chars) is required; never hardcode credentials in code.');
  }
  const passwordHash = await argon2.hash(seedPassword, { type: argon2.argon2id });
  await seedStagingCollege('PEC-STAGING', 'CampusOne Demo Engineering College', 'staging.campusone.edu', true, passwordHash);
  await seedStagingCollege('TECH02-STAGING', 'Tech Institute Staging', 'tech02-staging.edu', false, passwordHash);
  console.log('Seeded PEC-STAGING (30 roles, 6 depts, 10 progs, 4 AYs, 20 secs, 500 students, 100 parents, 40 faculty, 1000 leads, 20 campaigns, 100 invoices, 500 attendance, 200 assessments, 100 books) and TECH02-STAGING');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
