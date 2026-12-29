# Smoke & Cross-Role Parity Gates

- `cloud-check.cjs`: Validates Vercel staging proxy target (`API_BACKEND_URL`) and HTTPS requirement prior to build.
- `smoke.mjs`: Verifies web homepage HTML, `/api/v1/health` JSON (`database`, `redis`), CORS/cookie login, and protected route enforcement against real web & API hosts.
- `apps/api/test/staging-redis-rls.spec.ts`: Verifies Redis tenant/role key isolation + PostgreSQL `campusone_app` `NOBYPASSRLS` + `FORCE RLS` cross-tenant read denial.
- Matrix coverage artifacts preserved in root/docs: `role-matrix.csv`, `actions-30x80.csv`, `delivery-checklist.csv`.
