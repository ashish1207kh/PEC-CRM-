# PostgreSQL 16 Migrations & FORCE Row-Level Security

## Baseline Migration Consolidation
- `apps/api/prisma/migrations/migration_lock.toml` (`provider = "postgresql"`)
- `apps/api/prisma/migrations/20261229000000_init_baseline/migration.sql` — complete schema DDL generated from `prisma/schema.prisma`.
- `apps/api/prisma/migrations/20261229000001_enable_force_rls/migration.sql` — dynamically applies `ENABLE ROW LEVEL SECURITY`, `FORCE ROW LEVEL SECURITY`, and `tenant_isolation_<table_name>` policies on every `public` table containing `institution_id`, plus grants and `audit_logs` immutability (`REVOKE UPDATE, DELETE`) if `campusone_app` exists.

## Initialization Sequence on Empty PostgreSQL Instance
1. Connect as superuser/owner (`postgres`) to create runtime role `campusone_app` with a strong unique random password outside source control:
   ```sql
   CREATE ROLE campusone_app LOGIN PASSWORD '<UNIQUE_RANDOM_SECRET>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
   ```
2. Run `prisma migrate deploy` using owner/direct URL.
3. Run `apps/api/prisma/rls.sql` as database owner (`postgres`) to assert role constraints and apply `GRANT` / `FORCE RLS` across all tables.
4. Configure application runtime `DATABASE_URL` exclusively with `campusone_app`.
