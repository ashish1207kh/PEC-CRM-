DO $$
DECLARE
  r record;
BEGIN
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

  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'campusone_app') THEN
    EXECUTE 'GRANT USAGE ON SCHEMA public TO campusone_app';
    EXECUTE 'GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO campusone_app';
    IF EXISTS (SELECT FROM pg_tables WHERE schemaname = 'public' AND tablename = 'audit_logs') THEN
      EXECUTE 'REVOKE UPDATE, DELETE ON TABLE audit_logs FROM campusone_app';
    END IF;
  END IF;
END $$;