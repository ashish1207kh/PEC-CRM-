# Multi-Tenant Data Isolation (`FORCE RLS`)

- All tenant business and metering tables carry `institution_id` (UUID) with composite indexes and `ENABLE ROW LEVEL SECURITY` + `FORCE ROW LEVEL SECURITY`.
- Runtime connections run under non-owner PostgreSQL role `campusone_app` (`NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS`) with `set_config('app.current_institution_id', ..., true)` inside every Prisma transaction.
- Integration test `apps/api/test/saas-e2e-integration.spec.ts` provisions 3 synthetic colleges (`COLA*`, `COLB*`, `COLC*`) with overlapping emails (`admin@college.test`) to verify strict tenant isolation across reads, entitlements, lifecycle suspensions, invoices, and custom domains.
