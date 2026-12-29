# Campusone Commercial SaaS & Profitability — Master Tasks (`v2.1.0`)

- [x] **PHASE 01 — Company Marketing Website**: Built `/` homepage + 20 marketing/trust routes (`/features`, `/solutions/*`, `/pricing`, `/clients`, `/security`, `/integrations`, `/book-demo`, `/support`, `/terms`, `/refund-policy`, `/accessibility`, `/system-status`, `/privacy`) + `/about` & `/contact` dual compatibility with live `/public/saas/*` endpoints.
- [x] **PHASE 02 — Platform Super Admin Dashboard**: Implemented `/platform/dashboard` and 25 `/platform/[section]` routes with compatible `/super-admin` link.
- [x] **PHASE 03 — 7-Step College Onboarding Wizard**: Built `/platform/colleges/new` + transactional retry-safe `POST /platform/colleges/onboard` provisioning 29 roles with zero cross-college data leakage.
- [x] **PHASES 04 & 05 — Dynamic Plans & 80-Module Entitlements**: Implemented 6 configurable draft plans, plan versioning, and centralized `RolesGuard` entitlement enforcement.
- [x] **PHASES 06 & 07 — SaaS Billing, GST Invoices & Payments**: Implemented separate company B2B billing (`subscription_invoices`, `subscription_payments`, `credit_notes`, private `%PDF-1.4` invoices, HMAC webhook verification).
- [x] **PHASE 08 — Custom Domains**: Implemented unique domain registry, DNS TXT verification, and `/public/saas/resolve-domain`.
- [x] **PHASES 09 & 10 — Lifecycle Suspension/Reactivation & College Self-Service**: Implemented `ACTIVATE`/`SUSPEND`/`REACTIVATE` with session revocation & `BILLING_ONLY`/`READ_ONLY` guards + `/college-admin/subscription`.
- [x] **PHASES 11–17 — SaaS Schema, 80-Module Isolation, CampChamp, Sales CRM, Support & Metering**: Implemented Prisma schema + `FORCE RLS` migration `20261229000003_saas_platform_v210`, Company Sales CRM, SLA support + timed grants, and 50/75/90/100% quota alerts.
- [x] **PHASES 18–19 — Design System & Cloud Staging**: Preserved `#981A1E` / `#555555` / `#EB8240`, `10px` radius, Vercel/Railway configs.
- [x] **PHASES 23–35 — Profitability Engine, Cost-Based Pricing, Add-Ons & Forecasting**: Implemented `/platform/profitability`, `/platform/unit-economics`, `/platform/customer-profitability`, `/platform/expenses`, `/platform/forecasting`, and editable costing workbook.
- [~] **PHASE 20 — Live DB E2E Execution**: DB-independent unit/contract tests verified (`test/saas-commercial.spec.ts`); Docker PostgreSQL E2E (`test/saas-e2e-integration.spec.ts`) ready for execution once Docker Desktop Postgres/Redis are running.
- [x] **PHASES 21 & 22 — QA Reporting & Dual ZIP Delivery**: Generated `docs/saas/*`, `Campusone-SaaS-Upgrade-Antigravity.zip`, `Campusone-Enterprise-Complete-Source.zip`, and `Campusone-Profitability-Upgrade.zip`.
