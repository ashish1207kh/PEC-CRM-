# CampusOne Cost Optimization Controls (Phase 09 / 19)

1. **Channel Priority Waterfall (`communication_budgets.channel_priority`)**:
   - Routine academic, attendance, assignment, and invoice-ready alerts route **first** to `IN_APP` (`₹0`) and `PUSH` (`₹0`), avoiding paid SMS/WhatsApp blasts.
2. **Idempotency Deduplication (`communication_delivery_logs.idempotency_key`)**:
   - Prevents duplicate message billing during retries or concurrent triggers.
3. **Consent Separation & Quiet Hours (`user_contact_profiles`)**:
   - Non-essential outreach respects opt-outs and campus quiet hours; transactional SMS reserved strictly for emergency/OTP/critical escalations.
4. **Sharp Local WebP Optimization (`media_assets`)**:
   - Converts PNG/JPEG display assets automatically to `WebP` (quality `82`) + `128px` thumbnails, removing bloated camera EXIF payloads before storage or optional CDN sync.
5. **Private On-Campus PDF Vault (`pdf_document_records`)**:
   - Generates searchable text-stream `%PDF-1.4` financial invoices (~2–4 KB per file!) instead of heavy rasterized PDFs or multi-megabyte scanned images, dramatically cutting disk growth over 5 years.
