# Annual Cost, Per-Student Economics & 3/5-Year TCO (INR)

All values below link dynamically to assumptions in [`CampusOne-Costing-Calculator.xlsx`](./CampusOne-Costing-Calculator.xlsx) (5,000-student Prathyusha scale reference unless noted).

## 1. Multi-Year Total Cost of Ownership (5,000 Students, Indicative Estimates)

| Deployment Option | Year 1 Setup + Recurring | Recurring Annual (Yr 2+) | Cost / Student / Year | Cost / Active User / Month | 3-Year TCO *(Est.)* | 5-Year TCO *(Est.)* |
|---|---|---|---|---|---|---|
| **Option A — On-Campus Only** | ₹3,32,125 | ₹1,50,000 | ₹30 – ₹66 / yr | ~₹1.56 / mo | ₹6,32,125 | ₹9,32,125 |
| **Option B — Hybrid On-Campus + Comms** | ₹4,47,225 | ₹2,59,200 | ₹52 – ₹89 / yr | ~₹2.70 / mo | ₹9,65,625 | ₹14,84,025 |
| **Option C — Fully Managed Cloud** | ₹5,91,985 | ₹5,83,980 | ₹117 / yr | ~₹6.08 / mo | ₹17,59,945 | ₹29,27,905 |

## 2. Scale Sensitivity Comparison (Annual Recurring Cost)
- At **1,000 students**, Option A campus hosting keeps annual recurring cost under ~₹1.1L/year, whereas minimum cloud cluster floors make Option C disproportionately costly per student.
- At **10,000–25,000 students**, WebP compression (`50–75%` image byte savings verified locally via `Sharp`) and In-App/Push-first routing keep Option A / B communication costs strictly bounded by department INR budgets (`communication_budgets`).
