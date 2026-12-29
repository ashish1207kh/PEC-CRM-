# Capacity & Growth Planning (1,000 to 25,000 Students)

| Resource | 1,000 Students | 5,000 Students | 10,000 Students | 25,000 Students |
|---|---:|---:|---:|---:|
| Peak Concurrent Users (~15% MAU morning attendance) | ~180 | ~900 | ~1,800 | ~4,500 |
| Recommended Server CPU / RAM (All-in-One Option A) | 4 vCPU / 8 GB | 8 vCPU / 16 GB | 16 vCPU / 32 GB | 2x App Nodes (16 GB) + 32 GB DB |
| PostgreSQL + Audit Log Growth / Year | ~1.5 GB | ~6 GB | ~12 GB | ~30 GB |
| Private Vault (PDF Invoices + Marksheet Scans + WebP) / Year | ~8 GB | ~35 GB | ~70 GB | ~175 GB |
| AI OCR CPU Worker Queue | 1 Worker (2 GB RAM) | 2 Workers (4 GB RAM) | 4 Workers (8 GB RAM) | Dedicated GPU/CPU OCR Node |
| Campus Uplink / LAN Bandwidth | 100 Mbps LAN | 1 Gbps LAN | 1 Gbps Redundant | 10 Gbps Core Switch |

- All private vault PDFs stay tiny (`~3 KB` per fee invoice) while WebP compression keeps profile/gallery assets `~60–80%` smaller than uncompressed phone camera uploads.
