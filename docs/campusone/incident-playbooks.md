# CampusOne Security Incident Response Playbooks

All incidents are tracked inside `/admin/grc` (`GrcService.createOrUpdateIncident` -> `security_incidents` table with chronological `timeline_json`).

## 1. Unauthorized Cross-Tenant or Privilege-Escalation Attempt
- **Trigger:** Unexpected `403 RBAC_ACCESS_DENIED` spike, attempt to supply foreign `institution_id`, or anomalous `RolesGuard` failure in `/rbac/audit/search`.
- **Containment:**
  1. Revoke affected active sessions immediately (`POST /api/v1/auth/sessions/:id/revoke` or set `sessions.revoked_at = now()` — `JwtCookieAuthGuard` validates live revocation on every request).
  2. Suspend affected custom role bindings via Access Review `REVOKE` or `/admin/roles` to bump `institution.policy_revision`.
- **Eradication & Recovery:** Inspect PostgreSQL `FORCE ROW LEVEL SECURITY` verification logs, confirm non-owner `campusone_app` role integrity (`apps/api/prisma/rls.sql`), rotate compromised passwords/MFA secrets.

## 2. Compromised Faculty / Exam Cell / Admin Credentials
- **Trigger:** Unusual login IP/device history (`GET /api/v1/auth/login-history`), self-approval attempts blocked by service checks, or suspicious marks draft activity.
- **Containment:** Revoke all user sessions, disable user (`is_active = false`), reset TOTP MFA enrollment, and review draft marks (`state != 'PUBLISHED'`). Note: published marks cannot be overwritten cleanly; corrections require a new versioned approval chain.

## 3. Marketing / CRM Lead Suppression Breach or Bulk Data Scraping Attempt
- **Trigger:** Attempts by non-admissions roles to access `/crm/enquiries`, counsellor outreach after `contactOptOut = true`, or excessive export volume.
- **Containment:** Verify `MarketingService` `k=5` suppression threshold, confirm `EnquiryAssignment` active status, log incident in `security_incidents` with affected lead IDs, and notify Data Protection contact.

## 4. Database / Service Outage or Audit Outbox Backlog
- **Trigger:** Postgres/Redis/MinIO unavailability or growth in `audit_outbox` `PENDING`/`FAILED` count.
- **Recovery:** Restore container stack, run `POST /api/v1/rbac/audit/outbox/deliver` once sink recovers, and document root cause on the GRC Incident timeline.
