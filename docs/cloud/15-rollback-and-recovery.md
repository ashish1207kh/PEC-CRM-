# Rollback & Recovery Procedures

## Git & Build Rollback
1. **Previous Verified Releases:** Annotated tags `v1.0.0` (`52c7c65`), `v2.0.0` (`fd16be9`), and `v2.0.0-rc.1` remain immutable in the private repository.
2. **Vercel Frontend Rollback:** Promote the previous known-good Vercel deployment immediately via Vercel Dashboard -> Deployments -> Promote to Production (takes seconds, zero rebuild wait).
3. **Railway Service Rollback:** Roll back the `apps/api` or `services/ai-engine` deployment in Railway Deployments tab and re-verify `/api/v1/health`.

## Database Recovery SOP
1. Always take an encrypted pre-migration `pg_dump --format=custom` snapshot before applying schema changes to staging or production.
2. Restore isolated snapshot into a fresh database, re-apply `apps/api/prisma/rls.sql`, verify `cloud-start.cjs` RLS check (`rls_ok = t`), and swap connection string cleanly.
