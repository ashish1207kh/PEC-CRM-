# CAMPUSONE — Phase 0 Master Engineering Audit & Architecture Blueprint
**Institution:** Prathyusha Engineering College (Autonomous), Aranvoyalkuppam, Tiruvallur, Chennai – 602 025  
**Website:** https://prathyusha.edu.in/

---

## A. Current Repository Assessment (`C:\Users\Ashish\.gemini\antigravity\scratch\campusone`)

### Completed Foundation & UI
- **Monorepo**: `pnpm@9.15.0` workspaces + Turborepo (`apps/api`, `apps/web`, `apps/mobile`, `packages/shared-types`, `services/ai-engine`), Docker Compose (`postgres:16-alpine`, `redis:7-alpine`, `cgr.dev/chainguard/minio:latest`), GitHub Actions CI.
- **Backend (`apps/api`, NestJS 10 + Prisma 6 + PostgreSQL 16)**:
  - `FORCE ROW LEVEL SECURITY` enforced via transaction-local `app.current_institution_id` (`campusone_app` non-owner role) across 32 existing tables.
  - Argon2id password hashing, `httpOnly` JWT + refresh token rotation + CSRF protection, TOTP MFA + 6 single-use recovery codes, rate limiting (`@nestjs/throttler`), deny-by-default `RolesGuard`, horizontal/vertical scope checks on Student/Parent records, audit logging.
  - Existing modules: `auth`, `setup`, `crm`, `college`, `attendance`, `marks`, `services` (invoices, complaints, mess feedback, notifications, audit logs).
  - Existing tests: `apps/api/test/campusone.spec.ts` (`3/3` passing Vitest tests).
- **Web (`apps/web`, Next.js 15 + Tailwind CSS + Self-Hosted `@fontsource/inter` + Recharts)**:
  - Official PEC branding extracted from `https://prathyusha.edu.in/` (`#981A1E` crimson, `#110C2D` deep indigo-navy, local `public/pec-logo.png`, WCAG 2.2 AA verified).
  - Dedicated per-portal login pages (`/[role]/login`), strict RBAC route shell (`PortalShell`), separate role/section App Router pages (`/[role]`, `/[role]/[section]`, `/profile`, `/notifications`, `/search`, `/help`, `/privacy`), `/design-system`, `/flows`.
- **AI Engine (`services/ai-engine`)**: FastAPI + OpenCV + PaddleOCR skeleton (`main.py`, `evaluate.py`).
- **Mobile (`apps/mobile`)**: Expo 52 initial shell + `expo-secure-store`.

### Missing / Gaps vs Master Engineering Prompt
1. **Roles & Granular RBAC**: Current `Role` enum covers 12 roles; needs expansion to **all 28 roles** + **15 actions** (`VIEW`..`REOPEN_APPROVED`) + **9 scopes** (`INSTITUTION`..`ASSIGNED_CASES`) + DB-backed `roles`, `permissions`, `user_roles`, `role_permissions`, `user_scope_assignments`, temporary delegated permissions with expiry, and admin role-permission assignment UI.
2. **Institutional Policy & Compliance Engine**: Currently uses static rule hints; needs full DB-backed `institutional_policies`, `policy_versions`, `policy_approvals`, R2024/R2023 autonomous rule parameters (CAM 40/50/60 splits, Box-Cox relative grading vs <=30 fixed grading, 3-attempt CAM expiry, 75% attendance / 65–74% DCC medical relaxation / `SA` & `WD` codes, no-OD rule), and Compliance Dashboard.
3. **Additional ERP Modules (Part 5)**: Needs full backend + UI for **Programme/Batch lifecycle**, **Class Advisor & DCC workflows**, **Hostel Management**, **Transport Management**, **Library Management**, **Placement Management**, **Certificate Requests**, **Student Discipline**, **Attendance Devices (`attendance_devices`)**, **Mess Inspections (`mess_inspections`)**, **Approval Workflows (`approval_workflows`, `approval_steps`)**, **Integration Configs (`integration_configs`)**, and **Marks Templates (`marks_templates`, `marks_uploads`, `marks_extractions`, `marks_approvals`)**.
4. **Mobile (`apps/mobile`) & AI Engine (`services/ai-engine`)**: Expo mobile views + BullMQ background jobs + TrOCR/PaddleOCR template alignment & evaluation metrics need full implementation.

