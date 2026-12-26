# CampusOne On-Campus Production Deployment Guide

## Prerequisites
- Ubuntu Server / RHEL inside Prathyusha Engineering College LAN
- Docker Engine 26+ & Docker Compose v2
- Internal DNS + Internal CA certificate (referenced in `infra/Caddyfile`)
- Non-owner PostgreSQL runtime account (`campusone_app`) without `BYPASSRLS` or `SUPERUSER`

## Step-by-Step Deployment
1. **Configure Environment**
   - Copy `.env.example` to `.env` with strong random 64-char secrets (`JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`), non-owner `DATABASE_URL`, and `CAMPUSONE_COMPRESS_UPLOADS=false` initially until restore tools are confirmed.
2. **Start Core Services**
   - Run `docker compose -f docker-compose.prod.yml up -d postgres redis minio`
3. **Run Migrations & Register Records**
   - Run `pnpm --filter @campusone/api prisma:migrate` inside API container or admin runner.
   - Verify RLS: `SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public';`
4. **Launch Application Stack**
   - Run `docker compose -f docker-compose.prod.yml up -d --build`
   - Verify `https://campusone.prathyusha.internal/api/v1/health` returns `{"status":"ok"}`.
5. **Rollback Procedure**
   - Revert image tag in `docker-compose.prod.yml` (`git checkout <previous-tag>`).
   - Keep additive database tables intact until clean backup verification; keep `CAMPUSONE_COMPRESS_UPLOADS=false` while legacy files are read through `vault-codec.ts`.
