# CampusOne On-Premises Deployment, Offline Bundle, CA & Backup Guide

## On-Campus Stack (Zero External Runtime Calls)
- **Reverse Proxy (Local CA HTTPS)**: Caddy (`infra/Caddyfile`) with `tls internal`
- **Web (`apps/web`)**: Next.js 15 + self-hosted `@fontsource/inter` (no CDN, no external fonts)
- **API (`apps/api`)**: NestJS 10 + Prisma 6 + PostgreSQL 16 (`FORCE ROW LEVEL SECURITY` via non-owner `campusone_app` role) + Redis 7 + MinIO S3
- **AI Engine (`services/ai-engine`)**: Python 3.11 + FastAPI + OpenCV 5 + HOG-KNN / Template Matching (`evaluate.py`)
- **Mobile (`apps/mobile`)**: Expo 52 + `expo-secure-store` + Capacitor (`infra/capacitor.config.ts`) + `infra/android/network_security_config.xml`

## Clean Startup Commands
```powershell
copy .env.example .env
copy .env apps\api\.env
docker compose up -d
pnpm install
pnpm --filter @campusone/shared-types build
pnpm --filter @campusone/api prisma:generate
$env:DATABASE_URL="postgresql://postgres:postgres@localhost:5432/campusone?schema=public"
pnpm --filter @campusone/api exec prisma db push
Get-Content apps\api\prisma\rls.sql | docker exec -i campusone-postgres-1 psql -U postgres -d campusone
pnpm --filter @campusone/api prisma:seed
pnpm dev
```

And start the AI Marksheet Engine:
```powershell
cd services\ai-engine
py -3.11 -m uvicorn main:app --host 127.0.0.1 --port 8000
```

## Installing Local Campus CA Certificate
- **Windows / macOS Laptops**: Download `pec-campus-root.crt` from the intranet `/help` page -> Double-click -> Install into `Trusted Root Certification Authorities` (Windows) or `System Keychain -> Always Trust` (macOS).
- **Android**: Download `.crt` -> `Settings -> Security -> Encryption & credentials -> Install a certificate -> CA certificate`. Also bundled inside APK via `infra/android/network_security_config.xml`.
- **iPhone / iPad (iOS Safari)**: Open Safari -> download profile -> `Settings -> General -> VPN & Device Management -> Install` -> `Settings -> General -> About -> Certificate Trust Settings -> Enable full trust`.

## Android APK Distribution & 2027 Developer Verification Note
- Distributed over campus HTTPS (`/help` download portal) with SHA-256 checksums — no Firebase or Google Play services required.
- Ahead of Android's outside-Play Developer Verification rollout (2027), register Prathyusha Engineering College's D-U-N-S / institutional Android Developer identity and bind the APK signing certificate key fingerprint before campus-wide distribution.

## Offline Install & Rollback Bundle
1. Export container images (`docker save postgres:16-alpine redis:7-alpine cgr.dev/chainguard/minio:latest > campusone-images.tar`), wheel cache (`pip download -r services/ai-engine/requirements.txt`), and built workspace artifact.
2. Generate `SHA256SUMS.txt` (`Get-FileHash`) and verify before any upgrade.
3. Take pre-upgrade snapshot; rollback by restoring previous tagged Docker images and `pg_restore --clean`.

## Encrypted Backup & Verified Restore Drill (Building 2 NAS)
```powershell
# Automated daily encrypted dump
pg_dump "$env:DATABASE_ADMIN_URL" -Fc -f campusone_backup.dump
# Verify restore on staging container
pg_restore -d "$env:DATABASE_ADMIN_URL" --clean --if-exists campusone_backup.dump
```
