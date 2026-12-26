# CampusOne Security Status

- **Tenant Isolation**: Every tenant table carries `institution_id` with PostgreSQL `FORCE ROW LEVEL SECURITY` via `PrismaService.withTenant` transaction context.
- **Authentication**: Argon2id password hashing (`type: argon2id`), 15m JWT access cookies, rotating 7d refresh cookies, CSRF double-submit protection, TOTP MFA for privileged roles, configurable rate limiting (`ThrottlerModule`).
- **Authorization**: Deny-by-default `JwtCookieAuthGuard` + `RolesGuard` + `@RequirePermission` + `ScopeResolverService` (institution, department, programme, section, subject, assigned lead/ticket/complaint, verified parent-child link).
- **Hardened Boundaries**:
  - `INTERNAL_AUDITOR`: Strictly read-only in guard, services, ticket inbox, web & mobile UI.
  - `IT_ADMINISTRATOR`: Can manage assigned IT tasks/escalations but blocked (`403 Forbidden`) from approving/rejecting change requests; receives zero student/fee PII.
  - `PLATFORM_OWNER`: Platform/tenant/audit telemetry only; blocked from submitting `IT_SUPPORT` tickets and receives zero student/fee/academic PII.
  - `DIGITAL_MARKETING`: Aggregate funnel metrics with small-group suppression (`< 5`); zero individual applicant PII.
  - AI Marks Engine: Extracts boxed sheet rows to pending review only (`EXTRACTED_PENDING_REVIEW`); never creates official marks without human confirmation & sequential `FACULTY -> HOD -> EXAM_CELL -> EXAM_CONTROLLER` approval.
- **Storage**: `vault-codec.ts` enforces path confinement inside tenant dir, exclusive write (`wx`), SHA-256 checksums, and bounded decompression.
