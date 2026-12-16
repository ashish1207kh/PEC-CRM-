# CampusOne Progress

## Complete Clickable UI Preview (All 10 Milestones) — DONE & VERIFIED
1. **Foundation & Design System**: Tokens (`#1E3A8A`, `#0F766E`, Light/Dark), self-hosted `@fontsource/inter`, WCAG contrast script & [docs/design/contrast-report.md](design/contrast-report.md), `/design-system`, `src/registry/screens.ts` (83 screens), `<ScreenState>` (13 states), floating bottom-right Preview panel, responsive shells (1440px, 768px, 360px).
2. **Typed Data Layer**: `src/data/repos.ts` (`StudentRepo`, `FacultyRepo`, `CollegeRepo`, `AdmissionsRepo`, `TimetableRepo`, `FeesRepo`) with Prathyusha Engineering College ("PEC" monogram, Regulation 2021, 9 departments, 60 consistent students, 12 faculty, 6 subjects, `"Example, to be confirmed"` rule labels).
3. **Interactive Roles & Workflows**:
   - Shared (`SHR-01..09`), Faculty (`FAC-01..07`: 60-student <1m roll call, live rotating QR, Excel-paste keyboard Marks Grid, side-by-side AI ScanViewer), Student (`STU-01..06`), Parent (`PAR-01..05`), HOD (`HOD-01..07`: drag-and-drop Timetable with clash detector, Approvals), Exam Cell (`EXM-01..06`), Admission Staff (`ADR-01..05`: drag Kanban + Lost Reason modal + Convert to Student), College Admin (`ADM-01..07`: 6-step Import Wizard, Editable College Rules), Super Admin (`SUP-01..08`), Accounts (`ACC-01..05`), Mess (`MES-01..05`), Principal & Management (`PRI/MGT`), and `/flows` (10 click-through flows).
4. **Docs Generated**: [docs/coverage.md](coverage.md), [docs/design/screens.md](design/screens.md), [docs/design/contrast-report.md](design/contrast-report.md), [docs/design/flows.md](design/flows.md), [docs/design/system.md](design/system.md), [docs/design/sitemap.md](design/sitemap.md), [docs/database.md](database.md), [docs/permissions.md](permissions.md), [docs/api.md](api.md), [docs/decisions.md](decisions.md), [docs/open-questions.md](open-questions.md).

## Backend (Stage B Phase 1) — DONE & VERIFIED
- NestJS + Prisma + PostgreSQL `FORCE ROW LEVEL SECURITY` (`PEC01` & `TECH02`), Argon2id cookie/CSRF auth, TOTP MFA + recovery codes, dual-role switcher (`HOD <-> FACULTY`), Vitest (`3/3` passed).


---

## Phase 0 — Master Engineering Audit & Institutional Policy Discovery (Complete)

- **Status:** Complete (`2026-12-14`)
- **Deliverables Generated:**
  - `docs/master-audit.md` — Sections A through H:
    - A. Current repository assessment
    - B. Proposed target system architecture
    - C. 28-role x 15-action x 9-scope RBAC matrix
    - D. 38-module inventory
    - E. Official Prathyusha Engineering College (Autonomous) policy discovery report grounded in `REGULATIONS2024ug.pdf` (V2.0, 27 Sep 2024) plus items flagged `Awaiting Confirmation`
    - F. Full database ER diagram (Mermaid)
    - G. UI/UX design direction derived from `https://prathyusha.edu.in/`
    - H. Phase-wise development plan (Phases 0–8)
  - `docs/policy-register.md` — Structured Policy Engine seed register separating verified Autonomous UG R2024 rules (`POL-ATT-2024`, `POL-ASM-2024`, `POL-EXM-2024`) from policies awaiting institutional confirmation (`POL-ATT-2023`, `POL-PG-2024`, `POL-HR-2025`, `POL-HST-2024`, `POL-FEE-001`, `POL-LIB-TRN`).
