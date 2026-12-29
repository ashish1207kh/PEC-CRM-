# CampusOne Architecture & Laravel Migration Strategy

## 1. Existing System Audit Summary
- **Active Production Stack:** Next.js 15 + React 19 (`apps/web`), NestJS 10 modular monolith (`apps/api`, 15 domain modules under `/api/v1`), Expo React Native 0.76 (`apps/mobile`), Python 3.11 FastAPI + OpenCV + PaddleOCR (`services/ai-engine`), PostgreSQL 16 (`109` Prisma models, `8` enums, `FORCE ROW LEVEL SECURITY`), Redis 7, MinIO.
- **Database Isolation:** Every tenant-owned table stores `institution_id` (UUID) with composite foreign keys and PostgreSQL `FORCE ROW LEVEL SECURITY` scoped inside `PrismaService.withTenant(...)`.
- **Auth & RBAC Contract:** Argon2id password hashes (`argon2`), short-lived JWT access tokens + rotating refresh tokens in httpOnly cookies (`csrf_token` header enforcement), TOTP MFA (`otplib`), and 30-role × 80-module × 6-action RBAC/ABAC checks.

## 2. Controlled Laravel 11 + MySQL 8 Compatibility Strategy
We preserve the working NestJS API live while introducing `services/laravel-api/` cleanly for module-by-module verification and gradual cutover readiness:

| Layer | Active NestJS / PostgreSQL | Target Laravel / MySQL Equivalent | Compatibility Control |
|---|---|---|---|
| **Runtime** | Node 22 + NestJS 10 | PHP 8.3 + Laravel 11 (MIT) | Identical `/api/v1/*` JSON shapes & HTTP status codes |
| **Password Hash** | Argon2id (`argon2`) | PHP `PASSWORD_ARGON2ID` (`ext-sodium`) | PHC string `$argon2id$v=19$...` 100% mutually verifiable! |
| **Tenant Isolation** | PostgreSQL `FORCE RLS` (`withTenant`) | `EnforceTenantIsolation` middleware + `BelongsToInstitution` global scope + composite FKs | `institution_id` strictly from verified token, never client input |
| **Permissions** | `RolesGuard` + custom role tables | `spatie/laravel-permission` + `TenantResourcePolicy` + Laravel Gates | Zero privilege escalation; deny-by-default |
| **Queues / Cache** | Redis + BullMQ pattern | Redis + Laravel Horizon / Database Queues | Idempotent job payloads |
| **DB Engine & Admin** | PostgreSQL 16 | MySQL 8.4 LTS + phpMyAdmin (`127.0.0.1:8088` admin-only) | Foreign-key strict mode (`STRICT_TRANS_TABLES`) |

## 3. Non-Negotiable Safeguards
1. **phpMyAdmin Security:** `phpMyAdmin` is strictly a database admin UI, never the database engine. In `docker-compose.laravel.yml`, it binds strictly to loopback (`127.0.0.1:8088`), requires login (`PMA_ARBITRARY=0`), and is excluded from public reverse proxy routes.
2. **Database Cutover Gates (Zero Data Loss):** Validate row counts per `institution_id`, fee ledger sums in paise, mark versions (`v1/v2`), Argon2id verify checks, and role/scope assignments inside an isolated migration DB before shifting any module route via reverse proxy.
3. **Licensed Dependencies Inventory:** All Laravel runtime packages use permissive open-source licenses (`MIT` / `BSD-3-Clause` / `PHP License`), zero proprietary runtime fees.
