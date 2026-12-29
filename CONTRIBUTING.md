# Contributing to CampusOne Enterprise ERP

## Branching Model
- `main`: Verified stable releases only (tagged `vMAJOR.MINOR.PATCH`).
- `develop`: Integrated next-release branch.
- `feature/*`: Scoped feature work (`feature/onboarding`, `feature/authentication`, `feature/notifications`, `feature/global-services`, `feature/accessibility`, `feature/laravel`, `feature/security`, `feature/crm`, `feature/erp`).
- `release/*` & `hotfix/*`: Release stabilization and urgent patches.

## Mandatory Quality Checks
Every commit targeting integration or release must pass:
1. `pnpm lint`
2. `pnpm type-check`
3. `pnpm build`
4. `pnpm test` (including PostgreSQL `FORCE RLS` suites in `apps/api`)
5. No hardcoded secrets, plaintext passwords, OTPs, or unmasked institutional PII in code or logs.
6. Semantic `VERSION` consistency across `package.json` / UI version footer / release notes.
