# Vercel Frontend Deployment Configuration

## Key Files
- `vercel.json` & `apps/web/vercel.json` — monorepo Next.js build settings (`pnpm --filter @campusone/web build`).
- `apps/web/next.config.ts` — configures `{ beforeFiles: [...] }` rewriting `/api/v1/:path*` to `API_BACKEND_URL/api/v1/:path*`.
- `apps/web/src/app/api/v1/[...path]/route.ts` — route handler proxy fallback enforcing fail-closed behavior (`503 BACKEND_NOT_CONFIGURED` / `BACKEND_UNAVAILABLE`) whenever `VERCEL=1`, `API_BACKEND_URL` is set, or `NEXT_PUBLIC_APP_ENV` is `staging`/`production`.
- `cloud-check.cjs` — prebuild script validating that `API_BACKEND_URL` uses HTTPS (when remote) and points to the real Railway API before deploying on Vercel.

## Required Vercel Environment Variables
- `NEXT_PUBLIC_APP_ENV=staging`
- `API_BACKEND_URL=https://<railway-api-host>`
- `NEXT_PUBLIC_API_URL=/api/v1`

## Security Headers
- `/api/v1/:path*` carries `Cache-Control: private, no-store, max-age=0` to prevent Vercel edge caching of authenticated responses or session cookies.
- CSP permits `img-src 'self' data: blob: https://res.cloudinary.com` while blocking arbitrary third-party script execution.
