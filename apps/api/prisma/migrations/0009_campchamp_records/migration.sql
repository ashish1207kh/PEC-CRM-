BEGIN;
-- CreateTable
CREATE TABLE "website_items" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "owner_id" UUID NOT NULL,

    CONSTRAINT "website_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campus_announcements" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "owner_id" UUID NOT NULL,
    "department_id" UUID,

    CONSTRAINT "campus_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_items" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "due_at" TIMESTAMP(3),
    "author_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,

    CONSTRAINT "learning_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "learning_submissions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "submitted_at" TIMESTAMP(3),
    "student_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,

    CONSTRAINT "learning_submissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mentoring_records" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "meeting_at" TIMESTAMP(3) NOT NULL,
    "follow_up_at" TIMESTAMP(3),
    "advisor_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,

    CONSTRAINT "mentoring_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission_transfers" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "direction" TEXT NOT NULL,
    "row_count" INTEGER NOT NULL,
    "operator_id" UUID NOT NULL,

    CONSTRAINT "admission_transfers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "service_student_access" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "service_role" "Role" NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "operator_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,

    CONSTRAINT "service_student_access_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recovery_evidence" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "source_key" VARCHAR(128) NOT NULL,
    "status" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "kind" TEXT NOT NULL,
    "performed_at" TIMESTAMP(3) NOT NULL,
    "operator_id" UUID NOT NULL,

    CONSTRAINT "recovery_evidence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "website_items_institution_id_owner_id_status_idx" ON "website_items"("institution_id", "owner_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "website_items_institution_id_source_key_key" ON "website_items"("institution_id", "source_key");

