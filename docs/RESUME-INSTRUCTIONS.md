# Resume & Deployment Instructions (`v2.0.0-rc.1`)

## Local Verification Startup
1. Start local infrastructure: `docker compose up -d` (PostgreSQL 16, Redis 7, MinIO).
2. Optional fresh DB initialization (staging verification):
   - Create runtime role `campusone_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) with a unique random secret outside source control.
   - Run `prisma migrate deploy` as DB owner (`postgres`), then apply `apps/api/prisma/rls.sql`.
   - Seed staging tenant cleanly: `STAGING_SEED_PASSWORD=<unique_password> pnpm --filter @campusone/api prisma:seed-staging`.
3. Run AI Engine: `cd services/ai-engine && AI_INTERNAL_TOKEN=<secret> py -3.11 -m uvicorn main:app --host 127.0.0.1 --port 8000`
4. Run NestJS API: `cd apps/api && REDIS_URL=redis://127.0.0.1:6379 AI_INTERNAL_TOKEN=<secret> node dist/src/main.js`
5. Run Next.js Web App: `cd apps/web && npx next start -p 3008`

## Cloud Staging Deployment (Vercel + Railway)
- Connect private GitHub repo (`feature/cloud-staging` or tag `v2.0.0-rc.1`) to Vercel & Railway per `docs/cloud/03-vercel-setup.md` and `docs/cloud/04-railway-api-setup.md`.
- Run `node smoke.mjs https://<vercel-origin> https://<railway-api-origin>` after provisioning.
