-- Additive Schema Migration: Dynamic Access (2D), Marketing & Counsellor CRM (6A), GRC (9A), Audit Outbox (10)

ALTER TABLE "institutions" ADD COLUMN IF NOT EXISTS "policy_revision" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "actor_role" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "module_key" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "outcome" TEXT NOT NULL DEFAULT 'ALLOW';
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "reason_code" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "correlation_id" TEXT;
ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "policy_revision" INTEGER;
CREATE INDEX IF NOT EXISTS "audit_logs_inst_created_idx" ON "audit_logs" ("institution_id", "created_at");
CREATE INDEX IF NOT EXISTS "audit_logs_inst_corr_idx" ON "audit_logs" ("institution_id", "correlation_id");

ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "campaign_id" UUID;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "utm_source" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "utm_campaign" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "landing_page" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "intake_year" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "contact_opt_out" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "preferred_channel" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "handoff_status" TEXT;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "handoff_at" TIMESTAMP(3);
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "handoff_by" UUID;
ALTER TABLE "admission_enquiries" ADD COLUMN IF NOT EXISTS "version" INTEGER NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS "admission_enquiries_inst_counsellor_idx" ON "admission_enquiries" ("institution_id", "counsellor_id");
CREATE INDEX IF NOT EXISTS "admission_enquiries_inst_campaign_idx" ON "admission_enquiries" ("institution_id", "campaign_id");

ALTER TABLE "marks" ADD COLUMN IF NOT EXISTS "submitted_by" UUID;
ALTER TABLE "marks" ADD COLUMN IF NOT EXISTS "verified_by" UUID;

CREATE TABLE IF NOT EXISTS "custom_roles" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "owner_user_id" UUID,
  "workspace_template" TEXT NOT NULL DEFAULT 'Operations',
  "landing_route" TEXT NOT NULL DEFAULT '/profile',
  "built_in_role" "Role",
  "status" TEXT NOT NULL DEFAULT 'DRAFT',
  "version" INTEGER NOT NULL DEFAULT 1,
  "is_protected" BOOLEAN NOT NULL DEFAULT false,
  "last_review_at" TIMESTAMP(3),
  "next_review_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "custom_roles_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "custom_roles_inst_code_key" UNIQUE ("institution_id", "code"),
  CONSTRAINT "custom_roles_inst_name_key" UNIQUE ("institution_id", "name")
);
CREATE INDEX IF NOT EXISTS "custom_roles_institution_id_idx" ON "custom_roles" ("institution_id");

CREATE TABLE IF NOT EXISTS "custom_role_grants" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "custom_role_id" UUID NOT NULL REFERENCES "custom_roles"("id") ON DELETE CASCADE,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "module_code" TEXT NOT NULL,
  "scope_code" TEXT NOT NULL DEFAULT 'B',
  "can_view" BOOLEAN NOT NULL DEFAULT false,
  "can_add" BOOLEAN NOT NULL DEFAULT false,
  "can_edit" BOOLEAN NOT NULL DEFAULT false,
  "can_delete" BOOLEAN NOT NULL DEFAULT false,
  "can_approve" BOOLEAN NOT NULL DEFAULT false,
  "can_export" BOOLEAN NOT NULL DEFAULT false,
  "named_actions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "field_allowlist" JSONB,
  "explicit_deny" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "custom_role_grants_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "custom_role_grants_unique" UNIQUE ("institution_id", "custom_role_id", "revision", "module_code")
);
CREATE INDEX IF NOT EXISTS "custom_role_grants_institution_id_idx" ON "custom_role_grants" ("institution_id");
CREATE INDEX IF NOT EXISTS "custom_role_grants_role_idx" ON "custom_role_grants" ("custom_role_id");

