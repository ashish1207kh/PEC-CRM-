# Release Notes — CampusOne Enterprise ERP (`v2.0.0-rc.1`)

## Release Target
- **Release Tag:** `v2.0.0-rc.1`
- **Cloud Staging Architecture:** Vercel (`apps/web`) + Railway (`apps/api`, PostgreSQL 16 `FORCE RLS`, Redis, `services/ai-engine`)
- **Synthetic Staging Tenants:** `PEC-STAGING` (CampusOne Demo Engineering College) + `TECH02-STAGING`

## Cloud Staging Hardening Highlights
1. **Strict Cloud Proxy & Zero Mock Fallback:** Next.js `beforeFiles` rewrite routes `/api/v1/:path*` to `API_BACKEND_URL` when deployed to Vercel/staging; fallback mock engine is permanently disabled when `VERCEL=1` or `NEXT_PUBLIC_APP_ENV` is `staging`/`production`.
2. **Fail-Closed Railway Startup & Non-Owner PostgreSQL Role:** `apps/api/cloud-start.cjs` validates distinct `>=32`-char JWT secrets, writable private vault mount (`STORAGE_VAULT_DIR`), and `campusone_app` (`NOSUPERUSER`, `NOBYPASSRLS`, zero unguarded `institution_id` tables) before booting NestJS.
3. **Tenant-Scoped Redis & Authenticated AI Bridge:** `RedisService` isolates keys by `campusone:<institutionId>:<role>:<userId>:<key>`; NestJS <-> FastAPI AI Engine calls exchange `x-ai-internal-token`.
4. **Empty-DB Migration Baseline & Idempotent Staging Seed:** `prisma migrate deploy` builds schema + `FORCE ROW LEVEL SECURITY` from scratch without hardcoded database passwords; `seed-staging.ts` uses `STAGING_SEED_PASSWORD` at runtime only.
5. **Mobile HTTPS Enforcement:** `apps/mobile/src/config/env.ts` and `eas.json` enforce `https://` backend endpoints for `staging`/`production` EAS builds.
