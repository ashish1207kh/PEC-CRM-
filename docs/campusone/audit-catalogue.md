# CampusOne Security & Governance Audit Event Catalogue

All security-relevant and compliance mutations are written atomically inside the owning Prisma tenant transaction (`AuditService.recordInTx`) to both:
1. `audit_logs` (PostgreSQL `REVOKE UPDATE, DELETE ON TABLE audit_logs FROM campusone_app`)
2. `audit_outbox` (transactional outbox with `PENDING -> DELIVERED / FAILED` state tracking and retry counter).

## Tracked Event Categories

| Module Key | Action Code | Entity | Trigger / Guarantee |
|---|---|---|---|
| `auth` | `LOGIN_SUCCESS`, `LOGIN_FAILED`, `MFA_VERIFIED`, `SESSION_REVOKED`, `WORKSPACE_SWITCHED` | `Session` / `User` | Records correlation ID, outcome, actor, and policy revision |
| `rbac` | `RBAC_ACCESS_DENIED` | `Endpoint` | Emitted cleanly when `RolesGuard` or conditional evaluator blocks access |
| `rbac` | `CUSTOM_ROLE_DRAFT_CREATED`, `CUSTOM_ROLE_DRAFT_SAVED`, `POLICY_CHANGE_SUBMITTED`, `POLICY_CHANGE_APPROVED`, `POLICY_CHANGE_RETURNED` | `CustomRole` / `PolicyChangeRequest` | Captures grant/condition revision diffs; enforces independent reviewer |
| `rbac` | `USER_CUSTOM_ROLE_ASSIGNED`, `USER_CUSTOM_ROLE_REVOKED`, `CUSTOM_ROLE_ARCHIVED`, `CUSTOM_ROLE_RESTORED` | `CustomRoleBinding` / `CustomRole` | Bumps `institution.policy_revision` on mutation |
| `crm` | `ENQUIRY_CREATED`, `ENQUIRY_ASSIGNED`, `ENQUIRY_ACTIVITY_*`, `ENQUIRY_HANDOFF_SUBMITTED`, `ENQUIRY_CONVERT_TO_STUDENT` | `AdmissionEnquiry` / `EnquiryAssignment` | Captures counsellor handover, suppression (`contactOptOut`), and conversion |
| `marketing` | `MARKETING_CAMPAIGN_CREATED`, `MARKETING_CAMPAIGN_UPDATED`, `MARKETING_SPEND_RECORDED`, `MARKETING_IMPORT_COMMITTED` | `MarketingCampaign` / `CampaignSpendEntry` | Captures campaign spend in paise and validated CSV imports |
| `marks` | `MARK_UPSERT`, `MARK_STATE_TRANSITION`, `AI_SCAN_APPROVED` | `MarkEntry` | Enforces anti-self-approval (`submittedBy !== hodApprover`) & immutable versions |
| `grc` | `GRC_CONTROL_CREATED`, `GRC_CONTROL_TESTED`, `GRC_RISK_CREATED`, `GRC_FINDING_*`, `GRC_EXCEPTION_*`, `ACCESS_REVIEW_*`, `SECURITY_INCIDENT_*`, `PATCH_RECORD_LOGGED` | `Grc*` / `AccessReviewItem` | Tracks test pass/gap results, revocations, and incident timelines |
