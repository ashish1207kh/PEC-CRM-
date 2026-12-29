# Pending External Cloud Integrations & Prerequisites

This record states honestly what was **not** provisioned automatically during local staging preparation because cloud CLI tools and credentials are absent in this workstation environment:

1. **Vercel Account & CLI (`vercel`):** Not installed/authenticated locally. User must import the private GitHub repository (`ashish1207kh/PEC-CRM-`) in Vercel (or login via `npx vercel`), set `API_BACKEND_URL`, `NEXT_PUBLIC_APP_ENV=staging`, and `NEXT_PUBLIC_API_URL=/api/v1`, then promote deployment.
2. **Railway Project & CLI (`railway`):** Not installed/authenticated locally. User must provision 4 Railway services:
   - PostgreSQL 16 (initialize `campusone_app` role, run `prisma migrate deploy`, run `apps/api/prisma/rls.sql`, run `STAGING_SEED_PASSWORD=... pnpm --filter @campusone/api prisma:seed-staging`)
   - Redis
   - NestJS API (`deploy/railway/Dockerfile.api` / `railway.toml`)
   - Python FastAPI AI Engine (`deploy/railway/Dockerfile.ai-engine` / `deploy/railway/railway.ai.toml`)
3. **GitHub Actions Repository Variable:** Set `vars.STAGING_WEB_URL` & `vars.STAGING_API_URL` in GitHub repo settings to activate automatic remote `staging-smoke-gate` execution after Vercel + Railway URLs are live.
4. **Expo EAS Build Credentials:** Run `eas login` in `apps/mobile` before triggering `eas build --profile staging --platform android`.
