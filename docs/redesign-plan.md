# CampusOne — Concise UI/UX Simplification & Transformation Plan
**Institution:** Prathyusha Engineering College (`https://prathyusha.edu.in/`)  
**Principle:** Keep all existing backend APIs, PostgreSQL RLS, 28 roles, approvals, and audit trails intact while transforming the interface into a simple, calm, human-friendly commercial College CRM.

---

## Phases 1 & 2 — Repository Audit & Friction Points Found

### 1. Login Screen Overload (`apps/web/src/components/auth/RolePickerEntry.tsx`, `app/page.tsx`, `app/login/page.tsx`)
- **Current friction:** Renders 9 big role cards + a 28-role dropdown + inline RBAC scope matrix + prefilled `sampleEmail` + an `"On-Campus RBAC & PostgreSQL RLS Active"` banner on the sign-in screen.
- **Change:**
  - Replace the 9-card grid with one clean, minimal sign-in card.
  - Keep a **configurable dev/test role selector** (`NEXT_PUBLIC_ENABLE_ROLE_SELECTOR=true` for testing, cleanly removable in production via env flag) organized into **9 compact categories** (`Student`, `Faculty`, `Parent`, `Admissions`, `Department`, `Examination`, `Accounts`, `Administration`, `Management`) + compact role selector.
  - Remove prefilled emails/credentials and unverified banners.
  - **Screen 2 (`/workspaces`)**: When a user authenticates with multiple genuine roles, display only their assigned workspaces (`Faculty Workspace`, `Class Advisor Workspace`, etc.) before opening the dashboard; single-role users go straight to their home dashboard.
  - Backend remains the sole authority for roles, scopes, and permissions (`expectedRole` cannot bypass RBAC).

### 2. Overloaded Header & Generic Sidebar (`apps/web/src/components/portal/PortalShell.tsx`, `apps/web/src/registry/screens.ts`)
- **Current friction:** Every user's header shows `Files`, `Tickets`, `Admin Console`, `My Access`, `Search`, Role pill, Full Name + Email, and Notifications — causing breadcrumbs to truncate (`Admin...`, `Tic...`) and mixing admin utilities into student/faculty/accounts navigation. Some sidebar labels also truncate (`RBAC Matrix & Delegatio...`).
- **Change:**
  - Role-specific sidebars generated strictly from authorized permissions with plain, human labels (`Dashboard`, `My Classes`, `Attendance`, `Marks`, `Students`, `Timetable`, `Fees`, `Approvals`, `Reports`, `Notifications`, `Profile`) grouped cleanly without developer jargon.
  - Clean header (`Breadcrumb`, concise `Search`, `Notifications`, `Account / Workspace Switch`, `Sign out`) with zero crowding.
  - Collapsible desktop sidebar + mobile navigation drawer & bottom bar for daily-use roles.

### 3. Confusing Workflows & Static / Placeholder Dashboard Blocks (`apps/web/src/components/portal/PortalScreenRouter.tsx`, `apps/web/src/components/modules/*`)
- **Current friction:**
  - **13 roles** share a generic `OpsWorkspacePanel`; `PRINCIPAL` and `MANAGEMENT_ADMIN` share one view containing a hardcoded chart (`CSE 92, AI & DS 90...`).
  - **Static placeholders remain in UI:** Faculty (`Classes Today: 4`), Mess (`4.3 / 5`), Super Admin (`42 GB / 2 TB`, `02:00 AM`), Parent (`91.5%`, `8.8`), Student QR button (`toast` without `POST /attendance/qr/scan`), HOD marks/attendance approvals (`toast` without `/marks/:id/state` or `/attendance/corrections/:id/decide`).
  - **Faculty Attendance (`AttendanceView.tsx`):** Auto-picks `sections[0]` / `subjects[0]` instead of clear **Select Class -> View Roster -> Mark Present/Absent -> Review -> Submit**.
  - **Admissions CRM (`CrmView.tsx`):** Search placeholder truncates and 6-column Kanban action buttons wrap awkwardly.
