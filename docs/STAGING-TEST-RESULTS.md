# CampusOne Cloud Staging Test & Verification Results (`v2.0.0-rc.1`)

**Date:** 2026-12-29  
**Git Branch:** `feature/cloud-staging`  
**Release Tag Target:** `v2.0.0-rc.1`  
**Verified Locally Against:** Live Next.js 15.5.29 (`http://127.0.0.1:3008`), NestJS 10 (`http://127.0.0.1:3001`), PostgreSQL 16 (`FORCE RLS` / `campusone_app`), Redis 7 (`127.0.0.1:6379`), FastAPI AI Engine (`http://127.0.0.1:8000`)

---

## 1. Automated Build, Lint, Type-Check & Test Gates

| Check | Command | Observed Result |
|---|---|---|
| **Cloud Config Guard** | `node -c cloud-check.cjs` & `VERCEL=1 API_BACKEND_URL=https://staging-api.campusone.example node cloud-check.cjs` | Passed (`proxying /api/v1/* to https://staging-api.campusone.example`) |
| **Monorepo Lint** | `pnpm lint` | **4 / 4 packages passed** (`10.561s`) |
| **Monorepo Type-Check** | `pnpm type-check` | **4 / 4 packages passed** (`@campusone/shared-types`, `api`, `web`, `mobile`, `4.379s`) |
| **Production Build** | `pnpm build` | **3 / 3 buildable packages passed** (`42` Next.js App Router pages + dynamic `/api/v1/[...path]`, `31.009s`) |
| **API Test Suite (Vitest)** | `REDIS_URL=redis://127.0.0.1:6379 pnpm --filter @campusone/api test` | **9 / 9 test files passed, 149 / 149 tests passed** (`7.87s`) including `test/staging-redis-rls.spec.ts` |
| **Mobile Expo Bundle** | `EXPO_PUBLIC_APP_ENV=staging EXPO_PUBLIC_API_URL=https://staging-api.campusone.example/api/v1 npx expo export --platform android` | **559 modules bundled** (`1.7 MB`, verified cleanly & cleaned up) |
| **Python AI Engine** | `py -3.11 -m py_compile main.py evaluate.py` & `py -3.11 evaluate.py` | Syntax check passed; printed `TEMPLATE` accuracy `char=1.0`, `field=1.0`, `student_match=1.0` |

---

## 2. Clean Empty-DB Migration, RLS & Idempotent Staging Seed (`campusone_staging_verify`)

- Executed `prisma migrate deploy` on an empty PostgreSQL 16 database (`campusone_staging_verify`, leaving local `campusone` untouched):
  - Applied `20261229000000_init_baseline` + `20261229000001_enable_force_rls` cleanly.
  - Applied `apps/api/prisma/rls.sql` cleanly (`DO`).
- Executed `STAGING_SEED_PASSWORD=... npx tsx prisma/seed-staging.ts` **twice back-to-back** as non-owner role `campusone_app`:
  - Both runs succeeded identically without duplicates: **PEC-STAGING** (30 roles, 6 departments, 10 programmes, 4 academic years, 20 sections, 24 subjects, 40 faculty profiles, 500 students, 100 parents, 20 campaigns, 1,000 admission enquiries, 100 invoices, 500 attendance records, 200 assessments, 100 books) + **TECH02-STAGING** isolation tenant.
  - Verified PostgreSQL guard query as `campusone_app`: `rls_ok = t` (`NOT rolsuper`, `NOT rolbypassrls`, zero unguarded `institution_id` tables).
  - Disposable verification DB dropped cleanly after validation.

---

## 3. Live Proxy, Security, CSRF, RBAC & Browser Checks

| Probe / Journey | Observed Result |
|---|---|
| `GET http://127.0.0.1:3008/api/v1/health` (Next.js proxy -> NestJS API) | HTTP `200`: `{"status":"ok","service":"campusone-api","version":"2.0.0-rc.1","checks":{"database":"ok","redis":"ok","aiEngine":"ok"}}` |
| `node smoke.mjs http://127.0.0.1:3008 http://127.0.0.1:3001` | Passed (`Cloud staging health & login surface checks passed`) |
| `POST http://127.0.0.1:8000/process-sheet` without `x-ai-internal-token` | HTTP `401` (`Unauthorized internal AI request`) |
| `node ./apps/api/cloud-start.cjs` with weak secrets | Exit code `1` (`Staging startup blocked (fail-closed): Missing or unsafe secret: JWT_ACCESS_SECRET`) |
| Authenticated Multi-Role Proxy (`127.0.0.1:3008`) | Student CRM list: `403`; Admin `/system/health-summary`: `200`; Internal Auditor CRM create: `403`; Digital Marketing funnel: `200`, Marketing CRM PII list: `403`; `POST /auth/logout` without `x-csrf-token`: `403`, with valid CSRF: `201` |
| Live Browser QA (`1440x900`, `768x1024`, `360x800`) | `/welcome`, `/login` (showing `v2.0.0-rc.1` footer), `/college-admin`, `/design-system`, `/admin/settings` (`v2.0.0-rc.1`), `/notifications`, and `/admissions-crm` all returned HTTP `200` with **0 console errors** and **0 500/404 network errors** *(minor responsive note logged: `/welcome` header text overlaps language switcher at 360px mobile width)* |

---

## 4. Honest Status of External Hosted Deployments

- **GitHub Private Remote:** Push-ready and pushed cleanly on `feature/cloud-staging` + `v2.0.0-rc.1`.
- **Vercel / Railway Hosted Instances:** **Not deployed from this local machine** because `vercel`, `railway`, and `gh` CLIs / account API tokens are not installed or authenticated on this workstation. All deployment manifests (`vercel.json`, `apps/web/vercel.json`, `Dockerfile.railway`, `railway.toml`, `deploy/railway/*`, `apps/api/cloud-start.cjs`, `smoke.mjs`) and environment templates are ready for immediate connection in Vercel & Railway dashboards.
