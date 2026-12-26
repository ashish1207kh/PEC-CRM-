# CampusOne Backup & Recovery Guide

## What Must Be Backed Up Together
1. **PostgreSQL 16 Database** (includes all ERP tables, RLS policies, audit logs, and CampChamp record metadata).
2. **Local Document Vault / MinIO Storage** (`STORAGE_VAULT_DIR` + MinIO `/data`).
3. **Configuration Snapshot** (encrypted `.env` backup kept offline in IT Vault).

## Automated Daily Schedule & Verification
- Use `infra/scripts/backup-and-verify.sh` on cron (`02:00 IST` daily).
- Every backup writes `SHA256SUMS` and performs an isolated `pg_restore` into `campusone_restore_verify`.
- After verifying, log the drill in CampusOne GRC (`Recovery Evidence` -> `G10`) via `/grc/recovery-evidence`.
