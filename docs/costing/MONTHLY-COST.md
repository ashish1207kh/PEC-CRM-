# Monthly Operating Cost Analysis (INR) — Option A / B / C

> Exact formulas & editable volumes across **1,000**, **5,000**, **10,000**, and **25,000** students live in [`CampusOne-Costing-Calculator.xlsx`](./CampusOne-Costing-Calculator.xlsx). Line items outside FOSS hosting are marked **Estimate — verify provider quote**.

## Baseline Workload Assumptions (Per Month)

| Metric | 1,000 Students | 5,000 Students (PEC Scale) | 10,000 Students | 25,000 Students |
|---|---:|---:|---:|---:|
| Staff Accounts | 90 | 350 | 650 | 1,500 |
| Parent Portal Accounts | 1,000 | 5,000 | 10,000 | 25,000 |
| Monthly Active Users (MAU) | 1,600 | 8,000 | 16,000 | 38,000 |
| In-App & Push Notifications (`₹0` marginal cost) | 12,000 | 60,000 | 1,20,000 | 3,00,000 |
| Transactional Emails (SES/SMTP) | 4,000 | 20,000 | 40,000 | 1,00,000 |
| Critical/Emergency SMS (DLT Fallback Only) | 1,000 | 5,000 | 10,000 | 25,000 |
| Utility WhatsApp Alerts (Opt-in Admissions/Fee) | 1,000 | 5,000 | 10,000 | 25,000 |
| Monthly Image Uploads (WebP-optimized) | 1,500 | 5,000 | 10,000 | 20,000 |
| Monthly Document/Invoice PDFs (Private Vault) | 3,000 | 15,000 | 30,000 | 75,000 |

## Indicative Monthly Recurring Summary (5,000 Students Baseline, INR/Month)

| Cost Component | Option A (On-Campus) | Option B (Hybrid) | Option C (Managed Cloud) | Notes |
|---|---|---|---|---|
| Compute + DB + Redis Hosting | ₹0 *(Campus Infra)* | ₹0 *(Campus Infra)* | ₹18,000 – ₹35,000 *(Est.)* | Option C includes cloud VM, managed DB, S3 |
| Campus Electricity + Allocated Fibre Portion | ₹4,500 *(Est.)* | ₹4,500 *(Est.)* | ₹0 | Dedicated campus server power + cooling share |
| Email Dispatch (In-house SMTP vs SES Est.) | ₹0 *(In-house)* | ₹200 *(Est. ~₹0.01/email)* | ₹200 *(Est.)* | Zero cloud email fee if institution SMTP relay used |
| SMS DLT Fallback (Critical OTP/Absences) | ₹0 *(If In-App/LAN only)* | ₹1,000 *(Est. ~₹0.20/SMS)* | ₹1,000 *(Est.)* | DLT carrier tariff varies; vendor quote required |
| WhatsApp Utility Alerts (Optional) | ₹0 | ₹3,900 *(Est. ~₹0.78/conv)* | ₹3,900 *(Est.)* | Meta India utility conversation rates vary by BSP |
| Image Storage / Cloudinary | ₹0 *(MinIO + Sharp WebP)* | ₹0 Free Tier / $89 *(Est.)* | ₹0 – ₹7,565 *(Est.)* | Free up to Cloudinary free credits; MinIO stays ₹0 |
| Monitoring & Maintenance Retainer | ₹8,000 *(Internal IT Est.)* | ₹12,000 *(Est.)* | ₹18,000 *(Est.)* | Preventive patching & backup verification |
| **Estimated Monthly Total (5k Students)** | **~₹12,500 / mo** | **~₹21,600 / mo** | **~₹48,665+ / mo** | Editable in accompanying Excel workbook |
