# Dynamic Subscription Plans & Entitlements

## Starting Plan Tiers (`subscription_plans` — Unpublished Drafts Until Approved)
- **TRIAL:** 14 days, 100 students, restricted AI/OCR & storage.
- **STARTER:** 1,000 students, draft INR 15,000/mo / INR 1,50,000/yr.
- **PROFESSIONAL:** 3,000 students, draft INR 35,000/mo / INR 3,50,000/yr, full modules + AI marksheets + custom domain.
- **ENTERPRISE:** 5,000 students, draft INR 65,000/mo / INR 6,50,000/yr.
- **ENTERPRISE_PLUS:** 10,000 students, draft INR 1,10,000/mo / INR 11,00,000/yr.
- **CUSTOM:** Negotiated multi-year university agreements & dedicated database options.

## Guard Enforcement
- Centralized `SaasService.evaluateModuleAccess(institutionId, moduleKey)` runs inside `RolesGuard` across all `@RequirePermission` endpoints.
- Disabled modules return HTTP `403`: `"This feature is not included in your current plan. Contact your college administrator."`
- Core security/audit controls (`auth`, `rbac`, `policies`, `audit`, `platform`, `tenant`) can never be disabled.
