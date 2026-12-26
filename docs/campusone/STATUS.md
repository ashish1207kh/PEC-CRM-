# CampusOne Master Upgrade — Persistent Status Checklist

Branch: `feat/master-rbac-abac-grc-crm`

Coverage legend:
- `verified existing`: Verified in live repo and baseline test/build checks before master upgrade.
- `implemented and tested`: Added/updated and verified by automated tests, static checks, and build verification.
- `blocked or unverified`: Cannot be run in current environment (documented reason & owner).

## Batch Checklist

| Batch | Area | State | Notes & Evidence |
|---|---|---|---|
| **Batch 1** | Baseline inventory, route/action ledger, package & runtime baseline | `implemented and tested` | Created `docs/campusone/baseline-ledger.md` on `feat/master-rbac-abac-grc-crm`. |
| **Batch 2** | Normalized 30-role x 80-module policy catalogue (`@campusone/shared-types` + JSON/CSV) | `implemented and tested` | `packages/shared-types/src/policyCatalog.ts`, `docs/campusone/policy-matrix.json`, `docs/campusone/policy-matrix.csv`, `docs/campusone/access-matrix.md` (`14,400` decisions: `886` ALLOW / `13,514` DENY). Verified 100% oracle parity in `master-suite.spec.ts`. |
| **Batch 3** | Additive PostgreSQL migrations (`0007_enum_roles_scopes`, `0008_dynamic_rbac_marketing_grc_audit`) + `FORCE ROW LEVEL SECURITY` | `implemented and tested` | 21 new tenant models + 94 tables covered by `FORCE ROW LEVEL SECURITY` (`apps/api/prisma/rls.sql`), `REVOKE UPDATE, DELETE ON audit_logs FROM campusone_app`, idempotent 30-role seed (`PEC01` + `TECH02`). |
| **Batch 4** | Policy Engine, ABAC, Dynamic Access API (`/api/v1/rbac/dynamic/*`), Auth session revocation & Durable Audit Outbox | `implemented and tested` | `PolicyEngineService`, `AuditService`, hardened `JwtCookieAuthGuard` + `RolesGuard` (removed bypass on explicit deny), person-level anti-self-approval in Marks/Policy/Dynamic RBAC/GRC. |
| **Batch 5** | Admissions Counsellor, Digital Marketing (`/api/v1/marketing/*`) & GRC (`/api/v1/grc/*`) backend APIs | `implemented and tested` | `MarketingService` (`k=5` suppression, zero PII, separate INR spend), `CrmService` (exclusive assignment, opt-out suppression, immediate revocation on reassignment, handoff), `GrcService` (controls, risks, findings, expiring exceptions, access reviews, incidents, patches). |
| **Batch 6** | Production `/admin/roles` No-Code Access Manager, `/digital-marketing`, `/admission-counsellor`, `/admin/*` GRC UI, & fallback engine | `implemented and tested` | `DynamicAccessManager`, `DigitalMarketingPanel`, `AdmissionCounsellorPanel`, `GrcWorkspacePanel`, updated `CrmView`, `PortalShell`, `vercelApiEngine.ts`, compiled cleanly in `next build` (`40` routes). |
| **Batch 7** | Expo mobile client (`apps/mobile`) sync for 30 roles & workspace switch | `implemented and tested` (TypeScript) / `blocked or unverified` (Physical Device) | Synced `apps/mobile/App.tsx` with `availableRoles`, `/auth/switch-role`, `/marketing/reports/funnel`, `/crm/counsellor/queue`, and full local cleanup on sign-out. `tsc --noEmit` exit 0; no Android/iOS emulator/device attached. |
| **Batch 8** | Security, GRC registers, incident/recovery playbooks, SBOM/patches, & verification suite | `implemented and tested` (Automated) / `blocked or unverified` (Built-in Browser Webview) | Added `crm-metrics.md`, `grc/registers-and-calendar.md`, `audit-catalogue.md`, `incident-playbooks.md`, `sbom-patches.md`, `release-recovery.md`. Verified `turbo run type-check` (4/4), `lint` (4/4), `build` (3/3), Vitest (6/6). Built-in browser webview (`AUIT`) timed out awaiting response; live local servers (`:3001`, `:3008`, `:8000`, Docker Postgres/Redis/MinIO) are running for interactive browser check. |
