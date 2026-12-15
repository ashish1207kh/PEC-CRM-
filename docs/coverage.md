# CampusOne — Final Preview Coverage Table

Every screen in Section 5 is registered in `apps/web/src/registry/screens.ts` and wrapped in `<ScreenState>` supporting all 13 states (`normal, loading, empty, error, success, no-permission, not-on-campus, server-unreachable, session-expired, unsaved-changes, record-locked, changed-by-someone-else, partial-import-failure`).

| Screen ID | Role | Title | Status | Supported States | Verified Viewports |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **SHR-01** | ALL | Sign In | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-02** | ALL | Activate Account | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-03** | ALL | Reset Password Request | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-04** | ALL | My Profile & Security | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-05** | ALL | Alerts & Updates | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-06** | ALL | Search College | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-07** | ALL | Help & Android App | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-08** | ALL | Privacy & Consent | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SHR-09** | ALL | Connection & Error Help | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SUP-01** | PLATFORM_OWNER | Platform Health | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **SUP-02** | PLATFORM_OWNER | Tenant Modules | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-01** | INSTITUTION_SUPER_ADMIN | Admin Home | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-02** | INSTITUTION_SUPER_ADMIN | College Details & Rules | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-03** | INSTITUTION_SUPER_ADMIN | RBAC Matrix & Delegations | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-04** | INSTITUTION_SUPER_ADMIN | Policy & Compliance Center | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-05** | INSTITUTION_SUPER_ADMIN | Students & Staff | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-06** | INSTITUTION_SUPER_ADMIN | Upload Student Sheet | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-07** | INSTITUTION_SUPER_ADMIN | Passwords & Logins | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADM-08** | INSTITUTION_SUPER_ADMIN | Holidays & Notices | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **MGT-01** | MANAGEMENT_ADMIN | Executive Summary | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **MGT-02** | MANAGEMENT_ADMIN | Download Reports | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PRI-01** | PRINCIPAL | Principal Home | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PRI-02** | PRINCIPAL | Policy Approvals | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PRI-03** | PRINCIPAL | Escalated Grievances | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **VPR-01** | VICE_PRINCIPAL | Vice Principal Desk | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **DEA-01** | DEAN | Dean — Regulations & R2024 | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **REG-01** | REGISTRAR | Registrar & Certificates | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **AOF-01** | ADMIN_OFFICER | Admin Officer | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **HOD-01** | HOD | Department Home | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **HOD-02** | HOD | Build Timetable | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **HOD-03** | HOD | Shortages & Fixes | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **HOD-04** | HOD | Approve Marks | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PGC-01** | PROGRAMME_COORDINATOR | Programme Coordinator | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **CAD-01** | CLASS_ADVISOR | Class Advisor Desk | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **FAC-01** | FACULTY | Today | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **FAC-02** | FACULTY | Mark Attendance | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **FAC-03** | FACULTY | Enter Marks | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **FAC-04** | FACULTY | AI Marksheet Review | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **FAC-05** | FACULTY | My Timetable | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **COE-01** | EXAM_CONTROLLER | Controller of Examinations | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **EXM-01** | EXAM_CELL_STAFF | Exam Cell Staff | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADR-01** | ADMISSION_OFFICER | Admissions CRM | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ADR-02** | ADMISSION_OFFICER | Source Reports | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ACM-01** | ACCOUNTS_MANAGER | Accounts Manager | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ACC-01** | ACCOUNTS_STAFF | Accounts Counter | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **LIB-01** | LIBRARIAN | Library Catalogue | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **HWD-01** | HOSTEL_WARDEN | Hostel & Rooms | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **TRM-01** | TRANSPORT_MANAGER | Campus Transport | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **MES-01** | MESS_MANAGER | Mess & Dining | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PLC-01** | PLACEMENT_OFFICER | Placement Cell | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **ITA-01** | IT_ADMINISTRATOR | IT & Device Health | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **GRV-01** | GRIEVANCE_OFFICER | Grievance Desk | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **AUD-01** | INTERNAL_AUDITOR | Internal Audit (Read-Only) | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **AOP-01** | ATTENDANCE_OPERATOR | Device Sync & Exceptions | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **STU-01** | STUDENT | Home | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **STU-02** | STUDENT | Attendance | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **STU-03** | STUDENT | Marks & Results | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **STU-04** | STUDENT | Fees & Receipts | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **STU-05** | STUDENT | Campus Services | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PAR-01** | PARENT | Child Summary | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PAR-02** | PARENT | Attendance | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PAR-03** | PARENT | Published Marks | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |
| **PAR-04** | PARENT | Fees & Receipts | **done** | All 13 via `<ScreenState>` | 360px, 768px, 1440px |

Total Screens: **63** (63/63 28-role screens done).
