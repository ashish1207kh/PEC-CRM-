# Custom Domain & Institution Login Resolution

1. **College Code URL:** `/college/<CODE>/login` (always preserved fallback).
2. **Campusone Subdomain:** `<slug>.campusone.local` (or configured wildcard domain).
3. **College Custom Domain:** `erp.<college-domain>` registered in `tenant_domains` (unique domain constraint preventing cross-college hijacking).

## Server-Side Verification
- Domain records follow lifecycle `PENDING` → `VERIFYING` → `VERIFIED` → `ACTIVE` (`FAILED`/`DISABLED`/`REMOVED`).
- `/api/v1/public/saas/resolve-domain` resolves only `VERIFIED`/`ACTIVE` domains belonging to active institutions and never trusts raw arbitrary `Host` headers.
