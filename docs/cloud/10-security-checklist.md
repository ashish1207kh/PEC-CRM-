# Cloud Staging Security Checklist

- [x] Fail-closed Vercel fallback (`apps/web/src/app/api/v1/[...path]/route.ts` returns HTTP `503` in `VERCEL=1` / `staging` / `production` instead of mock engine)
- [x] Fail-closed Railway boot (`apps/api/cloud-start.cjs` validates distinct `>=32`-char `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`, writable `STORAGE_VAULT_DIR`, non-superuser `campusone_app` role with `NOBYPASSRLS`, and `FORCE RLS` on every `institution_id` table)
- [x] Zero hardcoded PostgreSQL passwords (`0001_init_rls` removed; `rls.sql` asserts role existence cleanly; `seed-staging.ts` requires `STAGING_SEED_PASSWORD` env var)
- [x] Explicit `CORS_ORIGINS` allow-list (`credentials: true`, never wildcard `*`)
- [x] `Cache-Control: private, no-store, max-age=0` on `/api/v1/:path*`
- [x] Swagger `/api/docs` disabled when `NODE_ENV=production` unless `ENABLE_SWAGGER=true`
- [x] Internal AI service secret header `x-ai-internal-token` checked via constant-time comparison (`secrets.compare_digest`)
- [x] Tenant/role/user-scoped Redis keys (`campusone:<institutionId>:<role>:<userId>:<key>`)
- [x] `.env*` secret files and DB backups excluded in `.gitignore`
