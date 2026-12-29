-- Rename optional target reference column on company-only tables so PostgreSQL tenant RLS
-- (which targets every table with a tenant ownership column `institution_id`) does not block
-- platform-level accounting/audit queries across colleges.
ALTER TABLE "platform_expenses" RENAME COLUMN "institution_id" TO "target_institution_id";
ALTER TABLE "platform_audit_logs" RENAME COLUMN "institution_id" TO "target_institution_id";

DROP POLICY IF EXISTS "tenant_isolation_platform_expenses" ON "platform_expenses";
ALTER TABLE "platform_expenses" NO FORCE ROW LEVEL SECURITY;
ALTER TABLE "platform_expenses" DISABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "tenant_isolation_platform_audit_logs" ON "platform_audit_logs";
ALTER TABLE "platform_audit_logs" NO FORCE ROW LEVEL SECURITY;
ALTER TABLE "platform_audit_logs" DISABLE ROW LEVEL SECURITY;
