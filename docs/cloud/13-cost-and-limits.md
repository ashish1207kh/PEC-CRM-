# Cloud Staging Cost & Resource Limits (Illustrative Planning Estimate)

> Pricing below uses illustrative public starter tiers and is **Synthetic / To Be Confirmed** against actual Vercel & Railway billing quotes before production approval.

| Component | Staging Sizing | Estimated Monthly USD | Equivalent INR (Approx @ ₹85/USD) |
|---|---|---|---|
| **Vercel (Frontend Web)** | Hobby / Pro Staging | \$0 – \$20 | ₹0 – ₹1,700 |
| **Railway NestJS API** | 1 vCPU / 1 GB RAM | \$5 – \$15 | ₹425 – ₹1,275 |
| **Railway PostgreSQL 16** | 1 vCPU / 1 GB / 10 GB Volume | \$5 – \$15 | ₹425 – ₹1,275 |
| **Railway Redis** | Shared / 256 MB | \$0 – \$5 | ₹0 – ₹425 |
| **Railway FastAPI AI Engine** | 2 vCPU / 2 GB RAM (OpenCV/PaddleOCR) | \$10 – \$25 | ₹850 – ₹2,125 |
| **Total Monthly Staging** | All 5 Services | **\$20 – \$80 / mo** | **₹1,700 – ₹6,800 / mo** |
