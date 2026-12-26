#!/usr/bin/env bash
# CampusOne On-Campus Backup & Isolated Restore Verification Script
set -euo pipefail

BACKUP_ROOT="${BACKUP_ROOT:-/var/backups/campusone}"
STAMP="$(date +%Y%m%d_%H%M%S)"
OUT_DIR="${BACKUP_ROOT}/${STAMP}"
VAULT_DIR="${STORAGE_VAULT_DIR:-/var/campusone/vault}"
DB_ADMIN_URL="${DATABASE_ADMIN_URL:?Set DATABASE_ADMIN_URL}"
TEST_RESTORE_DB="${TEST_RESTORE_DB:-campusone_restore_verify}"

mkdir -p "${OUT_DIR}"
echo "[1/4] Dumping PostgreSQL database..."
pg_dump "${DB_ADMIN_URL}" -Fc -f "${OUT_DIR}/campusone_db.dump"

echo "[2/4] Archiving encrypted/hashed document vault..."
if [ -d "${VAULT_DIR}" ]; then
  tar -czf "${OUT_DIR}/campusone_vault.tar.gz" -C "$(dirname "${VAULT_DIR}")" "$(basename "${VAULT_DIR}")"
fi

echo "[3/4] Writing SHA-256 manifest..."
(cd "${OUT_DIR}" && sha256sum * > SHA256SUMS)

echo "[4/4] Verifying restore into isolated temporary DB (${TEST_RESTORE_DB})..."
psql "${DB_ADMIN_URL}" -c "DROP DATABASE IF EXISTS ${TEST_RESTORE_DB};"
psql "${DB_ADMIN_URL}" -c "CREATE DATABASE ${TEST_RESTORE_DB};"
pg_restore -d "${TEST_RESTORE_DB}" "${OUT_DIR}/campusone_db.dump"
psql -d "${TEST_RESTORE_DB}" -c "SELECT COUNT(*) AS institutions FROM institutions;"
psql "${DB_ADMIN_URL}" -c "DROP DATABASE ${TEST_RESTORE_DB};"

echo "Backup & isolated restore verification PASSED: ${OUT_DIR}"