CREATE TABLE IF NOT EXISTS "policy_condition_rules" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "custom_role_id" UUID NOT NULL REFERENCES "custom_roles"("id") ON DELETE CASCADE,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "module_code" TEXT NOT NULL,
  "action_key" TEXT NOT NULL,
  "effect" TEXT NOT NULL DEFAULT 'ALLOW',
  "combinator" TEXT NOT NULL DEFAULT 'ALL',
  "predicates_json" JSONB NOT NULL,
  CONSTRAINT "policy_condition_rules_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "policy_condition_rules_inst_idx" ON "policy_condition_rules" ("institution_id");
CREATE INDEX IF NOT EXISTS "policy_condition_rules_role_idx" ON "policy_condition_rules" ("custom_role_id");

CREATE TABLE IF NOT EXISTS "policy_change_requests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "custom_role_id" UUID REFERENCES "custom_roles"("id") ON DELETE SET NULL,
  "target_user_id" UUID,
  "change_type" TEXT NOT NULL,
  "diff_json" JSONB NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'SUBMITTED',
  "submitted_by" UUID NOT NULL,
  "reviewed_by" UUID,
  "review_remarks" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 1,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewed_at" TIMESTAMP(3),
  CONSTRAINT "policy_change_requests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "policy_change_requests_inst_idx" ON "policy_change_requests" ("institution_id");
CREATE INDEX IF NOT EXISTS "policy_change_requests_role_idx" ON "policy_change_requests" ("custom_role_id");

CREATE TABLE IF NOT EXISTS "custom_role_bindings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "user_id" UUID NOT NULL,
  "custom_role_id" UUID NOT NULL REFERENCES "custom_roles"("id") ON DELETE CASCADE,
  "scope_type" TEXT NOT NULL DEFAULT 'DEPARTMENT',
  "scope_target_id" TEXT,
  "scope_label" TEXT,
  "preferred_workspace" BOOLEAN NOT NULL DEFAULT false,
  "valid_from" TIMESTAMP(3),
  "valid_to" TIMESTAMP(3),
  "reason" TEXT NOT NULL,
  "granted_by" UUID NOT NULL,
  "approved_by" UUID,
  "revoked_at" TIMESTAMP(3),
  "revoke_reason" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "custom_role_bindings_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "custom_role_bindings_inst_idx" ON "custom_role_bindings" ("institution_id");
CREATE INDEX IF NOT EXISTS "custom_role_bindings_user_idx" ON "custom_role_bindings" ("user_id");
CREATE INDEX IF NOT EXISTS "custom_role_bindings_role_idx" ON "custom_role_bindings" ("custom_role_id");

CREATE TABLE IF NOT EXISTS "marketing_campaigns" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "channel" TEXT NOT NULL,
  "source_tag" TEXT NOT NULL,
  "utm_campaign" TEXT,
  "programme_interest" TEXT,
  "intake_year" TEXT NOT NULL DEFAULT '2026-27',
  "budget_paise" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "marketing_campaigns_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "marketing_campaigns_inst_idx" ON "marketing_campaigns" ("institution_id");

CREATE TABLE IF NOT EXISTS "campaign_spend_entries" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "campaign_id" UUID NOT NULL REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE,
  "spend_date" DATE NOT NULL,
  "amount_paise" INTEGER NOT NULL,
  "currency" TEXT NOT NULL DEFAULT 'INR',
  "notes" TEXT,
  "import_batch_id" UUID,
  "recorded_by" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "campaign_spend_entries_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "campaign_spend_entries_inst_idx" ON "campaign_spend_entries" ("institution_id");
CREATE INDEX IF NOT EXISTS "campaign_spend_entries_camp_idx" ON "campaign_spend_entries" ("campaign_id");

CREATE TABLE IF NOT EXISTS "campaign_import_batches" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "file_name" TEXT NOT NULL,
  "total_rows" INTEGER NOT NULL,
  "imported_rows" INTEGER NOT NULL,
  "skipped_rows" INTEGER NOT NULL,
  "errors_json" JSONB NOT NULL,
  "imported_by" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "campaign_import_batches_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "campaign_import_batches_inst_idx" ON "campaign_import_batches" ("institution_id");

