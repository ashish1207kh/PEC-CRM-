DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['attendance_sessions','attendance_records','leave_requests']
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON %I USING (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid) WITH CHECK (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid)',
      t, t
    );
  END LOOP;
END $$;
