# SaaS Deployment SOP (`v2.1.0`)

1. Apply database migrations as migration owner (`postgres` / `DIRECT_URL`), including `20261229000002_college_brand` and `20261229000003_saas_platform_v210`.
2. Re-run `apps/api/prisma/rls.sql` to guarantee `FORCE ROW LEVEL SECURITY` across all new tenant-owned tables (`tenant_brandings`, `tenant_domains`, `tenant_subscriptions`, `subscription_invoices`, `usage_records`, etc.).
3. Configure `CAMPUSONE_OWNER_ID` in Railway NestJS API environment variables matching the verified `PLATFORM_OWNER` UUID.
4. Set `API_BACKEND_URL` in Vercel project settings pointing to the live HTTPS Railway API host.
5. Verify `/api/v1/public/saas/system-status` and run `node smoke.mjs`.
