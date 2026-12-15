# CampusOne Testing & Verification Strategy

## 1. Automated Backend Integration, RBAC & RLS Suite (`apps/api/test/campusone.spec.ts`)
Executed against live PostgreSQL 16 under non-owner RLS role (`campusone_app`):
- **Deny-by-default Guard**: Requests without `@Roles` or `@RequirePermission` return `403`. `INTERNAL_AUDITOR` mutations strictly blocked.
- **PostgreSQL `FORCE ROW LEVEL SECURITY`**: Verified `PEC01` cannot read/write `TECH02` records across users, policies, marks, students, and operations.
- **28-Role RBAC & Delegation**: Verifies 28 roles seeded, separation-of-duties restrictions (`INTERNAL_AUDITOR` write rejection), temporary role delegation + revocation/expiry, dual-role session switching (`HOD <-> FACULTY`), and Argon2id + TOTP MFA + recovery code single-use.
- **Prathyusha Autonomous R2024 Verified Rules**:
  - `POL-ATT-2024`: `ON_DUTY` corrections strictly rejected; attendance exemption thresholds and `SA` detention calculation.
  - `POL-EXM-2024`: `>=45% ESE AND >=50% Total` pass check; 4th-attempt CAM expiry (`camScore = 0`); `<=30` fixed grading vs `>30` Box-Cox relative grading; `EXAM_CELL_STAFF` blocked from publishing results.
  - Draft policies (`AWAITING_CONFIRMATION` with `pendingConfirmation: true`) blocked from activation.
- **AI Safety & Biometrics**: Uploaded AI sheets create `MarksExtraction` only (`mark_entries` unchanged until human review/approval). Raw biometric templates rejected. Parent views strictly restricted to verified linked children.

## 2. Offline AI Marksheet Benchmark (`services/ai-engine/evaluate.py`)
Compares `HOG_KNN` and `TEMPLATE` OpenCV models separately on skewed synthetic **printed** (`2.5 deg`) and **handwritten-script** (`-3.0 deg`) sheets, reporting character accuracy, field accuracy, student-match accuracy, and manual-correction share.

## 3. Monorepo Type-Check, Lint & Build
- `pnpm type-check` (`tsc --noEmit` across `@campusone/shared-types`, `@campusone/api`, `@campusone/web`, `@campusone/mobile`)
- `pnpm lint`
- `pnpm build` (`tsc`, `nest build`, `next build`)

## 4. End-to-End Live Browser QA
Verified on `http://localhost:3008` with live NestJS (`:3001`), Python AI Engine (`:8000`), and PostgreSQL (`:5432`) at desktop (`1440px`) and mobile (`360px`) viewports in light & dark themes.
