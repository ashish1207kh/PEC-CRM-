# CampusOne Digital Marketing & Admission Counselling Metrics Catalogue

## 1. Boundary & Privacy Rules
- **No Student PII for `DIGITAL_MARKETING`:** Endpoints under `/marketing/*` never query or return applicant names, emails, phone numbers, TNEA registration numbers, student records, draft marks, or fee receipts.
- **Separate Spend Table:** Marketing campaign budgets (`budget_paise`) and ad spend (`campaign_spend_entries`) are recorded strictly in paise (`INR`) inside the marketing schema and never touch institutional fee ledgers (`fee_invoices`, `fee_structures`).
- **Small-Group Suppression (`k = 5`):** When `actorRole === 'DIGITAL_MARKETING'` and a campaign or source cohort has `1 <= leadsCount < 5`, exact lead counts, admission counts, conversion rate, CPL, and CPA are masked (`suppressed: true`, `displayLeads: "< 5 (Suppressed)"`, `overallConversionRate: "SUPPRESSED_K5"`).
- **Zero Denominator Rule:** If `leadsCount === 0` or `admittedCount === 0`, division-by-zero is avoided by returning `null` / `UNAVAILABLE` instead of `0` or `Infinity`.

## 2. Canonical KPI Definitions

| Metric | Numerator | Denominator | Unit | Zero / Small Cohort Behaviour |
|---|---|---|---|---|
| **Attributed Leads** | Count of `admission_enquiries` matching `campaignCode` or UTM/source tag | — | Count | Masked `< 5` for `DIGITAL_MARKETING` when `1..4` |
| **Admitted Conversion Rate** | Count of `admission_enquiries` where `stage = 'ADMITTED'` | Total attributed leads | `%` | `"UNAVAILABLE"` when denominator is `0`; `"SUPPRESSED_K5"` when `1 <= leads < 5` |
| **Total Campaign Spend** | `SUM(campaign_spend_entries.amount_paise)` per campaign / cohort | — | INR (`₹`) | `₹0` when no spend entries recorded |
| **Cost Per Lead (CPL)** | Total campaign spend (`amount_paise`) | Attributed leads | INR (`₹`) | `null` when `leads === 0` or suppressed (`k < 5`) |
| **Cost Per Admission (CPA)** | Total campaign spend (`amount_paise`) | Admitted count (`stage = 'ADMITTED'`) | INR (`₹`) | `null` when `admitted === 0` or suppressed (`k < 5`) |

## 3. Funnel Stage Progression & Ownership
1. **Lead Attribution:** Captured via public enquiry submission (`POST /api/v1/public/crm/enquiries` with UTM campaign/source), Admissions Officer entry, or validated Campaign CSV import (`/marketing/import/preview` -> `/marketing/import/commit`).
2. **Counsellor Assignment:** Only `ADMISSION_OFFICER` or `INSTITUTION_SUPER_ADMIN` assigns leads via `POST /api/v1/crm/enquiries/:id/assign`. Reassignment atomically marks previous active `enquiry_assignments` rows `active = false, unassigned_at = now()`, immediately revoking access for the prior counsellor.
3. **Outreach & Suppression:** `ADMISSION_COUNSELLOR` logs `CALL`, `NOTE`, `FOLLOW_UP`, `VISIT`, or `SUPPRESSION` via `POST /api/v1/crm/enquiries/:id/activities`. Setting `contactOptOut = true` blocks subsequent `CALL` outreach with `403 Forbidden`.
4. **Handoff & Conversion:** Counsellor clicks **Hand Off for Verification** (`POST /api/v1/crm/enquiries/:id/handoff`). Direct transition to `ADMITTED` is forbidden for counsellors. Only `ADMISSION_OFFICER`, `REGISTRAR`, or `INSTITUTION_SUPER_ADMIN` may execute 1-click conversion (`POST /api/v1/crm/enquiries/:id/convert`).
