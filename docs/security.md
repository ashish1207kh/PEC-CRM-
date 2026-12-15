# CampusOne Security & OWASP ASVS Checklist

- **Tenant Isolation**: PostgreSQL RLS enforced on all tenant-owned tables via `app.current_institution_id` set transaction-locally (`set_config(..., true)`). App role (`campusone_app`) does not own tables or bypass RLS.
- **Authentication**: Argon2id password hashing, short-lived JWT access tokens (15m), rotating refresh tokens (7d) stored as Argon2id hashes.
- **Authorization**: Deny-by-default `RolesGuard` on all protected endpoints; `institutionId` always sourced from authenticated JWT, never client input.
- **Audit Logging**: All mutations to attendance, marks, fees, and roles are recorded in `audit_logs`.
- **AI Safety**: AI marks-sheet engine never writes directly to official marks; human approval required.
