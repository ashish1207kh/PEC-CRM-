# CampusOne — Baseline Route, Action & API Contract Ledger

Captured from repository source before implementing the 30-role RBAC/ABAC, Dynamic Role Manager (2D), Digital Marketing & Admission Counsellor CRM, GRC, and Audit upgrades.

## 1. Runtime & Stack Inventory (Verified Existing)
- **Monorepo:** `pnpm@9.15.0` workspaces + Turborepo (`2.11.14`)
- **Node:** `v24.18.0` | **Python:** `3.11.9` (`services/ai-engine`, FastAPI + OpenCV + NumPy)
- **Web (`apps/web`, port `3008`):** Next.js `^15.1.0` (`15.5.29` resolved), React `^19.0.0`, Tailwind CSS `^3.4.17`, `@fontsource/inter`, `lucide-react`, `recharts`
- **API (`apps/api`, port `3001`):** NestJS `^10.4.15`, Prisma `^6.1.0`, Argon2id (`0.41.1`), `otplib`, Swagger `/api/docs`, prefix `/api/v1`
- **Mobile (`apps/mobile`):** Expo React Native (`apps/mobile/App.tsx`, `SecureStore` tokens via `x-client-type: mobile`)
- **Infra (`docker-compose.yml`):** `postgres:16-alpine` (`5432`), `redis:7-alpine` (`6379`), `cgr.dev/chainguard/minio:latest` (`9000`/`9001`), non-owner DB role `campusone_app` with `FORCE ROW LEVEL SECURITY` (`rls.sql`, 73 tenant tables)

## 2. Public Website Routes (`apps/web/src/app/(public)/*`) — Verified Existing
`/about`, `/admissions` (live `POST /api/v1/public/enquiry`), `/departments`, `/academics`, `/academic-calendar`, `/regulations`, `/downloads`, `/facilities`, `/library`, `/hostel`, `/transport`, `/placements`, `/events`, `/announcements`, `/contact`.
- Preserved: `POST /api/v1/public/enquiry` input contract (`applicantName`, `email`, `phone`, `courseInterest`, `source`, optional `institutionCode`).

## 3. Shared Auth & Utility Routes — Verified Existing
| Route | Handler / Purpose | Auth / Notes |
|---|---|---|
| `/` & `/login` | `CleanSignInScreen` -> `POST /api/v1/auth/login` | Supports `institutionCode`, `email`, `password`, `rememberDevice`, `totpCode`, optional `expectedRole` (`NEXT_PUBLIC_ENABLE_ROLE_SELECTOR`). |
| `/workspaces` | `WorkspacesPage` -> `GET /auth/me` + `GET /auth/my-access` + `POST /auth/switch-role` | Multi-role users select authorized workspace; single-role users redirect to `ROLE_HOME_ROUTES[role]`. |
| `/activate`, `/forgot-password` | Account activation + DPDP minor consent + reset request | Public API endpoints `/auth/activate`, `/auth/forgot-password`. |
| `/profile`, `/notifications`, `/search`, `/storage`, `/tickets`, `/requests`, `/reports`, `/privacy`, `/help` | Authenticated shared routes via `PortalShell` | Role-scoped backend queries (`/auth/my-access`, `/services/search`, `/storage/*`, `/requests/*`, `/services/reports/summary`). |
| `/admin`, `/admin/[section]` | `AdminGovernanceRouter` (`dashboard`, `users`, `roles`, `permissions`, `departments`, `programmes`, `academic-years`, `semesters`, `sections`, `policies`, `workflows`, `approvals`, `integrations`, `audit-logs`, `security`, `system-settings`) | Accessible to `INSTITUTION_SUPER_ADMIN`, `PLATFORM_OWNER`, `PRINCIPAL`, `VICE_PRINCIPAL`, `DEAN`, `REGISTRAR`, `IT_ADMINISTRATOR`, `INTERNAL_AUDITOR`. |
| `/403`, `/maintenance`, `/offline`, `/design-system`, `/flows`, `/preview` | Static/utility pages | Preserved without breaking deep links. |

## 4. Baseline Admissions Stages & CRM Handler (Preserved Contract)
- **Stored Stages (`EnquiryStage` enum):** `NEW`, `CONTACTED`, `VISIT`, `APPLIED`, `ADMITTED`, `LOST`.
- **Existing API Endpoints (`/api/v1/crm/*`):**
  - `GET /crm/enquiries` (list all institution enquiries)
  - `POST /crm/enquiries` (`EnquiryInputDto`)
  - `PATCH /crm/enquiries/:id` (`UpdateEnquiryDto`)
  - `PATCH /crm/enquiries/:id/stage` (`stage`, `notes`, mandatory `lostReason` when `LOST`)
  - `GET /crm/reports/sources` (groupBy source & stage)
  - `POST /crm/enquiries/:id/convert` (`sectionId`, `registerNumber`) -> creates `User(STUDENT)` + `Student` + updates `AdmissionEnquiry(stage='ADMITTED', convertedStudent=student.id)` + `AuditLog`.
- **UI Workspace:** `/admissions-crm` (`CrmView`: Kanban + Table view, Search, Source filter, View/Edit Drawer, Lost Reason modal, 1-click Convert Modal -> toast & refresh).

## 5. Identified Gaps Required by Master Prompt
1. Missing roles `#29 DIGITAL_MARKETING` (`/digital-marketing`) and `#30 ADMISSION_COUNSELLOR` (`/admission-counsellor`) across DB `Role` enum, `@campusone/shared-types`, web `screens.ts` + dashboards, API modules, and mobile `App.tsx`.
2. Dynamic No-Code Role & Policy Manager (`Section 2D`) missing tenant `CustomRole`, `CustomRoleGrant`, typed `PolicyConditionRule`, `PolicyChangeRequest`, `CustomRoleBinding`, effective-access simulator, and extended `/admin/roles` UI.
3. Normalized 30-role × 80-module policy catalogue (`policy.json` imported + machine-readable JSON/CSV + 14,400-case verification oracle) missing.
4. `JwtCookieAuthGuard` does not verify session `revokedAt` / `expiresAt` / `user.isActive` per request; `RolesGuard` grants unconditional override on `INSTITUTION_SUPER_ADMIN`; person-level cross-role self-approval prevention needed across approvals and marks transitions.
5. Missing Marketing (`MarketingCampaign`, `CampaignSpendEntry`, `CampaignImportBatch`, k-anonymity funnel reports) and Counsellor CRM (`EnquiryAssignment`, `EnquiryActivity`, handoff queue, immediate revocation on reassignment).
6. Missing GRC persistence & APIs (`GrcControl`, `GrcControlTest`, `GrcRisk`, `GrcObligation`, `GrcFinding`, `GrcException`, `AccessReviewCampaign`, `AccessReviewItem`, `SecurityIncident`, `PatchRecord`, operating calendar & playbooks).
7. Missing durable transactional `AuditOutbox`, correlation IDs, outcome logging (`ALLOW`/`DENY`/`ERROR`), and append-only audit protections.
