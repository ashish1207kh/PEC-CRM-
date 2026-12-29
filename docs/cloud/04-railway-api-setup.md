# Railway NestJS API Deployment Configuration

## Key Files
- `Dockerfile.railway` & `deploy/railway/Dockerfile.api` — multi-stage Node 22 build creating writable `/data/vault` owned by unprivileged `node` user and installing `sharp@0.35.6` inside `apps/api`.
- `railway.toml` & `deploy/railway/railway.api.toml` — configures build, `/api/v1/health` healthcheck, and startup command (`node apps/api/cloud-start.cjs`).
- `apps/api/cloud-start.cjs` — fail-closed startup guard verifying:
  - Distinct `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` >= 32 chars (no placeholder tokens)
  - Writable `STORAGE_VAULT_DIR`
  - PostgreSQL runtime role `campusone_app` has `NOT rolsuper`, `NOT rolbypassrls`, owns no `institution_id` tables, and every `institution_id` table enables `FORCE ROW LEVEL SECURITY`.

## Required Railway Environment Variables
- `NODE_ENV=production`
- `PORT=3001` (Railway dynamic port supported automatically via `Number(process.env.PORT || 3001)`)
- `DATABASE_URL` (PostgreSQL connection string using `campusone_app` runtime user)
- `DIRECT_URL` (Admin/migration Postgres role used strictly for `prisma migrate deploy`)
- `REDIS_URL`
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (distinct, 32+ chars)
- `CORS_ORIGINS=https://<your-vercel-app>.vercel.app`
- `COOKIE_SECURE=true`, `COOKIE_SAMESITE=lax`
- `STORAGE_VAULT_DIR=/data/vault`
- `AI_ENGINE_URL=http://<railway-ai-private-host>:8000` (or HTTPS public URL)
- `AI_INTERNAL_TOKEN=<shared-random-secret>`
- `ENABLE_SWAGGER=true` (optional on staging; omit in production)