-- CreateIndex
CREATE INDEX "campus_announcements_institution_id_department_id_status_idx" ON "campus_announcements"("institution_id", "department_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "campus_announcements_institution_id_source_key_key" ON "campus_announcements"("institution_id", "source_key");

-- CreateIndex
CREATE INDEX "learning_items_institution_id_section_id_subject_id_status_idx" ON "learning_items"("institution_id", "section_id", "subject_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "learning_items_institution_id_source_key_key" ON "learning_items"("institution_id", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "learning_items_institution_id_id_key" ON "learning_items"("institution_id", "id");

-- CreateIndex
CREATE INDEX "learning_submissions_institution_id_student_id_item_id_stat_idx" ON "learning_submissions"("institution_id", "student_id", "item_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "learning_submissions_institution_id_source_key_key" ON "learning_submissions"("institution_id", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "learning_submissions_institution_id_student_id_item_id_key" ON "learning_submissions"("institution_id", "student_id", "item_id");

-- CreateIndex
CREATE INDEX "mentoring_records_institution_id_advisor_id_section_id_stat_idx" ON "mentoring_records"("institution_id", "advisor_id", "section_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "mentoring_records_institution_id_source_key_key" ON "mentoring_records"("institution_id", "source_key");

-- CreateIndex
CREATE INDEX "admission_transfers_institution_id_operator_id_status_idx" ON "admission_transfers"("institution_id", "operator_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "admission_transfers_institution_id_source_key_key" ON "admission_transfers"("institution_id", "source_key");

-- CreateIndex
CREATE INDEX "service_student_access_institution_id_operator_id_service_r_idx" ON "service_student_access"("institution_id", "operator_id", "service_role", "status");

-- CreateIndex
CREATE UNIQUE INDEX "service_student_access_institution_id_source_key_key" ON "service_student_access"("institution_id", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "service_student_access_institution_id_operator_id_service_r_key" ON "service_student_access"("institution_id", "operator_id", "service_role", "student_id");

-- CreateIndex
CREATE INDEX "recovery_evidence_institution_id_operator_id_status_idx" ON "recovery_evidence"("institution_id", "operator_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "recovery_evidence_institution_id_source_key_key" ON "recovery_evidence"("institution_id", "source_key");

-- CreateIndex
CREATE UNIQUE INDEX "users_institution_id_id_key" ON "users"("institution_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_institution_id_id_key" ON "departments"("institution_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_institution_id_id_key" ON "sections"("institution_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_institution_id_id_key" ON "subjects"("institution_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "students_institution_id_id_key" ON "students"("institution_id", "id");

-- AddForeignKey
ALTER TABLE "website_items" ADD CONSTRAINT "website_items_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "website_items" ADD CONSTRAINT "website_items_institution_id_owner_id_fkey" FOREIGN KEY ("institution_id", "owner_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "campus_announcements" ADD CONSTRAINT "campus_announcements_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "campus_announcements" ADD CONSTRAINT "campus_announcements_institution_id_owner_id_fkey" FOREIGN KEY ("institution_id", "owner_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "campus_announcements" ADD CONSTRAINT "campus_announcements_institution_id_department_id_fkey" FOREIGN KEY ("institution_id", "department_id") REFERENCES "departments"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_items" ADD CONSTRAINT "learning_items_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_items" ADD CONSTRAINT "learning_items_institution_id_author_id_fkey" FOREIGN KEY ("institution_id", "author_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_items" ADD CONSTRAINT "learning_items_institution_id_section_id_fkey" FOREIGN KEY ("institution_id", "section_id") REFERENCES "sections"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_items" ADD CONSTRAINT "learning_items_institution_id_subject_id_fkey" FOREIGN KEY ("institution_id", "subject_id") REFERENCES "subjects"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_submissions" ADD CONSTRAINT "learning_submissions_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_submissions" ADD CONSTRAINT "learning_submissions_institution_id_student_id_fkey" FOREIGN KEY ("institution_id", "student_id") REFERENCES "students"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "learning_submissions" ADD CONSTRAINT "learning_submissions_institution_id_item_id_fkey" FOREIGN KEY ("institution_id", "item_id") REFERENCES "learning_items"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mentoring_records" ADD CONSTRAINT "mentoring_records_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mentoring_records" ADD CONSTRAINT "mentoring_records_institution_id_advisor_id_fkey" FOREIGN KEY ("institution_id", "advisor_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mentoring_records" ADD CONSTRAINT "mentoring_records_institution_id_student_id_fkey" FOREIGN KEY ("institution_id", "student_id") REFERENCES "students"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "mentoring_records" ADD CONSTRAINT "mentoring_records_institution_id_section_id_fkey" FOREIGN KEY ("institution_id", "section_id") REFERENCES "sections"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "admission_transfers" ADD CONSTRAINT "admission_transfers_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "admission_transfers" ADD CONSTRAINT "admission_transfers_institution_id_operator_id_fkey" FOREIGN KEY ("institution_id", "operator_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_student_access" ADD CONSTRAINT "service_student_access_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_student_access" ADD CONSTRAINT "service_student_access_institution_id_operator_id_fkey" FOREIGN KEY ("institution_id", "operator_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "service_student_access" ADD CONSTRAINT "service_student_access_institution_id_student_id_fkey" FOREIGN KEY ("institution_id", "student_id") REFERENCES "students"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recovery_evidence" ADD CONSTRAINT "recovery_evidence_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "recovery_evidence" ADD CONSTRAINT "recovery_evidence_institution_id_operator_id_fkey" FOREIGN KEY ("institution_id", "operator_id") REFERENCES "users"("institution_id", "id") ON DELETE RESTRICT ON UPDATE RESTRICT;


ALTER TABLE website_items ADD CONSTRAINT website_items_valid CHECK (length(btrim(source_key))>0 AND status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED') AND (kind IN ('PAGE','DOWNLOAD')));
ALTER TABLE website_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE website_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON website_items
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON website_items FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON website_items FROM campusone_app;
   GRANT SELECT ON website_items TO campusone_app;
 END IF;
END $$;

ALTER TABLE campus_announcements ADD CONSTRAINT campus_announcements_valid CHECK (length(btrim(source_key))>0 AND status IN ('DRAFT', 'PUBLISHED', 'CANCELLED') AND (kind IN ('EVENT','ANNOUNCEMENT') AND (ends_at IS NULL OR ends_at > starts_at)));
ALTER TABLE campus_announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE campus_announcements FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON campus_announcements
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON campus_announcements FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON campus_announcements FROM campusone_app;
   GRANT SELECT ON campus_announcements TO campusone_app;
 END IF;
END $$;

ALTER TABLE learning_items ADD CONSTRAINT learning_items_valid CHECK (length(btrim(source_key))>0 AND status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED') AND (kind IN ('RESOURCE','ASSIGNMENT')));
ALTER TABLE learning_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_items FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON learning_items
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON learning_items FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON learning_items FROM campusone_app;
   GRANT SELECT ON learning_items TO campusone_app;
 END IF;
END $$;

ALTER TABLE learning_submissions ADD CONSTRAINT learning_submissions_valid CHECK (length(btrim(source_key))>0 AND status IN ('DRAFT', 'SUBMITTED', 'RETURNED', 'REVIEWED') AND (status='DRAFT' OR submitted_at IS NOT NULL));
ALTER TABLE learning_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE learning_submissions FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON learning_submissions
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON learning_submissions FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON learning_submissions FROM campusone_app;
   GRANT SELECT ON learning_submissions TO campusone_app;
 END IF;
END $$;

ALTER TABLE mentoring_records ADD CONSTRAINT mentoring_records_valid CHECK (length(btrim(source_key))>0 AND status IN ('SCHEDULED', 'COMPLETED', 'CANCELLED') AND (follow_up_at IS NULL OR follow_up_at >= meeting_at));
ALTER TABLE mentoring_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE mentoring_records FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON mentoring_records
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON mentoring_records FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON mentoring_records FROM campusone_app;
   GRANT SELECT ON mentoring_records TO campusone_app;
 END IF;
END $$;

ALTER TABLE admission_transfers ADD CONSTRAINT admission_transfers_valid CHECK (length(btrim(source_key))>0 AND status IN ('QUEUED', 'RUNNING', 'COMPLETED', 'FAILED') AND (direction IN ('IMPORT','EXPORT') AND row_count >= 0));
ALTER TABLE admission_transfers ENABLE ROW LEVEL SECURITY;
ALTER TABLE admission_transfers FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON admission_transfers
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON admission_transfers FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON admission_transfers FROM campusone_app;
   GRANT SELECT ON admission_transfers TO campusone_app;
 END IF;
END $$;

ALTER TABLE service_student_access ADD CONSTRAINT service_student_access_valid CHECK (length(btrim(source_key))>0 AND status IN ('ACTIVE', 'REVOKED') AND (service_role IN ('ACCOUNTS_STAFF','LIBRARIAN','HOSTEL_WARDEN','TRANSPORT_MANAGER','MESS_MANAGER','PLACEMENT_OFFICER','ATTENDANCE_OPERATOR')));
ALTER TABLE service_student_access ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_student_access FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON service_student_access
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON service_student_access FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON service_student_access FROM campusone_app;
   GRANT SELECT ON service_student_access TO campusone_app;
 END IF;
END $$;

ALTER TABLE recovery_evidence ADD CONSTRAINT recovery_evidence_valid CHECK (length(btrim(source_key))>0 AND status IN ('PENDING', 'VERIFIED', 'FAILED') AND (kind IN ('BACKUP','RESTORE')));
ALTER TABLE recovery_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE recovery_evidence FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_boundary ON recovery_evidence
 USING (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid)
 WITH CHECK (institution_id = NULLIF(current_setting('app.current_institution_id',true),'')::uuid);
REVOKE ALL ON recovery_evidence FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS (SELECT FROM pg_roles WHERE rolname='campusone_app') THEN
   REVOKE ALL ON recovery_evidence FROM campusone_app;
   GRANT SELECT ON recovery_evidence TO campusone_app;
 END IF;
END $$;
COMMIT;
