import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { ScreenDef } from '../data/types';

export interface FriendlyScreenDef extends ScreenDef {
  icon: string;
  friendlyHint: string;
}

export const ROLE_HOME_ROUTES: Record<Role, string> = {
  [Role.PLATFORM_OWNER]: '/super-admin',
  [Role.INSTITUTION_SUPER_ADMIN]: '/college-admin',
  [Role.MANAGEMENT_ADMIN]: '/management',
  [Role.PRINCIPAL]: '/principal',
  [Role.VICE_PRINCIPAL]: '/vice-principal',
  [Role.DEAN]: '/dean',
  [Role.REGISTRAR]: '/registrar',
  [Role.ADMIN_OFFICER]: '/admin-officer',
  [Role.HOD]: '/hod',
  [Role.PROGRAMME_COORDINATOR]: '/programme-coordinator',
  [Role.FACULTY]: '/faculty',
  [Role.CLASS_ADVISOR]: '/class-advisor',
  [Role.EXAM_CONTROLLER]: '/exam-controller',
  [Role.EXAM_CELL_STAFF]: '/exam-cell',
  [Role.ADMISSION_OFFICER]: '/admissions-crm',
  [Role.ACCOUNTS_MANAGER]: '/accounts-manager',
  [Role.ACCOUNTS_STAFF]: '/accounts',
  [Role.LIBRARIAN]: '/librarian',
  [Role.HOSTEL_WARDEN]: '/hostel-warden',
  [Role.TRANSPORT_MANAGER]: '/transport-manager',
  [Role.MESS_MANAGER]: '/mess',
  [Role.PLACEMENT_OFFICER]: '/placement-officer',
  [Role.IT_ADMINISTRATOR]: '/it-admin',
  [Role.GRIEVANCE_OFFICER]: '/grievance-officer',
  [Role.INTERNAL_AUDITOR]: '/internal-auditor',
  [Role.ATTENDANCE_OPERATOR]: '/attendance-operator',
  [Role.STUDENT]: '/student',
  [Role.PARENT]: '/parent',
  [Role.DIGITAL_MARKETING]: '/digital-marketing',
  [Role.ADMISSION_COUNSELLOR]: '/admission-counsellor',
};

export const ROLE_SLUGS: Record<string, Role> = {
  'super-admin': Role.PLATFORM_OWNER,
  'college-admin': Role.INSTITUTION_SUPER_ADMIN,
  management: Role.MANAGEMENT_ADMIN,
  principal: Role.PRINCIPAL,
  'vice-principal': Role.VICE_PRINCIPAL,
  dean: Role.DEAN,
  registrar: Role.REGISTRAR,
  'admin-officer': Role.ADMIN_OFFICER,
  hod: Role.HOD,
  'programme-coordinator': Role.PROGRAMME_COORDINATOR,
  faculty: Role.FACULTY,
  'class-advisor': Role.CLASS_ADVISOR,
  'exam-controller': Role.EXAM_CONTROLLER,
  'exam-cell': Role.EXAM_CELL_STAFF,
  'admissions-crm': Role.ADMISSION_OFFICER,
  'accounts-manager': Role.ACCOUNTS_MANAGER,
  accounts: Role.ACCOUNTS_STAFF,
  librarian: Role.LIBRARIAN,
  'hostel-warden': Role.HOSTEL_WARDEN,
  'transport-manager': Role.TRANSPORT_MANAGER,
  mess: Role.MESS_MANAGER,
  'placement-officer': Role.PLACEMENT_OFFICER,
  'it-admin': Role.IT_ADMINISTRATOR,
  'grievance-officer': Role.GRIEVANCE_OFFICER,
  'internal-auditor': Role.INTERNAL_AUDITOR,
  'attendance-operator': Role.ATTENDANCE_OPERATOR,
  student: Role.STUDENT,
  parent: Role.PARENT,
  'digital-marketing': Role.DIGITAL_MARKETING,
  'admission-counsellor': Role.ADMISSION_COUNSELLOR,
};

