# CampusOne GRC Registers, Controls & Operating Calendar

## 1. Registers (Tenant-Isolated with PostgreSQL FORCE RLS)
1. **Controls Register (`grc_controls`)** & **Control Tests (`grc_control_tests`)**
   - Tracks NIST CSF function (`GOVERN`, `IDENTIFY`, `PROTECT`, `DETECT`, `RESPOND`, `RECOVER`), system name, owner role, operator role, cadence, and immutable test evidence (`PASS`, `GAP`, `NOT_TESTED`).
2. **Risk Register (`grc_risks`)**
   - Records asset, threat scenario, affected people, likelihood (`1..5`), impact (`1..5`), inherent score (`L × I`), risk level, and treatment status.
3. **Obligations Register (`grc_obligations`)**
   - Tracks Anna University / AICTE / DPDP Act compliance obligations mapped to institutional controls.
4. **Findings & Remediation Register (`grc_findings`)**
   - Tracks findings from control tests/audits through `OPEN -> REMEDIATED -> VERIFIED -> CLOSED` (or `RETURNED`).
   - **Separation of Duties:** `GrcService.transitionFinding` rejects closure (`CLOSED` / `VERIFIED`) by `finding.ownerUserId`.
5. **Expiring Risk Exceptions (`grc_exceptions`)**
   - Mandatory expiry timestamp in the future and non-empty `compensatingControl`.
   - **Anti-Self-Approval:** `GrcService.decideException` blocks `ex.requestedBy === actorId`.
   - Expired exceptions are flagged cleanly (`EXPIRED`) on dashboard evaluation without mutating `audit_logs`.
6. **Access Review Campaigns (`access_review_campaigns`, `access_review_items`)**
   - Snapshots active delegations (`user_role_assignments`) and custom bindings (`custom_role_bindings`).
   - Decisions (`RETAIN`, `MODIFY`, `REVOKE`) require a rationale, prohibit self-recertification (`item.subjectUserId === actorId`), and on `REVOKE` immediately set `revokedAt` and increment `institution.policy_revision`.
7. **Security Incidents (`security_incidents`) & Patch Records (`patch_records`)**
   - Maintains chronological JSON response timelines, severity classifications, and verification tracking.

## 2. Institutional GRC Operating Calendar

| Cadence | Operational Focus | Primary Owner Roles | Supporting Proof |
|---|---|---|---|
| **Weekly** | Security event triage, failed login anomalies, pending Audit Outbox flush (`POST /rbac/audit/outbox/deliver`) | `IT_ADMINISTRATOR`, `INSTITUTION_SUPER_ADMIN` | Outbox status & incident timeline |
| **Monthly** | Expiring access/exception review check & patch currency verification (`patch_records`) | `IT_ADMINISTRATOR`, `PRINCIPAL` | GRC dashboard & patch status |
| **Quarterly** | Full delegated role & custom role access recertification (`access_review_campaigns`) + sample control tests | `PRINCIPAL`, `INTERNAL_AUDITOR`, `HOD` | Recertification `RETAIN`/`REVOKE` logs |
| **Bi-Annual / Annual** | DPDP privacy review, disaster recovery restore drill verification, full policy baseline sign-off | `PRINCIPAL`, `REGISTRAR`, `INSTITUTION_SUPER_ADMIN` | Signed policy versions & DR evidence |
