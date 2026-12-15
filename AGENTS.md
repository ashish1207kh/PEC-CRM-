# CampusOne: project rules

## Product
CampusOne is a multi-tenant college ERP. The first deployment is one college
(affiliated to Anna University, Chennai), but every design choice must support
more colleges without a rewrite.

## Source of truth
- docs/blueprint.md defines the architecture, modules, tables, APIs and acceptance
  criteria. If it conflicts with these rules, or is unclear, ask me.

## Stack
- Monorepo: pnpm workspaces + Turborepo
- apps/web: Next.js, TypeScript, Tailwind CSS
- apps/mobile: React Native with Expo, NativeWind
- apps/api: NestJS, TypeScript, REST under /api/v1, OpenAPI
- services/ai-engine: Python, FastAPI, OpenCV, PaddleOCR
- PostgreSQL + Prisma, Redis + BullMQ, S3-compatible storage (MinIO locally)
- Shared code in packages/ (shared-types, api-client, validation, design-system)
- Docker Compose for local development, GitHub Actions for CI
- OpenTelemetry + Grafana for monitoring
- Architecture: modular monolith plus a separate AI service. No other microservices.

## Non-negotiable rules
- Every tenant-owned table has institution_id. UUID primary keys, foreign keys, indexes.
- Enforce tenant isolation in backend guards AND PostgreSQL row-level security.
  The app's database role must not own the tables or bypass RLS. Set the tenant
  context inside each transaction so pooled connections cannot leak it.
- Take institution_id from the authenticated session, never from client input.
- RBAC on every endpoint. Deny by default.
- Argon2id for passwords, short-lived access tokens, rotating refresh tokens.
- Validate all input. Audit-log every change to attendance, marks, fees and roles.
- AI output never writes directly to official marks. A person must approve it.
- Never overwrite published marks; create a new version.
- Never store raw biometric data. Accept verified events from devices only.
- Secrets only in .env (commit .env.example). Synthetic data only.

## Working rules
- Plan first. Wait for my approval before writing code for a new phase.
- Build only the current phase. No placeholder or fake implementations.
- Check official docs for current, mutually compatible stable versions. Pin them.
- After each task run lint, type-check, tests and build. Fix failures before moving on.
- Never delete or skip a test, use `any`, or disable a lint rule to get a pass.
- Never claim something works unless you ran it. Show the command and its result.
- If a requirement is unclear or a college rule is unknown, ask me. Do not invent it.
- Do not run destructive database or file commands without asking.
- Keep docs/progress.md updated: done, pending, known issues.
