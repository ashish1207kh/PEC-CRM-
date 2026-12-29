# CI/CD Pipelines (`.github/workflows/ci.yml`)

## Automated Verification Gates (`verify` job)
1. **Version & Secret Hygiene:** Confirms `VERSION` matches `APP_VERSION` in `packages/shared-types/src/index.ts`, ensures no private keys or `campusone_app_pass` literals exist, and validates `cloud-check.cjs` syntax & fail-closed checks.
2. **Prisma Validation:** Runs `prisma generate` and `prisma validate`.
3. **Lint & Type Check:** Runs `pnpm lint`, `pnpm type-check`, and `pnpm --filter @campusone/mobile type-check`.
4. **Python AI Engine Check:** Runs `python3 -m py_compile services/ai-engine/main.py services/ai-engine/evaluate.py`.
5. **Production Build & Tests:** Runs `pnpm build` across workspaces and Vitest unit/contract tests.

## Post-Push Staging Smoke (`staging-smoke-gate` job)
- Triggers automatically on pushes to `feature/cloud-staging` when repository variable `vars.STAGING_WEB_URL` is configured, executing `node smoke.mjs "$STAGING_WEB_URL" "$STAGING_API_URL"`.
