# CampusOne Release & Disaster Recovery Guide

## 1. Local & Campus Build / Verification Sequence
```powershell
docker compose up -d
npx.cmd pnpm@9.15.0 install --frozen-lockfile
npx.cmd pnpm@9.15.0 --filter @campusone/shared-types build
npx.cmd pnpm@9.15.0 --filter @campusone/api prisma:generate
npx.cmd pnpm@9.15.0 --filter @campusone/api prisma:migrate
# Apply FORCE RLS & non-owner campusone_app privileges as postgres superuser:
Get-Content apps\api\prisma\rls.sql -Raw | docker exec -i campusone-postgres-1 psql -U postgres -d campusone
npx.cmd pnpm@9.15.0 --filter @campusone/api prisma:seed
npx.cmd pnpm@9.15.0 type-check
npx.cmd pnpm@9.15.0 lint
npx.cmd pnpm@9.15.0 build
npx.cmd pnpm@9.15.0 --filter @campusone/api test
```

## 2. Additive Migration & Non-Owner RLS Guarantee
- **Additive Schema Discipline:** New enum values (`ALTER TYPE ... ADD VALUE IF NOT EXISTS`) must stay isolated in their own migration (`0007_enum_roles_scopes`) prior to DML/DDL tables referencing them (`0008_dynamic_rbac_marketing_grc_audit`).
- **Database App Role:** `DATABASE_URL` in production/local runtime connects as `campusone_app` (non-owner, `NOBYPASSRLS`). Only schema migrations run via `DATABASE_ADMIN_URL` (`postgres`).
- **Audit Log Immutability:** `apps/api/prisma/rls.sql` explicitly revokes `UPDATE` and `DELETE` on `audit_logs` from `campusone_app`.

## 3. Backup & Restore Procedure (PostgreSQL + MinIO Vault)
1. **Logical DB Backup:**
   ```powershell
   docker exec campusone-postgres-1 pg_dump -U postgres -Fc campusone > campusone-backup.dump
   ```
2. **Restore & RLS Re-Verification:**
   ```powershell
   docker exec -i campusone-postgres-1 pg_restore -U postgres -d campusone --clean --if-exists < campusone-backup.dump
   Get-Content apps\api\prisma\rls.sql -Raw | docker exec -i campusone-postgres-1 psql -U postgres -d campusone
   ```
3. **Verification Post-Restore:** Run `pnpm --filter @campusone/api test` to verify RLS tenant boundaries, 30-role policy matrix parity (`14,400` decisions), active custom roles, and audit log immutability.

## 4. Safe Rollback Strategy
- Custom policy drafts use optimistic concurrency (`version`) and snapshot storage (`policy_change_requests.snapshot_json`) without overwriting published active rules until independently approved.
- Custom roles can be archived (`POST /api/v1/rbac/dynamic/roles/:id/state`) once active user bindings are revoked, preserving audit history.
- Published student marks are never deleted or overwritten; reversals/updates increment `MarkEntry.version`.
