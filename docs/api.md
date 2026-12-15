# CampusOne — REST API Endpoints (`/api/v1`) Mapped to Screen IDs

| Endpoint | Method | Screen IDs | Purpose |
| :--- | :--- | :--- | :--- |
| `/auth/login`, `/auth/activate`, `/auth/forgot-password` | `POST` | `SHR-01,02,03` | Auth, first-time activation, admin reset request |
| `/auth/refresh`, `/auth/logout`, `/auth/switch-role` | `POST` | `SHR-01,04` | Rotating httpOnly cookies + dual-role switching |
| `/auth/mfa/setup`, `/auth/mfa/verify`, `/auth/sessions`, `/auth/login-history` | `GET/POST` | `SHR-04` | TOTP MFA, recovery codes, session & login history |
| `/privacy/consents`, `/privacy/corrections` | `GET/POST` | `SHR-08` | DPDP parental consent records & correction requests |
| `/super-admin/health`, `/super-admin/institutions`, `/super-admin/modules`, `/super-admin/backups` | `GET/POST/PATCH` | `SUP-01..08` | Infra metrics, tenant onboarding, dept pilot switches, backups |
| `/setup/overview`, `/setup/{departments,courses,regulations,batches,sections,subjects,allocations}` | `GET/POST/PATCH` | `ADM-02,03` | Academic structure & college rules |
| `/college/students`, `/college/students/import`, `/college/parents/link`, `/college/parent/children` | `GET/POST` | `ADM-04,05, FAC-03, PAR-01` | People CRUD, 5-step import wizard, parent linking |
| `/crm/enquiries`, `/crm/enquiries/:id/stage`, `/crm/enquiries/:id/convert`, `/crm/reports/sources` | `GET/POST/PATCH` | `ADR-01..05, MGT-02` | Admissions pipeline & zero-retype conversion |
| `/timetable`, `/timetable/substitutions`, `/calendar/holidays` | `GET/POST/PATCH` | `ADM-07, HOD-03, FAC-02, STU-02` | Clash-checked timetable, substitutions & holidays |
| `/attendance/sessions`, `.../mark-bulk`, `.../rotate-qr`, `/attendance/qr/scan`, `/attendance/corrections`, `/attendance/leave`, `/attendance/device/simulate` | `GET/POST/PATCH` | `FAC-04, HOD-04, STU-03, PRI-03` | Fast roll call, rotating QR, corrections, leave, RFID sim |
| `/marks/assessments`, `/marks/entry`, `/marks/:id/state`, `/marks/student/:id`, `/marks/import-university` | `GET/POST` | `FAC-05, HOD-06, EXM-01..06, STU-04, PAR-03` | Versioned marks, approvals, Anna Univ GPA/CGPA |
| `/marks/ai-scans`, `/marks/ai-scans/:assessmentId`, `/marks/ai-scans/:scanId/approve` | `GET/POST` | `FAC-06` | Local FastAPI/PaddleOCR sheet scan & human review |
| `/fees/structures`, `/fees/invoices`, `/fees/invoices/:id/pay-counter`, `/fees/cancellations`, `/fees/day-close` | `GET/POST` | `ACC-01..05, STU-05, PAR-04` | Counter payments, receipts, cancellations & day close |
| `/services/complaints`, `.../escalate`, `/services/mess-menu`, `/services/mess-feedback`, `/services/notifications`, `/services/audit-logs`, `/reports/export` | `GET/POST` | `MES-01..05, SHR-05, SUP-07, MGT-06` | Complaints, mess, notifications, audit log, CSV/PDF |
