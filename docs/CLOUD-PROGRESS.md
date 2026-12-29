# Cloud Staging Preparation Progress (`v2.0.0-rc.1`)

- [x] Branch `feature/cloud-staging` created from verified Phase 2 baseline (`fd16be9`)
- [x] Fail-closed Vercel rewrite (`beforeFiles`) & disabled mock engine fallback in staging/prod
- [x] Fail-closed Railway boot check (`apps/api/cloud-start.cjs`), `trust proxy`, explicit CORS, Swagger gating
- [x] Tenant-scoped `RedisService` + live health telemetry + `x-ai-internal-token` FastAPI bridge
- [x] Clean empty-DB Prisma migration baseline + `FORCE ROW LEVEL SECURITY` migration verified on disposable DB
- [x] Idempotent `apps/api/prisma/seed-staging.ts` (`PEC-STAGING` + `TECH02-STAGING`) verified x2
- [x] Mobile staging env enforcement (`apps/mobile/src/config/env.ts`, `eas.json`)
- [ ] Live Vercel / Railway hosted deploy (requires user Vercel/Railway CLI login or dashboard tokens — see `docs/cloud/17-pending-integrations.md`)
