# CampusOne — Screen Inventory (Generated from `src/registry/screens.ts`)

| Screen ID | Role | Route | Title | Nav Group | Purpose | Phase |
| :--- | :--- | :--- | :--- | :--- | :--- | :---: |
| **SHR-01** | ALL | `/` | Sign In | Account | Sign in with your college email and password | P1 |
| **SHR-02** | ALL | `/activate` | Activate Account | Account | First-time password setup and privacy consent | P1 |
| **SHR-03** | ALL | `/forgot-password` | Reset Password Request | Account | Ask the college office to reset a forgotten password | P1 |
| **SHR-04** | ALL | `/profile` | My Profile & Security | Account | Update password, two-step verification, and signed-in devices | P1 |
| **SHR-05** | ALL | `/notifications` | Alerts & Updates | Account | See new notices, marks updates, and reminders | P7 |
| **SHR-06** | ALL | `/search` | Search College | Account | Find students, staff, enquiries, or receipts quickly | P2 |
| **SHR-07** | ALL | `/help` | Help & Android App | Account | Simple step-by-step guides, Wi-Fi certificate & Android app download | P8 |
| **SHR-08** | ALL | `/privacy` | Privacy & Consent | Account | How the college protects student data and guardian permissions | P1 |
| **SHR-09** | ALL | `/offline` | Connection & Error Help | Account | Helpful messages when off campus Wi-Fi or under maintenance | P1 |
| **SUP-01** | PLATFORM_OWNER | `/super-admin` | Platform Health | Platform | Server telemetry, tenants and isolated tenant status | P1 |
| **SUP-02** | PLATFORM_OWNER | `/super-admin/modules` | Tenant Modules | Platform | Configure pilot feature switches and tenant limits | P2 |
| **ADM-01** | INSTITUTION_SUPER_ADMIN | `/college-admin` | Admin Home | Home | Overview of departments, students, and pending tasks | P1 |
| **ADM-02** | INSTITUTION_SUPER_ADMIN | `/college-admin/branding` | College Details & Rules | Setup | Update college profile, departments, and settings | P2 |
| **ADM-03** | INSTITUTION_SUPER_ADMIN | `/college-admin/permissions` | RBAC Matrix & Delegations | Security | Assign permissions across 28 roles, scopes and temporary delegations | P2 |
| **ADM-04** | INSTITUTION_SUPER_ADMIN | `/college-admin/policies` | Policy & Compliance Center | Compliance | Review verified R2024 rules and approve draft regulations | P3 |
| **ADM-05** | INSTITUTION_SUPER_ADMIN | `/college-admin/people` | Students & Staff | People | Find students, link verified parents, and promote batches | P2 |
| **ADM-06** | INSTITUTION_SUPER_ADMIN | `/college-admin/import` | Upload Student Sheet | People | Import students from an Excel or CSV file with row-level checks | P2 |
| **ADM-07** | INSTITUTION_SUPER_ADMIN | `/college-admin/users` | Passwords & Logins | Security | Create user logins and resolve forgot-password requests | P1 |
| **ADM-08** | INSTITUTION_SUPER_ADMIN | `/college-admin/calendar` | Holidays & Notices | Academics | Set holidays, exam dates, and campus announcements | P4 |
| **MGT-01** | MANAGEMENT_ADMIN | `/management` | Executive Summary | Executive | View admissions, attendance, marks, and fee summaries | P7 |
| **MGT-02** | MANAGEMENT_ADMIN | `/management/reports` | Download Reports | Executive | Export institutional summaries cleanly | P7 |
| **PRI-01** | PRINCIPAL | `/principal` | Principal Home | Home | Institution overview, approvals, shortages and compliance | P7 |
| **PRI-02** | PRINCIPAL | `/principal/policies` | Policy Approvals | Compliance | Approve R2024 regulations and DCC exemptions | P3 |
| **PRI-03** | PRINCIPAL | `/principal/complaints` | Escalated Grievances | Operations | Handle urgent campus and hostel escalations | P7 |
| **VPR-01** | VICE_PRINCIPAL | `/vice-principal` | Vice Principal Desk | Home | Academic administration and escalated grievances | P7 |
| **DEA-01** | DEAN | `/dean` | Dean — Regulations & R2024 | Academics | Autonomous curriculum, regulations and policy compliance | P3 |
| **REG-01** | REGISTRAR | `/registrar` | Registrar & Certificates | Records | Official student records, parent verification and bonafide requests | P7 |
| **AOF-01** | ADMIN_OFFICER | `/admin-officer` | Admin Officer | Operations | Campus circulars, certificate coordination and general office tasks | P7 |
| **HOD-01** | HOD | `/hod` | Department Home | Home | Department students, faculty workload and mark approvals | P4 |
| **HOD-02** | HOD | `/hod/timetable` | Build Timetable | Department | Clash-free weekly timetable and substitutions | P4 |
| **HOD-03** | HOD | `/hod/attendance` | Shortages & Fixes | Attendance | Approve corrections, leave and R2024 SA shortages | P4 |
| **HOD-04** | HOD | `/hod/marks` | Approve Marks | Exams | Verify faculty internal marks and forward to Exam Cell | P5 |
| **PGC-01** | PROGRAMME_COORDINATOR | `/programme-coordinator` | Programme Coordinator | Academics | Programme curriculum, NBA mapping and elective allocations | P3 |
| **CAD-01** | CLASS_ADVISOR | `/class-advisor` | Class Advisor Desk | Section | Assigned section progress, DCC notes and shortage counseling | P4 |
| **FAC-01** | FACULTY | `/faculty` | Today | Teaching | Assigned classes, fast attendance and internal marks | P4 |
| **FAC-02** | FACULTY | `/faculty/attendance` | Mark Attendance | Teaching | Present by default — tap absent students or show rotating QR | P4 |
| **FAC-03** | FACULTY | `/faculty/marks` | Enter Marks | Exams | R2024 marks entry with Excel paste & draft save | P5 |
| **FAC-04** | FACULTY | `/faculty/ai-review` | AI Marksheet Review | Exams | Upload boxed marksheet & verify confidence side-by-side | P6 |
| **FAC-05** | FACULTY | `/faculty/timetable` | My Timetable | Teaching | Assigned weekly schedule | P4 |
| **COE-01** | EXAM_CONTROLLER | `/exam-controller` | Controller of Examinations | COE | Validate results, trigger Box-Cox/Fixed grading and publish | P5 |
| **EXM-01** | EXAM_CELL_STAFF | `/exam-cell` | Exam Cell Staff | Exams | Verification queues and marks validation (no auto-publish) | P5 |
| **ADR-01** | ADMISSION_OFFICER | `/admissions` | Admissions CRM | CRM | Enquiry pipeline, follow-ups and 1-click convert to student | P3 |
| **ADR-02** | ADMISSION_OFFICER | `/admissions/reports` | Source Reports | Reports | Conversion funnel by source | P3 |
| **ACM-01** | ACCOUNTS_MANAGER | `/accounts-manager` | Accounts Manager | Finance | Fee structures, cancellation approvals & financial reconciliation | P7 |
| **ACC-01** | ACCOUNTS_STAFF | `/accounts` | Accounts Counter | Finance | Student invoices, cash/DD/cheque receipts and dues | P7 |
| **LIB-01** | LIBRARIAN | `/librarian` | Library Catalogue | Library | Books, issue/return tracking and overdue fines | P7 |
| **HWD-01** | HOSTEL_WARDEN | `/hostel-warden` | Hostel & Rooms | Hostel | Hostel block room allocations and resident support | P7 |
| **TRM-01** | TRANSPORT_MANAGER | `/transport-manager` | Campus Transport | Transport | College buses, routes and seat capacity | P7 |
| **MES-01** | MESS_MANAGER | `/mess` | Mess & Dining | Mess | Daily menus, student ratings and kitchen hygiene inspections | P7 |
| **PLC-01** | PLACEMENT_OFFICER | `/placement-officer` | Placement Cell | Placement | Recruitment drives, CGPA/arrear eligibility and registrations | P7 |
| **ITA-01** | IT_ADMINISTRATOR | `/it-admin` | IT & Device Health | IT Ops | System telemetry, attendance devices and integration logs | P8 |
| **GRV-01** | GRIEVANCE_OFFICER | `/grievance-officer` | Grievance Desk | Grievance | Assigned grievances, investigations and escalations | P7 |
| **AUD-01** | INTERNAL_AUDITOR | `/internal-auditor` | Internal Audit (Read-Only) | Audit | Immutable audit trail, policy compliance and RBAC inspection | P8 |
| **AOP-01** | ATTENDANCE_OPERATOR | `/attendance-operator` | Device Sync & Exceptions | Devices | Simulate/monitor RFID & biometric verified events (no raw templates) | P4 |
| **STU-01** | STUDENT | `/student` | Home | Home | Attendance, published marks, timetable and notices | P4 |
| **STU-02** | STUDENT | `/student/attendance` | Attendance | Academics | Attendance % (75% rule, H+/H/M/L band) and QR check-in | P4 |
| **STU-03** | STUDENT | `/student/results` | Marks & Results | Academics | Official published internal marks, semester GPA/CGPA & arrears | P5 |
| **STU-04** | STUDENT | `/student/fees` | Fees & Receipts | Services | Fee bills and paid receipts | P7 |
| **STU-05** | STUDENT | `/student/services` | Campus Services | Services | Library, hostel, transport, placement, certificates & complaints | P7 |
| **PAR-01** | PARENT | `/parent` | Child Summary | Home | Verified linked children overview | P4 |
| **PAR-02** | PARENT | `/parent/attendance` | Attendance | Academics | Child attendance %, R2024 bands & leave status | P4 |
| **PAR-03** | PARENT | `/parent/results` | Published Marks | Academics | Official published exam marks & GPA/CGPA only | P5 |
| **PAR-04** | PARENT | `/parent/fees` | Fees & Receipts | Services | Child fee bills & receipts | P7 |

Total screens registered: **63**