- **Next:** Awaiting user confirmation on Phase 0 audit & unconfirmed policy parameters before starting **Phase 1/2 (28-Role RBAC Schema, Policy Engine Foundation & Migrations)**.


---

## Phases 1–8 Full Implementation & Verification (Complete)

- **Status:** Complete (`2026-12-15`)
- **Enterprise RBAC & Database (`apps/api/prisma`):**
  - Expanded Prisma schema to 73+ tenant-isolated models with UUID PKs, foreign keys, indexes, and PostgreSQL `FORCE ROW LEVEL SECURITY` (`apps/api/prisma/rls.sql`) via non-owner `campusone_app` role.
  - Seeded **28 canonical roles**, **15 actions**, **9 access scopes**, DB-backed `role_permissions`, `user_roles` (with expiring delegations & revocation history), and `user_scope_assignments`.
- **Policy & Compliance Engine (`apps/api/src/policy`):**
  - Seeded verified Prathyusha Autonomous R2024 V2.0 rules (`POL-ATT-2024`: 75% min, No OD, 65–74% DCC+HoI relaxation, `SA` code; `POL-ASM-2024`: 40/60, 50/50, 60/40 splits; `POL-EXM-2024`: >=45% ESE & >=50% Total, 3-attempt CAM expiry, Box-Cox >30 vs Fixed <=30 grading) alongside `AWAITING_CONFIRMATION` drafts.
- **Core Modules, AI Engine & Mobile:**
  - Upgraded Attendance (no raw biometric templates), Marks/Box-Cox Publishing (`EXAM_CONTROLLER`/`PRINCIPAL`), Admissions CRM, Finance Counter Receipts, Grievance Escalations, Mess Menus & Inspections, Hostel, Transport, Library, Placement, Certificates, IT Device Telemetry, Internal Auditor read-only portal, `apps/mobile` (`Expo` + Capacitor/Android network security XML), and `services/ai-engine` (OpenCV 5 deskewing + HOG-KNN & Template digit recognition + printed/handwritten `evaluate.py` benchmark).
- **Verified Checks:**
  - `pnpm type-check`: 4/4 packages passed (`shared-types`, `api`, `web`, `mobile`).
  - `pnpm lint`: 4/4 packages passed.
  - `pnpm --filter @campusone/api test`: 3/3 integration & RLS tests passed against PostgreSQL 16.
  - `pnpm build`: All builds (`tsc`, `nest build`, `next build` — 19 routes) succeeded cleanly.

- **Interactive Role-Picker Sign-In & Executable CRM Enhancement (`2026-12-15`):**
  - Updated `/` (`apps/web/src/app/page.tsx`) with a 2-step role-first sign-in UX: choose person (`Student`, `Teacher / Faculty`, `Parent`, `Admissions CRM`, `HOD`, `College Admin`, `Principal`, `Controller of Exams`, `Accounts Office`, or any of 28 CampusOne roles) -> verify password + backend RBAC `expectedRole` check -> direct route to exact portal.
  - Added live `GET /auth/my-access` Scope & RBAC Inspector (`Scope & RBAC` button in header + `/profile`) and `GET /services/search` role-scoped global search (`/search`).
  - Wired `/admissions`, `/faculty/attendance`, `/faculty/marks`, `/faculty/ai-review`, and `/accounts` directly to live PostgreSQL modules (`CrmView`, `AttendanceView`, `MarksView`, `ServicesView`).
