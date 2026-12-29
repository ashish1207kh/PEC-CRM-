-- CampusOne Enterprise PostgreSQL Row-Level Security & Least-Privilege Grants
-- Pre-create runtime role with a unique random secret outside source control:
--   CREATE ROLE campusone_app LOGIN PASSWORD '<UNIQUE_RANDOM_SECRET>' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
DO $$
DECLARE
  r record;
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'campusone_app') THEN
    RAISE EXCEPTION 'Role campusone_app must be pre-created with NOSUPERUSER NOBYPASSRLS and a unique secret before running rls.sql';
  END IF;

  -- Verify runtime role cannot own tables or bypass RLS
  EXECUTE 'ALTER ROLE campusone_app NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS';

  GRANT USAGE ON SCHEMA public TO campusone_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO campusone_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO campusone_app;

  -- Append-only enforcement on audit_logs for application runtime user
  IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
    REVOKE UPDATE, DELETE ON TABLE audit_logs FROM campusone_app;
  END IF;

  -- Dynamically enforce RLS + FORCE RLS on EVERY table containing institution_id
  FOR r IN
    SELECT c.relname AS tbl
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    JOIN pg_attribute a ON a.attrelid = c.oid
    WHERE n.nspname = 'public'
      AND c.relkind IN ('r', 'p')
      AND a.attname = 'institution_id'
      AND NOT a.attisdropped
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', r.tbl);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', r.tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I', r.tbl, r.tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON %I USING (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid) WITH CHECK (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid)',
      r.tbl, r.tbl
    );
  END LOOP;
END $$;
