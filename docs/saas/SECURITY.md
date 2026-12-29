# Security Controls (`v2.1.0`)

- Platform Owner endpoints require `Role.PLATFORM_OWNER` AND `CAMPUSONE_OWNER_ID` verification (`SaasService.assertPlatformOwner`).
- Company profitability metrics (`/platform/profitability`) are restricted strictly to `PLATFORM_OWNER` and never exposed to institutional clients.
- Suspension enforces immediate PostgreSQL session revocation and read-only/billing-only enforcement in `JwtCookieAuthGuard`.
- Downgrading or disabling modules preserves institutional records and never disables `auth`, `rbac`, `policies`, `audit`, `platform`, or `tenant` self-service.
- Subscription PDFs store privately under `STORAGE_VAULT_DIR` (never public Cloudinary folders) with download audit logs.
- Payment webhooks verify `x-razorpay-signature` HMAC-SHA256 when configured and enforce `providerEventId` idempotency; single failed webhook never auto-suspends colleges.
