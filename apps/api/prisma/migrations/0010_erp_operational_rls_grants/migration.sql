BEGIN;

ALTER TABLE IF EXISTS website_items DROP CONSTRAINT IF EXISTS website_items_valid;
ALTER TABLE website_items ADD CONSTRAINT website_items_valid
  CHECK (length(btrim(source_key)) > 0 AND status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED') AND kind IN ('PAGE', 'DOWNLOAD', 'REGULATION'));

ALTER TABLE IF EXISTS campus_announcements DROP CONSTRAINT IF EXISTS campus_announcements_valid;
ALTER TABLE campus_announcements ADD CONSTRAINT campus_announcements_valid
  CHECK (length(btrim(source_key)) > 0 AND status IN ('DRAFT', 'PUBLISHED', 'CANCELLED', 'ARCHIVED') AND kind IN ('EVENT', 'ANNOUNCEMENT', 'CIRCULAR') AND (ends_at IS NULL OR ends_at > starts_at));

ALTER TABLE IF EXISTS recovery_evidence DROP CONSTRAINT IF EXISTS recovery_evidence_valid;
ALTER TABLE recovery_evidence ADD CONSTRAINT recovery_evidence_valid
  CHECK (length(btrim(source_key)) > 0 AND status IN ('PENDING', 'VERIFIED', 'FAILED') AND kind IN ('BACKUP', 'RESTORE', 'RESTORE_DRILL'));

DO $$ BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'campusone_app') THEN
    GRANT SELECT, INSERT, UPDATE ON
      website_items,
      campus_announcements,
      learning_items,
      learning_submissions,
      mentoring_records,
      admission_transfers,
      service_student_access,
      recovery_evidence
    TO campusone_app;
  END IF;
END $$;

COMMIT;
