# Commercial Costing, Profitability & Forecasting Engine (Phases 23–35)

- **Cost-Based Pricing (`computeRecommendedPricePaise`):** Computes `directCostPaise * 10000 / (10000 - targetMarginBps)` (e.g., INR 5,000 direct cost at 80% target margin = INR 25,000 recommended monthly selling price) with low-margin warnings.
- **Usage Metering & Threshold Alerts:** Tracks `UsageRecord` quantities & `providerCostPaise` per month (`AI_QUERIES`, `OCR_PAGES`, `EMAILS`, `SMS`, `WHATSAPP`, `STORAGE_MB`), generating `UsageAlert` records at `50%`, `75%`, `90%`, and `100%`.
- **Internal Customer Profitability:** Computes per-college revenue, cash collected, direct infra/AI/comms costs, gross profit, margin bps, and internal tiers (`HIGHLY_PROFITABLE`, `PROFITABLE`, `NEEDS_REVIEW`, `BELOW_TARGET_MARGIN`, `LOSS_MAKING`) restricted strictly to `PLATFORM_OWNER`.
- **Financial Forecasting:** Saves & evaluates 36- and 60-month growth/churn/CAC/payroll/infra trajectories with break-even college count and CAC payback calculations.
