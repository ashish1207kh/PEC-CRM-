# Tenant-Scoped Redis Cache (`RedisService`)

## Implementation (`apps/api/src/common/redis/redis.service.ts`)
- Dependency-free Node `net` / `tls` RESP client supporting `redis://` and `rediss://` (`AUTH username password` or `AUTH password`, `PING`, `GET`, `SET EX`, `DEL`).
- All application cache keys use `scopedKey(institutionId, role, userId, key)`:
  `campusone:<institutionId>:<role>:<userId>:<key>`
- Prevents cross-institution and cross-role cache poisoning even when Redis hosts multiple tenants on one instance.

## Integration & Resilience
- Wired globally via `RedisGlobalModule` in `apps/api/src/app.module.ts`.
- `/api/v1/health` and `/api/v1/auth/platform/telemetry` call `RedisService.ping()` live rather than hardcoding static `'ONLINE'` status.
- Cache read/write errors fall back cleanly to PostgreSQL source-of-truth without crashing user workflows.
