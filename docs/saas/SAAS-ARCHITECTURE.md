# Campusone Commercial Multi-College SaaS Architecture (`v2.1.0`)

## Three Application Areas
1. **AREA A — Campusone Company Website (`/`, `/features`, `/solutions/*`, `/pricing`, `/clients`, `/security`, `/integrations`, `/book-demo`, `/support`, `/terms`, `/refund-policy`, `/accessibility`, `/system-status`, `/privacy`):** Public product marketing, dynamic draft/published subscription tiers, approved showcase clients (`PEC01`), live health telemetry, and company sales demo intake into `sales_leads`.
2. **AREA B — Campusone Platform Administration (`/platform/*` & `/super-admin`):** Company-controlled SaaS dashboard, 7-step Onboarding Wizard (`/platform/colleges/new`), subscription plans & versioning, module entitlement overrides, GST invoice/PDF & sandbox Razorpay webhook reconciliation, custom domains, support requests, and Phases 23–35 Commercial Profitability Engine.
3. **AREA C — Institution Workspaces (`/college/[CODE]/login`, `/college-admin/*`, `/faculty`, `/student`, `/parent`, `/admissions-crm`, `/admin/settings`):** Branded tenant workspaces with PostgreSQL `FORCE ROW LEVEL SECURITY` (`campusone_app`) isolating all institutional records.
