# Initial Setup Cost Analysis (INR) — CampusOne Enterprise ERP

> **Honesty & Pricing Policy:** Prices below distinguish observed open-source ₹0 software licenses from hardware/cloud/telecom estimates (`Estimate — vendor quotation required`). Currency assumption where USD vendor fees apply: `1 USD = ₹85` (indicative rate; check current RBI/bank conversion + 18% GST at purchase).

## 1. Deployment Scenarios Evaluated
- **Option A — Cost-Efficient On-Campus Server Deployment (Recommended for Prathyusha Engineering College)**: Existing campus intranet/rack server + UPS + local PostgreSQL/Redis/MinIO + Python PaddleOCR AI engine + Campus CA TLS.
- **Option B — Hybrid On-Campus + Cloud Auxiliary**: On-campus ERP/Database + Cloudinary public image CDN + managed SES/SMS/WhatsApp transactional gateway for parents outside LAN.
- **Option C — Fully Managed Cloud Deployment**: Cloud VM/Container orchestration + Managed DB/Redis + Object Storage + full external messaging stack.

## 2. One-Time Initial Setup Breakdown (5,000-Student Baseline)

| Line Item | Option A (On-Campus) | Option B (Hybrid) | Option C (Cloud) | Source / Verification Status |
|---|---|---|---|---|
| ERP Application, NestJS/Laravel, Web, AI OCR Software | ₹0 (Open Source / Internal Build) | ₹0 | ₹0 | MIT / Apache-2.0 / GPL-compatible stack verified |
| Database Engine (PostgreSQL 16 / MySQL 8 + phpMyAdmin) | ₹0 | ₹0 | Managed SaaS (see monthly) | Self-hosted FOSS |
| On-Campus Server + ECC RAM + RAID NVMe (16–32 GB / 2 TB) | ₹1,40,000 – ₹2,50,000 *(Est.)* | ₹1,40,000 – ₹2,50,000 *(Est.)* | ₹0 | Vendor quote required (Dell/HPE/Lenovo India) |
| Offline UPS / Backup NAS Drive (4 TB USB/NAS) | ₹25,000 – ₹45,000 *(Est.)* | ₹25,000 – ₹45,000 *(Est.)* | ₹0 | Local vendor quote required |
| Campus Domain (`.edu.in`) + Local CA / ACME TLS | ₹1,500 / Free internal CA | ₹1,500 | ₹1,500 | ERNET / Let's Encrypt |
| TRAI DLT Registration (Principal Entity + Headers/Templates) | ₹0 (if In-App only) | ₹5,900 *(Est. incl. GST)* | ₹5,900 *(Est. incl. GST)* | Indian Telecom DLT portals (PingConnect/Jio/Airtel) — verify current tariff |
| Google Play Developer One-Time Registration | $25 (~₹2,125 + taxes) | $25 (~₹2,125 + taxes) | $25 (~₹2,125 + taxes) | Official Play Console fee ($25 USD one-time) |
| Apple Developer Program (Optional if native iOS App Store) | ₹0 (Use PWA/Web per campus spec) | $99/yr (~₹8,415/yr) | $99/yr (~₹8,415/yr) | Optional; Master spec notes iPhone uses responsive Web |
| Canela Trial Commercial Display Font Licence | ₹0 (Omitted — Georgia fallback used) | Optional vendor quote | Optional vendor quote | Commercial Type license quote required if purchased |

See [`CampusOne-Costing-Calculator.xlsx`](./CampusOne-Costing-Calculator.xlsx) for editable assumption formulas across **1,000**, **5,000**, **10,000**, and **25,000** student tiers.