- **Light-Mode Minimal UI, Unified Login Auto-Redirect, Campus File Storage, Ticket Raising & Setup, & View/Edit Security (`2026-12-15`):**
  - Enforced **Light Mode Only** (`data-theme="light"`, `color-scheme: light` in `globals.css` & `layout.tsx`, removed dark theme overrides & toggles).
  - Unified `/` (`apps/web/src/app/page.tsx`) into a single direct sign-in page: users enter Campus Email & Password once, PostgreSQL/RBAC authenticates their active role, and redirects straight to that user's portal (`ROLE_HOME_ROUTES[user.role]`); `/[role]/login` and Sign Out route cleanly back to `/`, while strict backend/frontend `403` isolation remains enforced.
  - Added PostgreSQL-backed **`StorageModule`** (`stored_files`, 10 MB size & extension/MIME whitelist check, entity-level Student/Parent access enforcement, CSP sandbox headers) with kid-friendly folder organizer UI (`/storage` + inline `DocumentVaultPanel` attachments).
  - Added **`ChangeRequestsModule`** (`change_requests` + configurable `TICKET_SETUP` SLA/routing rules in `IntegrationConfig`) + `/tickets` & `/requests` UI supporting ticket creation, proof upload, Principal escalation, Ticket Setup rules editor, and 1-click approval auto-applying delegations/record corrections.
  - Added live PEC public institution profile (`GET /setup/public-profile`, `PATCH /setup/institution`), CRM & Student separated View Card vs Edit Details drawers (`PATCH /crm/enquiries/:id`, `PATCH /college/students/:id`), and deep-linked `"Raise Correction Ticket"` navigation.

---

## 13-Phase Master Architecture, Public Website, Governance Admin & Mobile Sync (`2026-12-16`)

- **Public Institutional Website + `/login` + `/admissions-crm` Split**:
  - Public routes under `(public)/`: `/`, `/about`, `/admissions` (wired to live `POST /api/v1/public/enquiry`), `/departments`, `/academics`, `/academic-calendar`, `/regulations`, `/downloads`, `/facilities`, `/library`, `/hostel`, `/transport`, `/placements`, `/events`, `/announcements`, `/contact`.
  - Dedicated `/login` sign-in page, Admission Officer workspace on `/admissions-crm`, and Admin Governance portal across `/admin` + `/admin/[section]`.
- **Security, Fail-Closed `ScopeResolverService` & `AccessScope.PLATFORM`**:
  - Migrated `AccessScope.PLATFORM` (`0006_rbac_platform_scope`), enforced failed-login throttling (10/60s -> `429`), password complexity policy, silent `401 -> /auth/refresh` rotation, `User.isActive` toggles, and `RolesGuard` explicit DB revocation blocking.
  - Hardened `ScopeResolverService`, `CollegeService`, `MarksService`, `AttendanceService`, and `StudentServicesService` so unassigned `FACULTY`, `CLASS_ADVISOR`, `HOD`, and `GRIEVANCE_OFFICER` accounts fail closed cleanly and `PLATFORM_OWNER` sees zero student/fee PII.
- **Policies, Multi-Stage Approval Workflows, Governance Reports & Mobile App Sync**:
  - Added Policy draft creation (`POST /policies`) and multi-step `ApprovalWorkflow`/`ApprovalStep` engine (`GET/POST /requests/workflows`, `POST /requests/workflows/:id/advance`) enforcing sequential steps, anti-self-approval, rejection/resubmit, and Principal escalation.
  - Added `/reports` (`GET /services/reports/summary` gated by `@RequirePermission('reports', PermissionAction.EXPORT)`) with HOD department scoping and role-masked finance/admissions cards + CSV export.
  - Updated `apps/mobile` (`App.tsx` + `tokenStorage.ts`) to remove hardcoded demo rosters and sync with live `/college/students`, `/attendance/*`, `/marks/*`, `/college/parent/children`, `/services/invoices`, plus `x-client-type: mobile` rotated refresh tokens in `SecureStore`.
