# Security Policy — CampusOne ERP

## Core Security Guarantees
- **Tenant Isolation:** Every tenant-owned table includes `institution_id`, UUID keys, composite/foreign keys, indexes, and PostgreSQL `FORCE ROW LEVEL SECURITY` bound inside `PrismaService.withTenant(...)` transactions.
- **Role & Scope Enforcement:** Deny-by-default RBAC across all 30 roles + ABAC organizational scope checks (`INSTITUTION`, `DEPARTMENT`, `PROGRAMME`, `SECTION`, `ASSIGNED_LEAD`, `ASSIGNED_CASES`, `LINKED_INDIVIDUAL`, `AUDIT_MANDATE`, `INDIVIDUAL`).
- **Authentication & Recovery:** Argon2id password hashing, httpOnly cookies (`access_token`, `refresh_token`), CSRF verification, TOTP MFA for privileged accounts, and single-use SHA-256 hashed invitation & password reset tokens (zero plaintext tokens stored or logged).
- **Private Document Vault:** Financial PDFs, marksheet evidence, identity documents, and certificates are stored strictly inside tenant-isolated private storage (`storage_vault/` / MinIO), never public CDN buckets.
- **Audit Logging:** Security events and material domain mutations append immutable records to `audit_logs` without recording secrets, OTPs, or session tokens.

## Reporting Vulnerabilities
Report security findings privately to the Prathyusha Engineering College IT Administrator & Internal Auditor team; never disclose institutional data or credentials publicly.
