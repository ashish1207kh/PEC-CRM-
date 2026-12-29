# Release Notes — Campusone Commercial Multi-College SaaS (`v2.1.0`)

## Summary
Campusone now operates across three separated, multi-tenant layers:
1. **Campusone Company Website** (`/`, `/pricing`, `/book-demo`, `/clients`, `/solutions/*`, `/system-status`, `/privacy`)
2. **Campusone Platform Admin & Profitability Console** (`/platform/dashboard`, `/platform/colleges/new`, `/platform/plans`, `/platform/invoices`, `/platform/domains`, `/platform/profitability`, `/platform/unit-economics`, `/platform/forecasting`)
3. **Institution ERP & CRM Workspaces** (`/college/[CODE]/login`, `/college-admin/subscription`, `/faculty`, `/student`, `/parent`, `/admissions-crm`)

## Release Gate Note
Monorepo lint (`4/4`), type-check (`4/4`), production build (`60` pages), concurrent refresh check, and `144/144` DB-independent unit/contract tests pass. Run `apps/api/test/saas-e2e-integration.spec.ts` against Docker PostgreSQL 16 + Redis to complete live 3-college E2E verification before production rollout.