- **Latest Verification Results (Run After Final Code Edit)**:
  - `pnpm type-check`: **4/4 packages passed** (`shared-types`, `web`, `api`, `mobile`).
  - `pnpm lint`: **4/4 packages passed**.
  - `pnpm build`: **3/3 builds passed** (`tsc`, `nest build`, `next build` — 39 App Router routes).
  - `pnpm --filter @campusone/api test`: **Vitest 4/4 tests passed** (`test/campusone.spec.ts`).
  - **Live Server HTTP E2E (`:3001` NestJS + `:3008` Next.js production + Postgres 16)**: **27/27 routes returned 200** with `X-Frame-Options: DENY` and no `X-Powered-By`, unauthenticated public enquiry saved, Student blocked `403` on `/services/reports/summary`, Principal approved report summary, HOD scoped to `DEPARTMENT` without finance data, `ApprovalWorkflow` anti-self-approval (`403`) + sequential approval (`IN_PROGRESS` -> `APPROVED`), and mobile refresh token rotation passed.

---

## UI/UX Simplification, 28-Role Dashboards & RBAC Hardening (`2026-12-16`)

- **Simplified Sign-In & Multi-Role Workspaces**:
  - Replaced the 9-card login wall (`CleanSignInScreen` on `/` and `/login`) with a single clean light-mode sign-in form with zero prefilled credentials, `rememberDevice` session duration toggle (`7d` vs `12h`), and configurable `NEXT_PUBLIC_ENABLE_ROLE_SELECTOR` 9-category dev testing selector.
  - Added `/workspaces` (`Screen 2`) powered by `GET /auth/me` and normalized `GET /auth/my-access` (`availableRoles` + `scopes`) to route single-role users directly and let multi-role accounts choose among their authorized roles cleanly.
- **Role-Scoped Dashboards, Navigation & 28-Role Directory**:
  - Updated `PortalShell` headers and sidebars (`Workspace` + `Tools & Help`), fixed desktop/tablet breadcrumb formatting without truncation, refined Tailwind `hover`/`selected`/`disabled` tokens and `Drawer`/`Modal` `Escape`/backdrop close behavior.
  - Added searchable 28-Role Directory + Permission Matrix tabs on `/admin/roles` (`RoleDirectoryPanel` + `AdminGovernanceRouter`), live `GET /services/dashboard` metrics in `RoleDashboardHome` (removing static mock figures/charts), class/subject selectors and persistent session/roster state in `AttendanceView`, librarian return action in `OpsWorkspacePanel`, and `@RequirePermission` / per-state transition enforcement across controllers and `MarksService` (`EXAM_CELL_VALIDATED`).
- **Latest Verification Results (Run After Final Edit)**:
  - `npx.cmd pnpm@9.15.0 --filter @campusone/api prisma:seed` (as `campusone_app` on Postgres 16): Seeded `PEC01` (including HOD `FacultyAllocation`) and `TECH02`.
  - `npx.cmd pnpm@9.15.0 type-check`: **4/4 packages passed** (`shared-types`, `api`, `web`, `mobile`).
  - `npx.cmd pnpm@9.15.0 lint`: **4/4 packages passed**.
  - `npx.cmd pnpm@9.15.0 build`: **3/3 builds passed** (`shared-types`, `api`, `web` — 40 Next.js routes).
  - `npx.cmd pnpm@9.15.0 --filter @campusone/api test`: **Vitest 4/4 tests passed** (`test/campusone.spec.ts`).
  - **Live Browser & Responsive QA (`http://localhost:3008` + NestJS `:3001` at `1440x900`, `768x1024`, `360x800`)**: Verified clean `/` & `/login`, `/workspaces` multi-role routing for `hod@prathyusha.edu` (`HOD (Department)` & `Faculty`), HOD workspace (`Welcome, Dr. Meenakshi`, `/hod/marks`), Faculty `/faculty/attendance` (`Start Session` active QR persistence on reload & `11/12` submit), Admin `/admin/roles` (`College Super Admin / Roles & Permissions` breadcrumb + `Admission Officer` Drawer `Escape` close), Admissions `/admissions-crm` (live Kanban & Table toggle), Student `/student` & `/student/attendance` (mobile bottom nav & QR input), and clean sign-out.