- **Change:** Build clean, calm role-specific dashboards showing only *"What is happening? What needs my attention? What can I do next?"* backed strictly by live API queries, with consistent module toolbars (Search, Filter, Sort, Pagination, Export, Detail Drawer, Skeleton/Empty/Error states) and lightweight `150–200ms` CSS transitions respecting `prefers-reduced-motion`.

### 4. Backend Permission Decorator Coverage (`apps/api/src`)
- **Current friction:** `@RequirePermission(...)` is missing on `MarksController`, `CrmController`, `CollegeController`, and several service routes; `MarksService.transitionState` needs strict per-role step guards (preventing `FACULTY` from self-transitioning to `HOD_APPROVED`).
- **Change:** Enforce `@RequirePermission` consistently on all protected endpoints and tighten step transition guards without breaking any existing API contract.

---

## Execution Plan (Phases 3–10 in Controlled Stages)

| Stage | Scope | Main Files / Areas |
| :--- | :--- | :--- |
| **Phase 3 — Design System** | Prathyusha brand palette (`#981A1E`, `#110C2D`, white/neutral surfaces), smooth `150–200ms` CSS transitions, skeletons, clean cards/tables/drawers, reduced-motion support | `globals.css`, `DesignSystemComponents.tsx`, shared `ModuleFrame` / filter bar |
| **Phase 4 — Login Experience** | Clean minimal sign-in (`/` & `/login`) + env-gated 9-category dev role selector + post-auth `/workspaces` selector for multi-role accounts + `rememberDevice` session support | `RolePickerEntry.tsx` (replaced), `app/workspaces/page.tsx`, `auth.service.ts`, `auth.controller.ts` |
| **Phase 5 — Role Dashboards** | Simple live-data dashboards for Student, Faculty, HOD, Principal, Accounts, Admissions, plus distinct live dashboards across all remaining roles (zero mock charts/numbers) | `PortalScreenRouter.tsx`, role dashboard views, `services.service.ts` (`GET /services/dashboard`) |
| **Phase 6 — Simplified Sidebars & Nav** | Permission-driven collapsible sidebars in plain human words, clean breadcrumbs without clipping, Admin 28-Role Directory moved inside `/admin/roles` | `PortalShell.tsx`, `screens.ts`, `AdminGovernanceRouter.tsx` |
| **Phase 7 — Module Simplification** | Class selector + 4-step roll call (`AttendanceView`), clean marks/publish UI (`MarksView` + HOD live approvals), Student live QR submit, spacious CRM search/board (`CrmView`), clean `Fees`/`Services`/`Operations` tables | `AttendanceView.tsx`, `MarksView.tsx`, `CrmView.tsx`, `ServicesView.tsx`, `EnterpriseModules.tsx` |
| **Phase 8 — Smooth UX & Responsive** | Desktop/Laptop/Tablet/Mobile adaptations (`1440px`, `768px`, `360px`), stacked mobile cards/forms, modal/drawer/tab transitions, global search polish | `PortalShell.tsx`, `DataTable`, responsive layouts |
| **Phase 9 — RBAC & Guard Hardening** | Bind `@RequirePermission` across domain controllers (`Marks`, `CRM`, `College`, `Attendance`, `Ops`), enforce Faculty/HOD/COE state guards, verify PG RLS non-owner execution | `apps/api/src/**/*.controller.ts`, `marks.service.ts`, `vercelApiEngine.ts` |
| **Phase 10 — 28-Role & E2E Verification** | Positive + negative tests across all 28 roles (cross-student, cross-dept, refund approval, marks publish, IT Admin, revoked session reuse), browser click-through + `type-check`, `lint`, `build`, `vitest run` | `apps/api/test/campusone.spec.ts`, live server & browser QA |
