# Known Issues & Pending External Dependencies (`v2.1.0`)

1. **Docker Desktop Halted on Workstation:** PostgreSQL 16 and Redis containers are stopped on this host after server restart; DB-dependent Vitest specs (`saas-e2e-integration.spec.ts`, `staging-redis-rls.spec.ts`, etc.) and live browser smoke could not run against live Postgres in this pass (`BLOCKED` locally until Docker Desktop starts).
2. **Payment Gateway / Live DNS / Cloud Dashboards:** Razorpay sandbox API credentials, real wildcard/custom DNS CNAME/TXT records, and Vercel/Railway CLI auth tokens are not configured locally.
3. **Commercial Tax & Legal Review:** Default `1800` bps (18% GST) and draft INR plan amounts remain configurable drafts pending Company Accounting & Legal approval prior to commercial billing.
4. **Physical Mobile Devices:** Mobile builds are type-checked (`tsc --noEmit`), not run on physical Android/iOS hardware (`NOT TESTED` on physical devices).
