# CampusOne Transaction Test Ledger

| Suite / Command | Scope | Result | Evidence |
|---|---|---|---|
| `apps/api` Vitest `--no-file-parallelism` | All 7 suites (`campusone`, `master-suite`, `transactions-e2e`, `campchamp`, `campchamp-snapshot`, `campchamp-modules`, `vault-codec`) | **7/7 files, 146/146 tests PASSED** | Real PostgreSQL 16 (`campusone_app` non-owner + `FORCE ROW LEVEL SECURITY`) |
| Live HTTP E2E (`http://localhost:3008` -> `:3001`) | `/login`, `/announcements`, `/events`, `/setup/public-content`, Student A07, CampChamp, Marketing integrations, IT Admin `403` ticket denial, Storage analytics, GRC recovery evidence, Finance reconciliation | **PASSED** (`exit 0`) | Live Next.js SSR + NestJS API + PostgreSQL |
| `@campusone/shared-types build` | Shared types & 80-module policy catalog | **PASSED** (`exit 0`) | `tsc` |
| `@campusone/api type-check & build` | Full NestJS REST API | **PASSED** (`exit 0`) | `tsc --noEmit` + `nest build` |
| `@campusone/web type-check, lint & build` | Full Next.js 15 App Router UI (`40/40` routes) | **PASSED** (`exit 0`) | `tsc --noEmit` + `next build` |
| `@campusone/mobile type-check & expo export --platform all` | Native Expo RN app + Android & iOS bundles | **PASSED** (`exit 0`) | `tsc --noEmit` + iOS `559` modules (`1.69 MB`) + Android `558` modules (`1.7 MB`) |
| `apps/web/scripts/check-campchamp.cjs` & `check-routing.cjs` | CampChamp classifier & 80-module parity across Web + Mobile | **PASSED** (`exit 0`) | `18/18` checks; `80 + 80` modules |
| `services/ai-engine/evaluate.py` | OpenCV + HOG-KNN printed/handwritten boxed sheet evaluation | **PASSED** (`exit 0`) | Printed template 1.0 char/field accuracy; manual review enforced |
| Chrome DevTools MCP Browser Attach | Interactive CDP browser click-through after latest build | **Blocked (Environment)** | Chrome `DevToolsActivePort` not running after host restart; live SSR/HTTP E2E passed above |
