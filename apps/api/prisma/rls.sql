DO $$
DECLARE
  t text;
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'campusone_app') THEN
    CREATE ROLE campusone_app LOGIN PASSWORD 'campusone_app_pass';
  END IF;

  GRANT USAGE ON SCHEMA public TO campusone_app;
  GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO campusone_app;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO campusone_app;

  -- Append-only enforcement on audit_logs for application runtime user
  REVOKE UPDATE, DELETE ON TABLE audit_logs FROM campusone_app;

  FOREACH t IN ARRAY ARRAY[
    'platform_tenants','users','roles','permissions','role_permissions','user_roles',
    'user_scope_assignments','role_assignment_history','mfa_recovery_codes','password_reset_requests',
    'dpdp_consents','module_flags','sessions','login_history','audit_logs','campuses',
    'departments','programmes','courses','regulations','academic_years','semesters','batches',
    'sections','subjects','faculty_allocations','faculty_profiles','students','student_profiles',
    'parents','parent_profiles','student_parents','student_documents','admission_enquiries',
    'institutional_policies','policy_versions','policy_approvals','approval_workflows','approval_steps',
    'timetable_entries','timetable_substitutions','academic_holidays','attendance_devices',
    'attendance_sessions','attendance_records','attendance_corrections','leave_requests',
    'attendance_exemptions','assessments','assessment_components','marks','marks_templates',
    'marks_uploads','marks_extractions','marks_approvals','semester_results','result_subjects',
    'fee_categories','fee_structures','fee_invoices','fee_transactions','complaints',
    'complaint_assignments','complaint_updates','mess_menus','mess_feedback','mess_inspections',
    'hostel_allocations','transport_routes','library_books','library_issues','placement_drives',
    'placement_registrations','certificate_requests','notifications','notification_preferences',
    'integration_configs','stored_files','change_requests',
    'custom_roles','custom_role_grants','policy_condition_rules','policy_change_requests','custom_role_bindings',
    'marketing_campaigns','campaign_spend_entries','campaign_import_batches','enquiry_assignments','enquiry_activities',
    'grc_controls','grc_control_tests','grc_risks','grc_obligations','grc_findings','grc_exceptions',
    'access_review_campaigns','access_review_items','security_incidents','patch_records','audit_outbox',
    'onboarding_progress','user_invitations','password_reset_tokens','external_auth_links',
    'user_contact_profiles','communication_templates','communication_delivery_logs','communication_budgets',
    'media_assets','pdf_document_records','accessibility_preferences'
  ]
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON %I USING (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid) WITH CHECK (institution_id = NULLIF(current_setting(''app.current_institution_id'', true), '''')::uuid)',
      t, t
    );
  END LOOP;
END $$;
