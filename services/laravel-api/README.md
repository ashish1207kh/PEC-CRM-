# CampusOne Laravel 11 + MySQL 8 Compatibility Module

Controlled migration module mirroring NestJS `/api/v1/*` contracts, Argon2id credentials (`ext-sodium`), append-only audit logs, and strict `institution_id` tenant scoping.

## Running with Docker (`docker-compose.laravel.yml`)
1. Copy root `.env.example` or set `LARAVEL_DB_PASSWORD` / `LARAVEL_DB_ROOT_PASSWORD`.
2. `docker compose -f docker-compose.laravel.yml up -d`
3. Access phpMyAdmin strictly on local loopback (`http://127.0.0.1:8088`), never expose publicly.

> **Verification Note:** PHP 8.3 & Composer are not pre-installed natively on the Windows development host; automated runtime execution in local tests uses the active NestJS 10 + PostgreSQL 16 (`FORCE RLS`) backend while Laravel tests run inside PHP 8.3 container/CI.
