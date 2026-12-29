# Provider & Technology Cost Comparison

> Pricing notes checked conceptually (`2026-12-29`). Carrier rates, GST (18%), and cloud USD pricing fluctuate; obtain formal written vendor quotes prior to procurement.

| Capability | Option 1 (Selected Default / FOSS) | Option 2 (External SaaS Alternative) | Cost & Operational Trade-off |
|---|---|---|---|
| **Backend Framework** | NestJS 10 + Laravel 11 compat | Commercial ERP SaaS | ₹0 licence cost; full source ownership |
| **Database & Isolation** | PostgreSQL 16 (`FORCE RLS`) / MySQL 8 | Managed RDS / Aurora | On-campus PostgreSQL gives native DB RLS isolation at ₹0 licence |
| **File & PDF Vault** | Local Storage Vault + MinIO | AWS S3 / GCS | Zero egress charges on campus LAN; instant private PDF streaming |
| **Image CDN & WebP** | Local `Sharp` WebP optimization + MinIO | Cloudinary Programmable Media | Local WebP eliminates transformation fees for student photos & IDs |
| **Transactional Email** | Institutional SMTP Relay | Amazon SES (`~₹0.008–₹0.02/email Est.`) | Official AWS SES docs govern per-1,000 pricing; verify current region charges |
| **SMS & WhatsApp** | In-App/Push priority first (`₹0`) | Registered DLT BSP / WhatsApp BSP | Quote required for Indian DLT SMS (~₹0.15–₹0.25) & WhatsApp utility templates |
| **AI Marks OCR** | Self-hosted Python FastAPI + PaddleOCR | Cloud Vision / Document AI APIs | Local CPU server avoids per-page cloud OCR API fees & keeps marks confidential |