CREATE TABLE IF NOT EXISTS "enquiry_assignments" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "enquiry_id" UUID NOT NULL REFERENCES "admission_enquiries"("id") ON DELETE CASCADE,
  "counsellor_user_id" UUID NOT NULL,
  "assigned_by" UUID NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT true,
  "reason" TEXT,
  "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "unassigned_at" TIMESTAMP(3),
  CONSTRAINT "enquiry_assignments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "enquiry_assignments_inst_idx" ON "enquiry_assignments" ("institution_id");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_enq_idx" ON "enquiry_assignments" ("enquiry_id");
CREATE INDEX IF NOT EXISTS "enquiry_assignments_inst_couns_act_idx" ON "enquiry_assignments" ("institution_id", "counsellor_user_id", "active");

CREATE TABLE IF NOT EXISTS "enquiry_activities" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "enquiry_id" UUID NOT NULL REFERENCES "admission_enquiries"("id") ON DELETE CASCADE,
  "actor_id" UUID NOT NULL,
  "activity_type" TEXT NOT NULL,
  "summary" TEXT NOT NULL,
  "follow_up_at" TIMESTAMP(3),
  "visit_at" TIMESTAMP(3),
  "completed_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "enquiry_activities_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "enquiry_activities_inst_idx" ON "enquiry_activities" ("institution_id");
CREATE INDEX IF NOT EXISTS "enquiry_activities_enq_idx" ON "enquiry_activities" ("enquiry_id");

CREATE TABLE IF NOT EXISTS "grc_controls" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "objective" TEXT NOT NULL,
  "csf_function" TEXT NOT NULL DEFAULT 'PROTECT',
  "system_name" TEXT NOT NULL,
  "owner_role" TEXT NOT NULL,
  "operator_role" TEXT NOT NULL,
  "reviewer_role" TEXT NOT NULL,
  "frequency" TEXT NOT NULL DEFAULT 'MONTHLY',
  "procedure_text" TEXT NOT NULL,
  "is_legal_obligation" BOOLEAN NOT NULL DEFAULT false,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "next_due_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_controls_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grc_controls_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "grc_controls_inst_idx" ON "grc_controls" ("institution_id");

CREATE TABLE IF NOT EXISTS "grc_control_tests" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "control_id" UUID NOT NULL REFERENCES "grc_controls"("id") ON DELETE CASCADE,
  "tested_by" UUID NOT NULL,
  "reviewer_id" UUID,
  "result" TEXT NOT NULL DEFAULT 'PASS',
  "gap_notes" TEXT,
  "evidence_file_id" UUID,
  "evidence_ref" TEXT,
  "tested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_control_tests_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "grc_control_tests_inst_idx" ON "grc_control_tests" ("institution_id");
CREATE INDEX IF NOT EXISTS "grc_control_tests_ctrl_idx" ON "grc_control_tests" ("control_id");

CREATE TABLE IF NOT EXISTS "grc_risks" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "asset" TEXT NOT NULL,
  "scenario" TEXT NOT NULL,
  "affected_people" TEXT NOT NULL,
  "likelihood" INTEGER NOT NULL DEFAULT 3,
  "impact" INTEGER NOT NULL DEFAULT 3,
  "inherent_score" INTEGER NOT NULL DEFAULT 9,
  "existing_controls" TEXT NOT NULL DEFAULT '',
  "residual_score" INTEGER NOT NULL DEFAULT 6,
  "treatment" TEXT NOT NULL DEFAULT 'MITIGATE',
  "owner_user_id" UUID,
  "approver_user_id" UUID,
  "status" TEXT NOT NULL DEFAULT 'UNASSESSED',
  "deadline_at" TIMESTAMP(3),
  "review_date" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_risks_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grc_risks_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "grc_risks_inst_idx" ON "grc_risks" ("institution_id");

