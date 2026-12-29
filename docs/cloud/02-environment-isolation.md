# Environment Isolation Matrix

| Environment | Frontend Host | API / Worker Host | Database | Redis | Purpose |
|---|---|---|---|---|---|
| **Local Dev** | `localhost:3008` | `127.0.0.1:3001` | Local Docker PostgreSQL (`campusone`) | Local Redis `127.0.0.1:6379` | Developer workflow (`PEC01`, `TECH02`) |
| **Cloud Staging** | Vercel Preview / Staging | Railway Staging Service | Isolated Railway Postgres (`PEC-STAGING`, `TECH02-STAGING`) | Railway Staging Redis | Pre-release QA & integration smoke tests |
| **Future Production** | Custom Institutional Domain | Dedicated On-Premise / Private Cloud | Dedicated Production PostgreSQL 16 | Dedicated Production Redis | Live Prathyusha Engineering College operations |

## Environment Templates (Zero Committed Secrets)
- `.env.example` — shared baseline defaults
- `.env.local.example` — local Docker development
- `.env.staging.example` — Vercel + Railway staging template
- `.env.production.example` — production template

All real `.env`, `.env.staging`, `.env.production`, and `.cloud-staging-creds*` files are excluded via `.gitignore`.
