# Resume & Verification Instructions (`v2.1.0`)

1. Start Docker Desktop and launch local services: `docker compose up -d`.
2. Apply migrations cleanly (owner connection):
   ```powershell
   pnpm --filter @campusone/api exec prisma migrate deploy
   Get-Content apps/api/prisma/rls.sql -Raw | docker exec -i campusone-postgres-1 psql -U postgres -d campusone -v ON_ERROR_STOP=1
   ```
3. Run the full API integration test suite including 3-college E2E (`saas-e2e-integration.spec.ts`):
   ```powershell
   $env:REDIS_URL='redis://127.0.0.1:6379'
   pnpm --filter @campusone/api test
   ```
4. Start AI Engine (`8000`), API (`3001` with `CAMPUSONE_OWNER_ID=<PLATFORM_OWNER_UUID>`), and Web (`3008`) to interactively verify `/`, `/pricing`, `/book-demo`, `/platform/dashboard`, `/platform/colleges/new`, `/platform/profitability`, and `/college-admin/subscription`.