CREATE TABLE IF NOT EXISTS "grc_obligations" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "source" TEXT NOT NULL,
  "applicability" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
  "reviewer_role" TEXT NOT NULL,
  "control_code" TEXT,
  "evidence_location" TEXT,
  "review_date" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_obligations_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grc_obligations_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "grc_obligations_inst_idx" ON "grc_obligations" ("institution_id");

CREATE TABLE IF NOT EXISTS "grc_findings" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "risk_id" UUID,
  "control_id" UUID,
  "owner_user_id" UUID NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "remediation_plan" TEXT,
  "closure_evidence_file_id" UUID,
  "verified_by" UUID,
  "closed_by" UUID,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_findings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grc_findings_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "grc_findings_inst_idx" ON "grc_findings" ("institution_id");

CREATE TABLE IF NOT EXISTS "grc_exceptions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "control_code" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "compensating_control" TEXT NOT NULL,
  "requested_by" UUID NOT NULL,
  "approved_by" UUID,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expires_at" TIMESTAMP(3) NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "grc_exceptions_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "grc_exceptions_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "grc_exceptions_inst_idx" ON "grc_exceptions" ("institution_id");

CREATE TABLE IF NOT EXISTS "access_review_campaigns" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "title" TEXT NOT NULL,
  "scope_type" TEXT NOT NULL DEFAULT 'QUARTERLY',
  "status" TEXT NOT NULL DEFAULT 'OPEN',
  "due_date" TIMESTAMP(3) NOT NULL,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "access_review_campaigns_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "access_review_campaigns_inst_idx" ON "access_review_campaigns" ("institution_id");

CREATE TABLE IF NOT EXISTS "access_review_items" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "campaign_id" UUID NOT NULL REFERENCES "access_review_campaigns"("id") ON DELETE CASCADE,
  "subject_user_id" UUID NOT NULL,
  "role_code" TEXT NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "decision" TEXT NOT NULL DEFAULT 'PENDING',
  "rationale" TEXT,
  "reviewer_id" UUID,
  "decided_at" TIMESTAMP(3),
  CONSTRAINT "access_review_items_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "access_review_items_inst_idx" ON "access_review_items" ("institution_id");
CREATE INDEX IF NOT EXISTS "access_review_items_camp_idx" ON "access_review_items" ("campaign_id");

CREATE TABLE IF NOT EXISTS "security_incidents" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "code" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
  "category" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'TRIAGED',
  "owner_user_id" UUID,
  "evidence_file_id" UUID,
  "timeline_json" JSONB NOT NULL,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "security_incidents_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "security_incidents_inst_code_key" UNIQUE ("institution_id", "code")
);
CREATE INDEX IF NOT EXISTS "security_incidents_inst_idx" ON "security_incidents" ("institution_id");

CREATE TABLE IF NOT EXISTS "patch_records" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "package_name" TEXT NOT NULL,
  "current_version" TEXT NOT NULL,
  "target_version" TEXT NOT NULL,
  "advisory_source" TEXT NOT NULL,
  "window_at" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'IDENTIFIED',
  "operator_id" UUID,
  "rollback_plan" TEXT,
  "notes" TEXT,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "patch_records_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "patch_records_inst_idx" ON "patch_records" ("institution_id");

CREATE TABLE IF NOT EXISTS "audit_outbox" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "event_id" TEXT NOT NULL UNIQUE,
  "action" TEXT NOT NULL,
  "entity" TEXT NOT NULL,
  "entity_id" TEXT,
  "outcome" TEXT NOT NULL DEFAULT 'ALLOW',
  "reason_code" TEXT,
  "correlation_id" TEXT NOT NULL,
  "policy_revision" INTEGER NOT NULL DEFAULT 1,
  "payload_json" JSONB NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "delivered_at" TIMESTAMP(3),
  CONSTRAINT "audit_outbox_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "audit_outbox_inst_idx" ON "audit_outbox" ("institution_id");
CREATE INDEX IF NOT EXISTS "audit_outbox_status_idx" ON "audit_outbox" ("status");