---

## B. Proposed System Architecture
- **Architectural Style**: **Modular Monolith (`apps/api`) + Dedicated AI Service (`services/ai-engine`)**, backed by PostgreSQL 16 (RLS), Redis + BullMQ, and MinIO S3 private object storage with signed download URLs. No unnecessary microservices.
- **Backend Layering**: `Controller (DTO + Guards) -> Policy & RBAC Engine -> Service (Domain Rules) -> Repository (Prisma + Transaction-Scoped RLS)`.
- **Security & Observability**:
  - HTTPS via reverse proxy, Argon2id, `httpOnly` + `SameSite=Lax` cookies, CSRF header check, TOTP MFA on privileged roles, ClamAV/magic-byte file validation, OpenTelemetry metrics/traces -> Grafana.
- **Authorization Context Flow**: Every request resolves `institution_id`, `user_id`, active `user_roles`, `role_permissions`, and `user_scope_assignments` strictly server-side from the signed session/JWT.

---

## C. Detailed RBAC Matrix (28 Roles × 15 Actions × 9 Scopes)
*(Full database-backed permission registry replaces static role lists. Multi-role permissions combine additively within each role's assigned `scope`.)*

| Role | Primary Access Scope | Key Allowed Actions | Strict Deny Boundaries |
| :--- | :--- | :--- | :--- |
| 1. `PLATFORM_OWNER` | Platform (`tenant_registry`) | `VIEW, CREATE, CONFIGURE, AUDIT` (Infra/Tenants) | No default access to college academic/fee/student PII |
| 2. `INSTITUTION_SUPER_ADMIN` | `INSTITUTION` | `VIEW..CONFIGURE, AUDIT` (Setup, Roles, Users, Policies) | Cannot tamper immutable audit logs or auto-publish marks |
| 3. `MANAGEMENT_ADMIN` | `INSTITUTION` | `VIEW, EXPORT` (Executive analytics & finance summaries) | Read-only; no `EDIT/DELETE/PUBLISH` |
| 4. `PRINCIPAL` | `INSTITUTION` | `VIEW, APPROVE, REJECT, REOPEN_APPROVED, PUBLISH, EXPORT` | Cannot alter raw audit logs |
| 5. `VICE_PRINCIPAL` | `INSTITUTION` | `VIEW, APPROVE, REJECT, ASSIGN, EXPORT` | Academic & student welfare escalations |
| 6. `DEAN` | `PROGRAMME` / `INSTITUTION` | `VIEW, CONFIGURE, APPROVE, EXPORT` | Academic regulations & research/curriculum scope |
| 7. `REGISTRAR` | `INSTITUTION` | `VIEW, CREATE, EDIT, APPROVE, EXPORT` | Official enrolment, certificates, university compliance |
| 8. `ADMIN_OFFICER` | `INSTITUTION` | `VIEW, CREATE, EDIT, ASSIGN` | Non-exam general administration & notices |
| 9. `HOD` | `DEPARTMENT` | `VIEW, CREATE, EDIT_DRAFT, APPROVE, REJECT, ASSIGN, EXPORT` | Scoped strictly to own department |
| 10. `PROGRAMME_COORDINATOR` | `PROGRAMME` | `VIEW, CREATE, EDIT_DRAFT, SUBMIT, EXPORT` | Scoped to assigned programme curriculum/electives |
| 11. `FACULTY` | `SUBJECT` + `SECTION` | `VIEW, CREATE, EDIT_DRAFT, SUBMIT` (Attendance, Marks, AI Upload) | Assigned subjects/sections only; cannot `PUBLISH` |
| 12. `CLASS_ADVISOR` | `SECTION` / `BATCH` | `VIEW, EDIT_DRAFT, SUBMIT, EXPORT` (Section progress, DCC notes) | Assigned section only |
| 13. `EXAM_CONTROLLER` | `INSTITUTION` | `VIEW, CREATE, EDIT, APPROVE, REJECT, PUBLISH, REOPEN_APPROVED, EXPORT` | Controls COE schedules, Box-Cox/fixed grading, result publish |
| 14. `EXAM_CELL_STAFF` | `INSTITUTION` | `VIEW, CREATE, EDIT_DRAFT, SUBMIT, EXPORT` | Cannot `PUBLISH` final results without COE authorization |
| 15. `ADMISSION_OFFICER` | `INSTITUTION` | `VIEW, CREATE, EDIT, SUBMIT, ASSIGN, EXPORT` | Admissions CRM, doc verify, register number generation |
| 16. `ACCOUNTS_MANAGER` | `INSTITUTION` | `VIEW, CREATE, EDIT, APPROVE, REJECT, CONFIGURE, EXPORT` | Fee structures, refund approvals, reconciliation; no exam marks |
| 17. `ACCOUNTS_STAFF` | `INSTITUTION` | `VIEW, CREATE, EXPORT` (Counter receipts, invoices) | Cannot `DELETE` transactions or view confidential marks |
| 18. `LIBRARIAN` | `INSTITUTION` | `VIEW, CREATE, EDIT` (Catalogue, issue/return, library fines) | Library module only |
| 19. `HOSTEL_WARDEN` | `ASSIGNED_CASES` / Hostel | `VIEW, CREATE, EDIT, ASSIGN` (Rooms, hostel attendance, tickets) | Hostel scope only |
| 20. `TRANSPORT_MANAGER` | `INSTITUTION` | `VIEW, CREATE, EDIT, ASSIGN` (Vehicles, routes, bus passes) | Transport module only |
| 21. `MESS_MANAGER` | `INSTITUTION` | `VIEW, CREATE, EDIT, APPROVE` (Menus, hygiene inspections, mess tickets) | Mess module only |
| 22. `PLACEMENT_OFFICER` | `INSTITUTION` | `VIEW, CREATE, EDIT, ASSIGN, EXPORT` (Drives, eligibility, offers) | Placement module only |
| 23. `IT_ADMINISTRATOR` | `INSTITUTION` | `VIEW, CREATE, EDIT, CONFIGURE` (Devices, integrations, logs, support) | No default access to marks or fee ledgers |
| 24. `GRIEVANCE_OFFICER` | `ASSIGNED_CASES` | `VIEW, EDIT, ASSIGN, APPROVE` (Investigation, escalation, closure) | Assigned grievances only |
| 25. `INTERNAL_AUDITOR` | `INSTITUTION` | `VIEW, AUDIT, EXPORT` (Read-only compliance & audit trails) | Strictly read-only (`CREATE/EDIT/DELETE` denied) |
| 26. `ATTENDANCE_OPERATOR` | `INSTITUTION` | `VIEW, CREATE, SUBMIT` (Device sync & exception logs) | Cannot alter official marks or fee records |
| 27. `STUDENT` | `INDIVIDUAL` | `VIEW, CREATE` (Own attendance/marks/fees, leave, complaints, certs) | Strictly own records; published marks only |
| 28. `PARENT` | `LINKED_INDIVIDUAL` | `VIEW, CREATE` (Linked child attendance/published marks/fees, tickets) | Strictly verified linked children only |

---

## D. Complete Module Inventory (38 Modules)
1. Auth & User Management | 2. Institution Config | 3. Department Management | 4. Course & Programme | 5. Batch & Section | 6. Admission & Registration | 7. Faculty Management | 8. Parent Linking | 9. Academic Year | 10. Semester | 11. Subject Allocation | 12. Timetable | 13. Attendance | 14. QR Attendance | 15. RFID Integration | 16. Biometric Device Integration | 17. Examination | 18. Internal Assessment | 19. AI Marksheet Recognition | 20. Marks Approval | 21. End-Semester Results | 22. GPA & CGPA | 23. Fee Management | 24. Payment Integration | 25. Complaint Management | 26. Mess Management | 27. Food Quality Feedback | 28. Hostel Management | 29. Transport Management | 30. Library Management | 31. Placement Management | 32. Certificate Requests | 33. Leave Management | 34. Notifications | 35. Institutional Analytics | 36. Audit & Compliance | 37. Reports & Exports | 38. Policy Configuration.

---

## E. Institutional Policy Discovery Report (`https://prathyusha.edu.in/`)
*(Summarized cleanly; full structured register in [docs/policy-register.md](policy-register.md))*
- **Verified Official Sources Retrieved**:
  - `REGULATIONS2024ug.pdf` (Academic Regulations 2024 V2.0 — B.E./B.Tech, approved 27 Sep 2024)
  - `Academic-calendar26-27.pdf`, `HR-Policy-2025-26.pdf`, `Hostel-Rules-2023-24updated.pdf`, COE Timetables & Circulars (`https://prathyusha.edu.in/coe/`)
- **Key Verified R2024 UG Rules**:
  - **Attendance (`Clause 10`)**: `75%` minimum per course/semester; **OD eliminated** (25% margin covers co/extra-curriculars); `65%–74%` medical/sports/NCC/NSS exemption only with DCC recommendation + HoI prior approval; `<75%` after exemption triggers `SA` (prevented from ESE, re-register). Attendance gives **0 marks in CAM** (`Clause 14.2.1.4`). Letter codes: `H+ >=95%`, `H 85-94%`, `M 75-84%`, `L <75%`.
  - **Evaluation Splits (`Clause 14.1`)**: Theory `40% CAM + 60% ESE`; Integrated `50% CAM + 50% ESE`; Practical/Project `60% CAM + 40% ESE`. Theory CAM = Unit Tests (2.5 + 2.5) + Internal Tests (10 + 10) + Assignments/Presentations/Minor Project (15).
  - **CAM Expiry (`Clause 11.2.2`)**: Valid for 3 attempts (1 regular + 2 arrears); from 4th attempt, **100% ESE** determines grade.
  - **Passing & Grading (`Clauses 15, 17`)**: `>=45%` in ESE **and** `>=50%` combined total. Relative grading (`BOX-COX`) when strength `>30`; Absolute grading (`O:91-100`, `A+:81-90`, `A:71-80`, `B+:61-70`, `B:56-60`, `C:50-55`, `U:<50`) when `<=30`.
- **Flagged Requiring Institutional Confirmation (Not Yet Parsed / Missing)**:
  - `REGULATIONS2024pg.pdf`, `regulations-2023_final_25.10.2023.pdf` (for 2023 batch), `HR-Policy-2025-26.pdf` (exact staff leave quotas), `Hostel-Rules-2023-24updated.pdf`, Fee/Fine/Refund rules, Library/Transport rules, and Student Code of Conduct Handbook.

---

## F. Database ER Diagram (All Core & Extended Entities)
```mermaid
erDiagram
  institutions ||--o{ campuses : owns
  institutions ||--o{ departments : owns
  institutions ||--o{ programmes : offers
  programmes ||--o{ batches : groups
  batches ||--o{ sections : divides
  institutions ||--o{ users : owns
  users ||--o{ user_roles : holds
  roles ||--o{ user_roles : assigned
  roles ||--o{ role_permissions : grants
  permissions ||--o{ role_permissions : defines
  users ||--o{ user_scope_assignments : scoped_by
  users ||--o{ student_profiles : extends
  users ||--o{ faculty_profiles : extends
  users ||--o{ parent_profiles : extends
  student_profiles ||--o{ student_parents : linked_to
  parent_profiles ||--o{ student_parents : links
  institutions ||--o{ institutional_policies : governs
  institutional_policies ||--o{ policy_versions : versions
  policy_versions ||--o{ policy_approvals : approved_by
  sections ||--o{ timetable_entries : schedules
  sections ||--o{ attendance_sessions : tracks
  attendance_sessions ||--o{ attendance_records : captures
  attendance_devices ||--o{ attendance_records : emits
  subjects ||--o{ assessments : defines
  assessments ||--o{ assessment_components : splits
  assessments ||--o{ marks : records
  marks_templates ||--o{ marks_uploads : formats
  marks_uploads ||--o{ marks_extractions : ai_reads
  marks_extractions ||--o{ marks_approvals : human_approves
  students ||--o{ semester_results : earns
  semester_results ||--o{ result_subjects : details
  fee_categories ||--o{ fee_invoices : bills
  fee_invoices ||--o{ fee_transactions : settles
  users ||--o{ complaints : raises
  complaints ||--o{ complaint_assignments : routed
  complaints ||--o{ complaint_updates : logs
  users ||--o{ mess_feedback : rates
  institutions ||--o{ mess_inspections : audits
  institutions ||--o{ hostel_allocations : manages
  institutions ||--o{ transport_routes : manages
  institutions ||--o{ library_books : manages
  institutions ||--o{ placement_drives : runs
  users ||--o{ certificate_requests : requests
```

---

## G. UI/UX Design Direction (`https://prathyusha.edu.in/`)
- **Brand Identity**: Prathyusha Crimson (`#981A1E` primary, `#A90F0F` accent highlight), Deep Indigo-Navy (`#110C2D` secondary/accent), Clean White surface (`#FFFFFF`), Soft Slate canvas (`#F8FAFC`), self-hosted PEC official crest/header logo (`public/pec-logo.png`), self-hosted `Inter` font.
- **Role-First Ergonomics**: Every one of the 28 roles gets a clean, dedicated dashboard and separate URL routes (`/[role]`, `/[role]/[section]`), strict backend-driven navigation, breadcrumbs, global search, notification drawer, light/dark modes, and WCAG 2.2 AA compliance.

---

## H. Phase-Wise Development Plan (Phases 0–8)
- **Phase 0 (Current)**: Repository audit, official policy discovery (`REGULATIONS2024ug.pdf`), architecture, 28-role RBAC matrix, full ER blueprint.
- **Phase 1**: Architecture, Design System polish, full DB schema migration + RLS policies for all 45+ tables.
- **Phase 2 (Foundation & Auth/RBAC)**: 28 roles, 15 actions, 9 scopes, `user_roles`, `role_permissions`, `user_scope_assignments`, temporary delegated permissions with expiry, permission admin UI, MFA, sessions, audit logging.
- **Phase 3 (Academic Foundation & Policy Engine)**: Policy Engine CRUD + versioning + compliance dashboard + R2024 UG/R2023/PG seeded draft policies, Departments/Programmes/Batches/Sections/Students/Faculty/Parent linking/Timetable.
- **Phase 4 (Attendance)**: Policy-driven calculation, Manual <1m roll call, Dynamic QR, RFID/Biometric `attendance_devices` adapters, corrections & leave exemptions, shortage alerts (`SA` / `H+`/`H`/`M`/`L`).
- **Phase 5 (Examinations & AI Marksheet Recognition)**: Assessment components (40/60, 50/50, 60/40), marks approval chain, Box-Cox relative vs <=30 fixed grading, 3-attempt CAM expiry, Python FastAPI + OpenCV + PaddleOCR/TrOCR worker + BullMQ queue + template & side-by-side human approval.
- **Phase 6 (Student, Parent & Core Services)**: Fees/Transactions/Reconciliation, Complaints/Grievance escalation, Mess menus/inspections, Notifications.
- **Phase 7 (Advanced ERP Modules & Mobile)**: Hostel, Transport, Library, Placement, Certificate Requests, Expo Mobile (`apps/mobile`) for Android & iOS.
- **Phase 8 (Testing, Security & Production)**: RBAC/Academic/AI/Load tests, security audit, OpenTelemetry/Grafana, encrypted backups, deployment & user manuals.