export const SCREEN_REGISTRY: FriendlyScreenDef[] = [
  // Shared ("All users")
  { id: 'SHR-01', role: 'ALL', route: '/login', title: 'Sign In', purpose: 'Sign in with your college email and password', friendlyHint: 'Enter your college code, email, and password to open your dashboard.', navGroup: 'Account', phase: 'P1', icon: 'LogIn' },
  { id: 'SHR-02', role: 'ALL', route: '/activate', title: 'Activate Account', purpose: 'First-time password setup and privacy consent', friendlyHint: 'Use the activation code given by your college office to set your password.', navGroup: 'Account', phase: 'P1', icon: 'UserCheck' },
  { id: 'SHR-03', role: 'ALL', route: '/forgot-password', title: 'Reset Password Request', purpose: 'Ask the college office to reset a forgotten password', friendlyHint: 'Send a request to the College Admin office so they can give you a new password.', navGroup: 'Account', phase: 'P1', icon: 'KeyRound' },
  { id: 'SHR-04', role: 'ALL', route: '/profile', title: 'My Profile & Security', purpose: 'Update password, two-step verification, and signed-in devices', friendlyHint: 'Manage your password, backup codes, and active devices.', navGroup: 'Account', phase: 'P1', icon: 'User' },
  { id: 'SHR-05', role: 'ALL', route: '/notifications', title: 'Alerts & Updates', purpose: 'See new notices, marks updates, and reminders', friendlyHint: 'Everything important sent to you appears here.', navGroup: 'Account', phase: 'P7', icon: 'Bell' },
  { id: 'SHR-06', role: 'ALL', route: '/search', title: 'Search College', purpose: 'Find students, staff, enquiries, or receipts quickly', friendlyHint: 'Type a name, roll number, or receipt number to find it.', navGroup: 'Account', phase: 'P2', icon: 'Search' },
  { id: 'SHR-07', role: 'ALL', route: '/help', title: 'Help & Android App', purpose: 'Simple step-by-step guides, Wi-Fi certificate & Android app download', friendlyHint: 'Follow these easy steps to install the college certificate and Android app.', navGroup: 'Account', phase: 'P8', icon: 'HelpCircle' },
  { id: 'SHR-08', role: 'ALL', route: '/privacy', title: 'Privacy & Consent', purpose: 'How the college protects student data and guardian permissions', friendlyHint: 'Your data stays safely inside the college campus servers.', navGroup: 'Account', phase: 'P1', icon: 'Shield' },
  { id: 'SHR-09', role: 'ALL', route: '/offline', title: 'Connection & Error Help', purpose: 'Helpful messages when off campus Wi-Fi or under maintenance', friendlyHint: 'Connect to the Prathyusha Campus Wi-Fi if a page cannot load.', navGroup: 'Account', phase: 'P1', icon: 'WifiOff' },

  // Platform Owner (SaaS Owner)
  { id: 'SUP-01', role: Role.PLATFORM_OWNER, route: '/super-admin', title: 'Platform Health', purpose: 'Server telemetry, tenants and isolated tenant status', friendlyHint: 'Platform infrastructure overview with no private academic or fee PII.', navGroup: 'Platform', phase: 'P1', icon: 'Activity' },
  { id: 'SUP-02', role: Role.PLATFORM_OWNER, route: '/super-admin/modules', title: 'Tenant Modules', purpose: 'Configure pilot feature switches and tenant limits', friendlyHint: 'Manage tenant module provisioning safely.', navGroup: 'Platform', phase: 'P2', icon: 'SlidersHorizontal' },

  // Institution Super Admin
  { id: 'ADM-01', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin', title: 'Admin Home', purpose: 'Overview of departments, students, and pending tasks', friendlyHint: 'Manage Prathyusha setup, people, roles, and institutional policies.', navGroup: 'Home', phase: 'P1', icon: 'LayoutDashboard' },
  { id: 'ADM-02', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/branding', title: 'College Details & Rules', purpose: 'Update college profile, departments, and settings', friendlyHint: 'Edit college details and autonomous settings anytime.', navGroup: 'Setup', phase: 'P2', icon: 'Building2' },
  { id: 'ADM-03', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/permissions', title: 'Roles & Permissions', purpose: 'Assign permissions across 28 roles, scopes and temporary delegations', friendlyHint: 'Control exact actions, department scopes and expiring delegations.', navGroup: 'Security', phase: 'P2', icon: 'Lock' },
  { id: 'ADM-04', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/policies', title: 'Policy Center', purpose: 'Review verified R2024 rules and approve draft regulations', friendlyHint: 'Verify and activate official Prathyusha academic and attendance rules.', navGroup: 'Compliance', phase: 'P3', icon: 'ShieldCheck' },
  { id: 'ADM-05', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/people', title: 'Students & Staff', purpose: 'Find students, link verified parents, and promote batches', friendlyHint: 'Search any student or faculty member across Prathyusha.', navGroup: 'People', phase: 'P2', icon: 'Users' },
  { id: 'ADM-06', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/import', title: 'Upload Student Sheet', purpose: 'Import students from an Excel or CSV file with row-level checks', friendlyHint: 'Import spreadsheets and spot duplicate register numbers cleanly.', navGroup: 'People', phase: 'P2', icon: 'Upload' },
  { id: 'ADM-07', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/users', title: 'Passwords & Logins', purpose: 'Create user logins and resolve forgot-password requests', friendlyHint: 'Manage user accounts across all 28 institutional roles.', navGroup: 'Security', phase: 'P1', icon: 'KeyRound' },
  { id: 'ADM-08', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/calendar', title: 'Holidays & Notices', purpose: 'Set holidays, exam dates, and campus announcements', friendlyHint: 'Keep the Prathyusha academic calendar up to date.', navGroup: 'Academics', phase: 'P4', icon: 'Calendar' },
  { id: 'ADM-09', role: Role.INSTITUTION_SUPER_ADMIN, route: '/college-admin/subscription', title: 'Subscription & Plan', purpose: 'View active plan, usage quotas, custom domains, invoices and CampChamp branding', friendlyHint: 'Manage your institutional subscription, quota alerts, and requests.', navGroup: 'Setup', phase: 'P2', icon: 'CreditCard' },

  // Management (Read-only)
  { id: 'MGT-01', role: Role.MANAGEMENT_ADMIN, route: '/management', title: 'Executive Summary', purpose: 'View admissions, attendance, marks, and fee summaries', friendlyHint: 'Read-only executive insights across Prathyusha Engineering College.', navGroup: 'Executive', phase: 'P7', icon: 'LayoutDashboard' },
  { id: 'MGT-02', role: Role.MANAGEMENT_ADMIN, route: '/management/reports', title: 'Download Reports', purpose: 'Export institutional summaries cleanly', friendlyHint: 'Save executive CSV/PDF reports.', navGroup: 'Executive', phase: 'P7', icon: 'Download' },

  // Principal
  { id: 'PRI-01', role: Role.PRINCIPAL, route: '/principal', title: 'Principal Home', purpose: 'Institution overview, approvals, shortages and compliance', friendlyHint: 'Review institutional performance, policy approvals, and escalations.', navGroup: 'Home', phase: 'P7', icon: 'LayoutDashboard' },
  { id: 'PRI-02', role: Role.PRINCIPAL, route: '/principal/policies', title: 'Policy Approvals', purpose: 'Approve R2024 regulations and DCC exemptions', friendlyHint: 'Activate verified institutional policies and review SA exemptions.', navGroup: 'Compliance', phase: 'P3', icon: 'ShieldCheck' },
  { id: 'PRI-03', role: Role.PRINCIPAL, route: '/principal/complaints', title: 'Escalated Grievances', purpose: 'Handle urgent campus and hostel escalations', friendlyHint: 'Resolve escalated student and parent complaints.', navGroup: 'Operations', phase: 'P7', icon: 'MessageSquareWarning' },

  // Governance & Academic Leadership
  { id: 'VPR-01', role: Role.VICE_PRINCIPAL, route: '/vice-principal', title: 'Vice Principal Desk', purpose: 'Academic administration and escalated grievances', friendlyHint: 'Monitor academic operations and escalated tickets.', navGroup: 'Home', phase: 'P7', icon: 'LayoutDashboard' },
  { id: 'DEA-01', role: Role.DEAN, route: '/dean', title: 'Dean — Regulations & R2024', purpose: 'Autonomous curriculum, regulations and policy compliance', friendlyHint: 'Manage UG R2024 splits (40/60, 50/50, 60/40) and confirm PG drafts.', navGroup: 'Academics', phase: 'P3', icon: 'BookOpen' },
  { id: 'REG-01', role: Role.REGISTRAR, route: '/registrar', title: 'Registrar & Certificates', purpose: 'Official student records, parent verification and bonafide requests', friendlyHint: 'Approve bonafide, TC, and conduct certificates cleanly.', navGroup: 'Records', phase: 'P7', icon: 'FileText' },
  { id: 'AOF-01', role: Role.ADMIN_OFFICER, route: '/admin-officer', title: 'Admin Officer', purpose: 'Campus circulars, certificate coordination and general office tasks', friendlyHint: 'Coordinate campus announcements and records.', navGroup: 'Operations', phase: 'P7', icon: 'Building2' },

  // Department & Class Roles
  { id: 'HOD-01', role: Role.HOD, route: '/hod', title: 'Department Home', purpose: 'Department students, faculty workload and mark approvals', friendlyHint: 'Scoped strictly to your assigned department.', navGroup: 'Home', phase: 'P4', icon: 'LayoutDashboard' },
  { id: 'HOD-02', role: Role.HOD, route: '/hod/timetable', title: 'Build Timetable', purpose: 'Clash-free weekly timetable and substitutions', friendlyHint: 'Automatically blocks faculty or room double-booking.', navGroup: 'Department', phase: 'P4', icon: 'CalendarDays' },
  { id: 'HOD-03', role: Role.HOD, route: '/hod/attendance', title: 'Shortages & Fixes', purpose: 'Approve corrections, leave and R2024 SA shortages', friendlyHint: 'Track 75% eligibility and DCC relaxation requests.', navGroup: 'Attendance', phase: 'P4', icon: 'CalendarCheck' },
  { id: 'HOD-04', role: Role.HOD, route: '/hod/marks', title: 'Approve Marks', purpose: 'Verify faculty internal marks and forward to Exam Cell', friendlyHint: 'Review marks carefully before forwarding to Exam Cell.', navGroup: 'Exams', phase: 'P5', icon: 'CheckCircle2' },
  { id: 'PGC-01', role: Role.PROGRAMME_COORDINATOR, route: '/programme-coordinator', title: 'Programme Coordinator', purpose: 'Programme curriculum, NBA mapping and elective allocations', friendlyHint: 'Coordinate subject credits and faculty allocations.', navGroup: 'Academics', phase: 'P3', icon: 'BookOpen' },
  { id: 'CAD-01', role: Role.CLASS_ADVISOR, route: '/class-advisor', title: 'Class Advisor Desk', purpose: 'Assigned section progress, DCC notes and shortage counseling', friendlyHint: 'Identify students falling under 75% early and recommend DCC exemptions.', navGroup: 'Section', phase: 'P4', icon: 'Users' },

  // Faculty
  { id: 'FAC-01', role: Role.FACULTY, route: '/faculty', title: 'Today', purpose: 'Assigned classes, fast attendance and internal marks', friendlyHint: 'Mark a class of 60 in under a minute or enter marks.', navGroup: 'Teaching', phase: 'P4', bottomNav: true, icon: 'Home' },
  { id: 'FAC-02', role: Role.FACULTY, route: '/faculty/attendance', title: 'Mark Attendance', purpose: 'Present by default — tap absent students or show rotating QR', friendlyHint: 'Tap absentees or rotate the 30s QR code cleanly.', navGroup: 'Teaching', phase: 'P4', bottomNav: true, icon: 'CalendarCheck' },
  { id: 'FAC-03', role: Role.FACULTY, route: '/faculty/marks', title: 'Enter Marks', purpose: 'R2024 marks entry with Excel paste & draft save', friendlyHint: 'Enter UT/IT/Assignment marks; published marks never overwrite.', navGroup: 'Exams', phase: 'P5', bottomNav: true, icon: 'ClipboardCheck' },
  { id: 'FAC-04', role: Role.FACULTY, route: '/faculty/ai-review', title: 'AI Marksheet Review', purpose: 'Upload boxed marksheet & verify confidence side-by-side', friendlyHint: 'Low-confidence cells appear first; no value becomes official without approval.', navGroup: 'Exams', phase: 'P6', bottomNav: true, icon: 'ScanLine' },
  { id: 'FAC-05', role: Role.FACULTY, route: '/faculty/timetable', title: 'My Timetable', purpose: 'Assigned weekly schedule', friendlyHint: 'View classes assigned to you.', navGroup: 'Teaching', phase: 'P4', icon: 'CalendarDays' },

  // Examinations
  { id: 'COE-01', role: Role.EXAM_CONTROLLER, route: '/exam-controller', title: 'Exam Controller', purpose: 'Validate results, trigger Box-Cox/Fixed grading and publish', friendlyHint: 'Cohort > 30 uses Box-Cox relative grading; <= 30 uses fixed R2024 scale.', navGroup: 'COE', phase: 'P5', icon: 'Award' },
  { id: 'EXM-01', role: Role.EXAM_CELL_STAFF, route: '/exam-cell', title: 'Exam Cell Staff', purpose: 'Verification queues and marks validation (no auto-publish)', friendlyHint: 'Validate HOD-approved marks for COE publication.', navGroup: 'Exams', phase: 'P5', icon: 'CheckCircle2' },

  // Admissions & Finance
  { id: 'ADR-01', role: Role.ADMISSION_OFFICER, route: '/admissions-crm', title: 'Admissions CRM', purpose: 'Enquiry pipeline, follow-ups and 1-click convert to student', friendlyHint: 'Drag cards from New to Admitted or convert without retyping.', navGroup: 'CRM', phase: 'P3', icon: 'Columns' },
  { id: 'ADR-02', role: Role.ADMISSION_OFFICER, route: '/admissions-crm/reports', title: 'Source Reports', purpose: 'Conversion funnel by source', friendlyHint: 'Track TNEA, walk-in, and referral conversions.', navGroup: 'Reports', phase: 'P3', icon: 'BarChart2' },
  { id: 'ACM-01', role: Role.ACCOUNTS_MANAGER, route: '/accounts-manager', title: 'Accounts Manager', purpose: 'Fee structures, cancellation approvals & financial reconciliation', friendlyHint: 'Approve receipt cancellations and monitor counter day close.', navGroup: 'Finance', phase: 'P7', icon: 'IndianRupee' },
  { id: 'ACC-01', role: Role.ACCOUNTS_STAFF, route: '/accounts', title: 'Accounts Counter', purpose: 'Student invoices, cash/DD/cheque receipts and dues', friendlyHint: 'Collect counter payments and issue printable receipts.', navGroup: 'Finance', phase: 'P7', icon: 'Receipt' },

  // Campus Operations & Support
  { id: 'LIB-01', role: Role.LIBRARIAN, route: '/librarian', title: 'Library Catalogue', purpose: 'Books, issue/return tracking and overdue fines', friendlyHint: 'Issue or return books cleanly with live copy counts.', navGroup: 'Library', phase: 'P7', icon: 'BookOpen' },
  { id: 'HWD-01', role: Role.HOSTEL_WARDEN, route: '/hostel-warden', title: 'Hostel & Rooms', purpose: 'Hostel block room allocations and resident support', friendlyHint: 'Assign hostel blocks and review student hostel issues.', navGroup: 'Hostel', phase: 'P7', icon: 'Building2' },
  { id: 'TRM-01', role: Role.TRANSPORT_MANAGER, route: '/transport-manager', title: 'Campus Transport', purpose: 'College buses, routes and seat capacity', friendlyHint: 'Manage Tiruvallur/Chennai campus bus routes.', navGroup: 'Transport', phase: 'P7', icon: 'TrendingUp' },
  { id: 'MES-01', role: Role.MESS_MANAGER, route: '/mess', title: 'Mess & Dining', purpose: 'Daily menus, student ratings and kitchen hygiene inspections', friendlyHint: 'Keep menus updated and log daily hygiene inspections.', navGroup: 'Mess', phase: 'P7', bottomNav: true, icon: 'Utensils' },
  { id: 'PLC-01', role: Role.PLACEMENT_OFFICER, route: '/placement-officer', title: 'Placement Cell', purpose: 'Recruitment drives, CGPA/arrear eligibility and registrations', friendlyHint: 'Publish campus placement drives and review eligible students.', navGroup: 'Placement', phase: 'P7', icon: 'GraduationCap' },
  { id: 'ITA-01', role: Role.IT_ADMINISTRATOR, route: '/it-admin', title: 'IT & Device Health', purpose: 'System telemetry, attendance devices and integration logs', friendlyHint: 'Monitor server health and RFID/biometric device sync without academic PII.', navGroup: 'IT Ops', phase: 'P8', icon: 'HardDrive' },
  { id: 'GRV-01', role: Role.GRIEVANCE_OFFICER, route: '/grievance-officer', title: 'Grievance Desk', purpose: 'Assigned grievances, investigations and escalations', friendlyHint: 'Track, escalate, and resolve campus complaints cleanly.', navGroup: 'Grievance', phase: 'P7', icon: 'MessageSquareWarning' },
  { id: 'AUD-01', role: Role.INTERNAL_AUDITOR, route: '/internal-auditor', title: 'Internal Audit', purpose: 'Immutable audit trail, policy compliance and RBAC inspection', friendlyHint: 'Strictly read-only compliance inspection across all changes.', navGroup: 'Audit', phase: 'P8', icon: 'ShieldCheck' },
  { id: 'AOP-01', role: Role.ATTENDANCE_OPERATOR, route: '/attendance-operator', title: 'Device Sync & Exceptions', purpose: 'Simulate/monitor RFID & biometric verified events (no raw templates)', friendlyHint: 'Monitor biometric/RFID terminals; raw templates are never stored.', navGroup: 'Devices', phase: 'P4', icon: 'ScanLine' },

  // Student & Parent
  { id: 'STU-01', role: Role.STUDENT, route: '/student', title: 'Home', purpose: 'Attendance, published marks, timetable and notices', friendlyHint: 'Your Prathyusha R2024 overview at a glance.', navGroup: 'Home', phase: 'P4', bottomNav: true, icon: 'Home' },
  { id: 'STU-02', role: Role.STUDENT, route: '/student/attendance', title: 'Attendance', purpose: 'Attendance % (75% rule, H+/H/M/L band) and QR check-in', friendlyHint: 'Scan live class QR codes and stay above 75% to avoid SA detention.', navGroup: 'Academics', phase: 'P4', bottomNav: true, icon: 'CalendarCheck' },
  { id: 'STU-03', role: Role.STUDENT, route: '/student/results', title: 'Marks & Results', purpose: 'Official published internal marks, semester GPA/CGPA & arrears', friendlyHint: 'Only official published marks appear here (>=45% ESE & >=50% Total).', navGroup: 'Academics', phase: 'P5', bottomNav: true, icon: 'Award' },
  { id: 'STU-04', role: Role.STUDENT, route: '/student/fees', title: 'Fees & Receipts', purpose: 'Fee bills and paid receipts', friendlyHint: 'View pending counter fees and download paid receipts.', navGroup: 'Services', phase: 'P7', bottomNav: true, icon: 'CreditCard' },
  { id: 'STU-05', role: Role.STUDENT, route: '/student/services', title: 'Campus Services', purpose: 'Library, hostel, transport, placement, certificates & complaints', friendlyHint: 'Request bonafide certificates, register for drives, or report issues.', navGroup: 'Services', phase: 'P7', icon: 'MessageSquare' },

  { id: 'PAR-01', role: Role.PARENT, route: '/parent', title: 'Child Summary', purpose: 'Verified linked children overview', friendlyHint: 'Switch between institution-verified linked children.', navGroup: 'Home', phase: 'P4', bottomNav: true, icon: 'Home' },
  { id: 'PAR-02', role: Role.PARENT, route: '/parent/attendance', title: 'Attendance', purpose: 'Child attendance %, R2024 bands & leave status', friendlyHint: 'Track your child attendance and shortage alerts.', navGroup: 'Academics', phase: 'P4', bottomNav: true, icon: 'CalendarCheck' },
  { id: 'PAR-03', role: Role.PARENT, route: '/parent/results', title: 'Published Marks', purpose: 'Official published exam marks & GPA/CGPA only', friendlyHint: 'Unpublished draft marks stay strictly hidden.', navGroup: 'Academics', phase: 'P5', bottomNav: true, icon: 'Award' },
  { id: 'PAR-04', role: Role.PARENT, route: '/parent/fees', title: 'Fees & Receipts', purpose: 'Child fee bills & receipts', friendlyHint: 'Download receipts for completed payments.', navGroup: 'Services', phase: 'P7', bottomNav: true, icon: 'CreditCard' },

  // Digital Marketing (#29)
  { id: 'MKT-01', role: Role.DIGITAL_MARKETING, route: '/digital-marketing', title: 'Marketing Home', purpose: 'Aggregate campaign performance, spend & intake funnels (zero PII)', friendlyHint: 'Manage institutional campaigns, track INR spend, and inspect aggregate funnels.', navGroup: 'Marketing', phase: 'P6', icon: 'TrendingUp' },
  { id: 'MKT-02', role: Role.DIGITAL_MARKETING, route: '/digital-marketing/campaigns', title: 'Campaigns & Spend', purpose: 'Create campaigns and record promotional INR spend', friendlyHint: 'Spend records are operational marketing records and never modify student fees.', navGroup: 'Marketing', phase: 'P6', icon: 'BarChart2' },
  { id: 'MKT-03', role: Role.DIGITAL_MARKETING, route: '/digital-marketing/imports', title: 'CSV Imports', purpose: 'Import campaign & spend CSV batches with duplicate checks', friendlyHint: 'Preview row validation errors cleanly before committing batches.', navGroup: 'Marketing', phase: 'P6', icon: 'Upload' },
  { id: 'MKT-04', role: Role.DIGITAL_MARKETING, route: '/digital-marketing/funnel', title: 'Funnel Analytics', purpose: 'Source conversion, CPL & Cost-Per-Admission aggregates', friendlyHint: 'Subgroups under 5 leads are automatically suppressed to protect applicant privacy.', navGroup: 'Reports', phase: 'P6', icon: 'FileText' },

  // Admission Counsellor (#30)
  { id: 'CNS-01', role: Role.ADMISSION_COUNSELLOR, route: '/admission-counsellor', title: 'Counsellor Desk', purpose: 'Today, Overdue, Upcoming & My Assigned Leads queue', friendlyHint: 'Follow up with your assigned applicants cleanly and log visit outcomes.', navGroup: 'Admissions', phase: 'P6', icon: 'PhoneCall' },
  { id: 'CNS-02', role: Role.ADMISSION_COUNSELLOR, route: '/admission-counsellor/leads', title: 'Assigned Leads', purpose: 'Update permitted contact notes, opt-outs & hand off to Admission Officer', friendlyHint: 'Submit verified applications to the Admission Officer queue.', navGroup: 'Admissions', phase: 'P6', icon: 'UserPlus' },
];

export { ROLE_DISPLAY_NAMES };
