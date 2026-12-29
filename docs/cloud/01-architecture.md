# Cloud Staging Architecture — CampusOne v2.0.0-rc.1

## Topology
```
[Browser / Mobile Client]
        │  HTTPS
        ▼
[Vercel Edge / Next.js 15 App Router (apps/web)]
        │  beforeFiles rewrite: /api/v1/:path* -> API_BACKEND_URL
        │  Cache-Control: private, no-store, max-age=0
        ▼
[Railway: NestJS 10 REST API (apps/api)]  ◄─── [Railway Redis (RESP/TLS)]
        │                    │
        │                    │ HTTPS + x-ai-internal-token
        │                    ▼
        │          [Railway: FastAPI + OpenCV + PaddleOCR (services/ai-engine)]
        ▼
[Railway: PostgreSQL 16 (campusone_app non-owner, FORCE RLS)]
```

## Design Principles
1. **No Split-Brain Mock Fallback:** When `VERCEL=1` or `NEXT_PUBLIC_APP_ENV` is `staging`/`production`, `apps/web/src/app/api/v1/[...path]/route.ts` fails closed with HTTP `503` if `API_BACKEND_URL` is missing or unreachable.
2. **Strict Tenant Isolation:** Every tenant-owned table enforces PostgreSQL `FORCE ROW LEVEL SECURITY` scoped by transaction-local `app.current_institution_id`, and Redis keys are namespaced by `campusone:<institutionId>:<role>:<userId>:<key>`.
3. **Human-in-the-Loop AI:** `services/ai-engine` outputs require explicit human faculty/HOD/COE approval before affecting official `PUBLISHED` marks.
