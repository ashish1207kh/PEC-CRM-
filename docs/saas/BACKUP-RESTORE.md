# Backup, Restore & Rollback (`v2.1.0`)

## Backup & Restore
- Take pre-migration custom-format `pg_dump` before applying `20261229000003_saas_platform_v210`.
- Verify isolated restore on staging DB (`rls.sql` + `cloud-start.cjs` `rls_ok = t`) before cutover.

## Rollback
- All `v2.1.0` schema changes are additive (`CREATE TABLE` / `ADD COLUMN IF NOT EXISTS`), preserving `v2.0.0-rc.1` (`8d06909`) compatibility.
- Instant code rollback: promote previous Vercel deployment and roll back Railway API deployment cleanly while database retains compatible baseline tables.
