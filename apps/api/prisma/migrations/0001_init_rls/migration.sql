-- Non-owner application role so RLS is enforced
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'campusone_app') THEN
    CREATE ROLE campusone_app LOGIN PASSWORD 'campusone_app_pass';
  END IF;
END $$;

GRANT USAGE ON SCHEMA public TO campusone_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO campusone_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO campusone_app;

-- Enable RLS on all tenant-owned tables
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Tenant isolation policies using transaction-local setting
CREATE POLICY tenant_isolation_users ON users
  USING (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid)
  WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid);

CREATE POLICY tenant_isolation_sessions ON sessions
  USING (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid)
  WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid);

CREATE POLICY tenant_isolation_audit_logs ON audit_logs
  USING (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid)
  WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id', true), '')::uuid);
