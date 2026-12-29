# Resume & Deployment Instructions (`v2.0.0`)

1. Start local infrastructure: `docker compose up -d` (PostgreSQL 16, Redis 7, MinIO).
2. Ensure database migrations & RLS policies are current:
   - Apply additive Phase 2 SQL (`apps/api/prisma/phase2-migrations.sql`) & `apps/api/prisma/rls.sql` via `postgres` superuser if initializing a fresh DB.
3. Run AI Engine: `cd services/ai-engine && py -3.11 -m uvicorn main:app --host 127.0.0.1 --port 8000`
4. Run NestJS API: `cd apps/api && node dist/src/main.js` (serves port `3001`)
5. Run Next.js Web App: `cd apps/web && npx next start -p 3008`
6. Supply optional external secrets strictly inside local `.env` before activating live Google OAuth, Cloudinary public CDN sync, SES/SMTP, DLT SMS, or WhatsApp Business adapters (`docs/PENDING-INTEGRATIONS.md`).
