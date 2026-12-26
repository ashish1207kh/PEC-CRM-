# CampusOne Deployment Readiness

| Area | Status | Notes |
|---|---|---|
| Local Docker Stack | `[V]` Verified | Postgres 16, Redis 7, MinIO containers verified |
| Prisma Schema & RLS (`0001`–`0010`) | `[V]` Verified | Non-owner `campusone_app` enforced; `146/146` Vitest tests pass |
| Production Dockerfiles & Compose | `[D]` Developed | `apps/api/Dockerfile`, `apps/web/Dockerfile`, `docker-compose.prod.yml` |
| Reverse Proxy / HTTPS & Backup Script | `[D]` Developed | `infra/Caddyfile`, `infra/scripts/backup-and-verify.sh`, runbooks in `docs/` |
| Staging Release Gate | `[!]` Hold | Hold for campus policy sign-off, external credentials & signed device builds |
