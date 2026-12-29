# Changelog

All notable changes to Campusone Commercial Multi-College SaaS, ERP & Admissions CRM are documented here following Semantic Versioning (`vMAJOR.MINOR.PATCH`).

## [v2.1.0] - 2026-12-29 — Commercial Multi-College SaaS & Profitability Platform
### Added
- **Campusone Company Website (`/`, `/features`, `/solutions/*`, `/pricing`, `/clients`, `/security`, `/integrations`, `/book-demo`, `/support`, `/terms`, `/refund-policy`, `/accessibility`, `/system-status`, `/privacy`):** Live `/public/saas/*` plans, showcase clients (`PEC01`), system status, and Company Sales CRM demo intake (`sales_leads`).
- **Platform Super Admin & 7-Step Onboarding (`/platform/*`, `/platform/colleges/new`):** Transactional retry-safe tenant provisioning, 6 configurable draft plans with immutable version snapshots, 80-module entitlement controls (`RolesGuard` enforcement), GST PDF invoices (`CMP-FY*`), sandbox payment webhook reconciliation, custom domain verification, and lifecycle suspension/reactivation (`BILLING_ONLY` / `READ_ONLY` in `JwtCookieAuthGuard`).
- **College Admin Self-Service & CampChamp Config (`/college-admin/subscription`):** Plan limits, 50/75/90/100% usage alerts, private invoice PDF downloads, support/upgrade requests, timed diagnostic access grants, and tenant-scoped CampChamp branding/FAQ management.
- **Commercial Profitability & Forecasting Engine (`/platform/profitability`, `/unit-economics`, `/customer-profitability`, `/expenses`, `/forecasting`):** Integer paise MRR/ARR, cost-based pricing calculator (`directCost / (1 - targetMargin)`), internal customer margin classification, 36/60-month growth/churn/break-even projections, and formula-driven `docs/costing/CampusOne-SaaS-Profitability-Calculator.xlsx`.
- **Database Migration:** Additive `20261229000003_saas_platform_v210` with PostgreSQL `FORCE ROW LEVEL SECURITY` on all new tenant-owned tables.

## [v2.0.0-rc.1] - 2026-12-29 — Cloud Staging Release Candidate 1
### Added & Hardened
- Merged Multi-College SaaS Provisioning & Branding from `Campusone-Multi-College-SaaS.zip`: `brand_color` & `brand_logo` schema/migration (`20261229000002_college_brand`), owner-restricted `CollegesController` (`/colleges`, `/colleges/brand/:code`) & 29-role `provision.ts`, SHA-256 timed `invite:<expires>:<hash>` atomic account activation, SaaS company home page (`/`) with college code lookup, `/college/[code]/login` dynamic tenant login, `/login?college=CODE` redirect, `<CollegeBrand />`, and Platform Owner `<Colleges />` directory (`CAMPUSONE_OWNER_ID` gated).
- Merged multi-tenant `Campusone` updates cleanly from `Campusone-Lean-Source.zip`: `institutionCode` & `institutionName` in `/auth/me` & session payload, dynamic `PortalShell` & `CleanSignInScreen` college profile binding (`PEC01` preserved), `usePublicInstitutionProfile` non-leaking `'UNSELECTED'` fallback + cleanup timer, concurrent `401` token refresh deduplication in `apps/web/src/lib/api.ts` (`apps/web/scripts/check-refresh.cjs`), dynamic import of `PublicChamp` in `layout.tsx`, and removal of bulk route prefetching on portal load.
- Consolidated clean empty-DB Prisma migration baseline (`20261229000000_init_baseline` + `20261229000001_enable_force_rls`) with zero hardcoded database passwords in migrations or `rls.sql`.
- Idempotent `apps/api/prisma/seed-staging.ts` populating `PEC-STAGING` (all 30 roles, 6 departments, 10 programmes, 4 academic years, 20 sections, 24 subjects, 40 faculty, 500 students, 100 parents, 20 campaigns, 1,000 admission enquiries, 100 invoices, 500 attendance records, 200 assessments, 100 books) plus `TECH02-STAGING` multi-tenant isolation tenant via runtime `STAGING_SEED_PASSWORD`.
- Vercel fail-closed `/api/v1/*` proxy (`beforeFiles` rewrite in `apps/web/next.config.ts` + disabled mock engine fallback in `apps/web/src/app/api/v1/[...path]/route.ts`, explicit `Cache-Control: private, no-store, max-age=0`).
- Railway fail-closed boot guard (`apps/api/cloud-start.cjs`), `trust proxy`, strict `CORS_ORIGINS` allow-list, Swagger gating in production (`ENABLE_SWAGGER=true`), live `/api/v1/health` checks (`database`, `redis`, `aiEngine`), and `x-ai-internal-token` HMAC-safe shared secret validation on `services/ai-engine/main.py`.
- Dependency-free tenant-scoped `RedisService` (`campusone:<institutionId>:<role>:<userId>:<key>`) wired into health and platform telemetry checks.
- Mobile Staging configuration (`apps/mobile/src/config/env.ts`, `.env.example`, `eas.json`) enforcing HTTPS API targets outside `__DEV__`.
- 17 Cloud architecture, security, parity, mobile, smoke, and staging docs under `docs/cloud/` plus `docs/CLOUD-DEPLOYMENT.md` and `docs/STAGING-TEST-RESULTS.md`.

## [v2.0.0] - 2026-12-29 — CampusOne Enterprise Phase 2 Release
### Added
- Semantic Versioning (`VERSION`, `CHANGELOG.md`, `RELEASE_NOTES.md`, `CONTRIBUTING.md`, `SECURITY.md`) surfaced discreetly across Login, About, Settings, Admin Dashboard, and System Info.
- Controlled Laravel 11 + MySQL 8 / phpMyAdmin compatibility module (`services/laravel-api/`, `docker-compose.laravel.yml`, `docs/architecture/LARAVEL-MIGRATION-PLAN.md`).
- Standardized Global Design System tokens (`#981A1E` Primary Maroon, `#555555` Secondary Grey, `#EB8240` Highlight Orange, global `10px` radius, spacing tokens, Inter + Canela display fallback).
- Phase 2 frontend journeys (`/welcome`, `/onboarding`, `/activate`, `/forgot-password`, Google OIDC link policy, `/notifications`, `GlobalImageCropper`, private vault PDFs, accessibility panel, Admin Settings, Audit Explorer) and `CampusOne-Costing-Calculator.xlsx`.

## [v1.0.0] - Verified Baseline (`52c7c65`)
### Included
- Multi-tenant college ERP & Admissions CRM across 30 institutional roles and 80 functional modules.
- Next.js 15 App Router web frontend (`apps/web`), NestJS 10 API (`apps/api`), Expo React Native mobile app (`apps/mobile`), Python FastAPI + OpenCV + PaddleOCR AI marksheet service (`services/ai-engine`), and `@campusone/shared-types`.
- PostgreSQL 16 schema with `FORCE ROW LEVEL SECURITY`, Argon2id password hashing, httpOnly JWT + CSRF cookies, TOTP MFA, immutable audit logs, and CampChamp local task assistant.
