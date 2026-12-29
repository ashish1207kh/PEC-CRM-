# SaaS Billing, Invoices & Tax Ledger Separation

## Strict Ledger Separation
- **Company SaaS Ledger (`subscription_invoices`, `subscription_payments`, `credit_notes`, `platform_expenses`):** Tracks B2B institutional software subscriptions strictly using integer paise (zero floating-point arithmetic).
- **College Student Fee Ledger (`fee_invoices`, `fee_transactions`):** Tracks student tuition/exam/transport collections isolated inside each college tenant.

## Features Implemented
- Financial-year-based sequential invoice numbers (`CMP-FY2627-XXXX`), configurable GST basis points (`PlatformCompany.defaultGstBps`), private `%PDF-1.4` storage in `STORAGE_VAULT_DIR`, download audit logs, idempotency keys, credit notes, and HMAC-SHA256 verified sandbox Razorpay webhook ingestion.
