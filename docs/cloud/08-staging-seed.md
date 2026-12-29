# Idempotent Staging Seed (`seed-staging.ts`)

## Synthetic Staging Tenants
- `PEC-STAGING` — CampusOne Demo Engineering College (`@staging.campusone.edu`)
- `TECH02-STAGING` — Tech Institute Staging (`@tech02-staging.edu`, cross-tenant isolation verification)

## Seeded Coverage (`PEC-STAGING`)
- **Roles:** All 30 institutional role definitions, permission grants, and active user logins.
- **Academics:** 6 departments, 10 programmes (UG + PG), 6 courses, 4 academic years (`2023-24`..`2026-27`), semesters 1–8, 20 sections, 24 subjects, 40 faculty profiles.
- **Population & CRM:** 500 synthetic students, 100 parents linked to students, 20 marketing campaigns, 1,000 admission enquiries across all pipeline stages (`NEW`..`ADMITTED`/`LOST`).
- **Operations:** 100 fee invoices, 500 attendance records, 200 assessments & marks entries, 100 library books, 20 hostel allocations, transport routes, mess menu, placement drive, complaints, notifications, change requests, marksheet templates.

## Credential Security Rule
- `seed-staging.ts` refuses to run unless `STAGING_SEED_PASSWORD` (>= 8 characters) is supplied in the runtime environment; zero staging passwords are committed to Git.
- Verified idempotent across consecutive runs against an empty PostgreSQL 16 database.
