ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "action_url" TEXT, ADD COLUMN IF NOT EXISTS "archived" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS "category" TEXT NOT NULL DEFAULT 'GENERAL', ADD COLUMN IF NOT EXISTS "priority" TEXT NOT NULL DEFAULT 'NORMAL';
CREATE TABLE IF NOT EXISTS "onboarding_progress" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "onboarding_version" TEXT NOT NULL DEFAULT '2.0',
    "current_step" INTEGER NOT NULL DEFAULT 1,
    "completed_steps" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "profile_data" JSONB,
    "completed_at" TIMESTAMP(3),
    "skipped_at" TIMESTAMP(3),
    "last_updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "onboarding_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "user_invitations" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invited_by_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "country_code" TEXT NOT NULL DEFAULT '+91',
    "mobile_number" TEXT,
    "whatsapp_number" TEXT,
    "department_code" TEXT,
    "designation" TEXT,
    "assigned_roles" "Role"[] DEFAULT ARRAY['STUDENT']::"Role"[],
    "access_scope" "AccessScope" NOT NULL DEFAULT 'INDIVIDUAL',
    "token_hash" TEXT NOT NULL,
    "delivery_channel" TEXT NOT NULL DEFAULT 'LINK',
    "status" TEXT NOT NULL DEFAULT 'CREATED',
    "personal_message" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "sent_at" TIMESTAMP(3),
    "opened_at" TIMESTAMP(3),
    "activated_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "password_reset_tokens" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "otp_hash" TEXT,
    "delivery_channel" TEXT NOT NULL DEFAULT 'EMAIL',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "external_auth_links" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'GOOGLE',
    "provider_subject" TEXT NOT NULL,
    "verified_email" TEXT NOT NULL,
    "linked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMP(3),

    CONSTRAINT "external_auth_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "user_contact_profiles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "primary_email" TEXT NOT NULL,
    "alternative_email" TEXT,
    "country_code" TEXT NOT NULL DEFAULT '+91',
    "mobile_number" TEXT,
    "sms_number" TEXT,
    "whatsapp_number" TEXT,
    "same_as_mobile" BOOLEAN NOT NULL DEFAULT true,
    "email_verified" BOOLEAN NOT NULL DEFAULT true,
    "mobile_verified" BOOLEAN NOT NULL DEFAULT false,
    "preferred_lang" TEXT NOT NULL DEFAULT 'en',
    "preferred_channel" TEXT NOT NULL DEFAULT 'IN_APP',
    "transactional_consent" BOOLEAN NOT NULL DEFAULT true,
    "marketing_consent" BOOLEAN NOT NULL DEFAULT false,
    "quiet_hours_start" TEXT,
    "quiet_hours_end" TEXT,
    "emergency_override" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_contact_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "communication_templates" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "subject" TEXT NOT NULL,
    "body_template" TEXT NOT NULL,
    "provider_template_id" TEXT,
    "approval_status" TEXT NOT NULL DEFAULT 'DRAFT',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communication_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "communication_delivery_logs" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID,
    "category" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "recipient_masked" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "provider" TEXT NOT NULL DEFAULT 'INTERNAL',
    "cost_paise_est" INTEGER NOT NULL DEFAULT 0,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "error_reason" TEXT,
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "communication_delivery_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "communication_budgets" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "department_code" TEXT NOT NULL DEFAULT 'ALL',
    "month_key" TEXT NOT NULL,
    "monthly_limit_inr" INTEGER NOT NULL DEFAULT 5000,
    "spent_inr_est" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "channel_priority" TEXT[] DEFAULT ARRAY['IN_APP', 'PUSH', 'EMAIL', 'WHATSAPP', 'SMS']::TEXT[],
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "communication_budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "media_assets" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "storage_provider" TEXT NOT NULL DEFAULT 'PRIVATE_VAULT',
    "original_key" TEXT NOT NULL,
    "webp_key" TEXT,
    "thumb_key" TEXT,
    "mime_type" TEXT NOT NULL,
    "original_bytes" INTEGER NOT NULL,
    "webp_bytes" INTEGER NOT NULL DEFAULT 0,
    "width" INTEGER,
    "height" INTEGER,
    "alt_text" TEXT NOT NULL DEFAULT '',
    "description" TEXT,
    "is_decorative" BOOLEAN NOT NULL DEFAULT false,
    "language" TEXT NOT NULL DEFAULT 'en',
    "caption" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "pdf_document_records" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "document_type" TEXT NOT NULL,
    "document_number" TEXT NOT NULL,
    "student_id" UUID,
    "reference_entity_id" TEXT NOT NULL,
    "checksum_sha256" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "download_token_hash" TEXT,
    "token_expires_at" TIMESTAMP(3),
    "generated_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pdf_document_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "accessibility_preferences" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "larger_text" BOOLEAN NOT NULL DEFAULT false,
    "high_contrast" BOOLEAN NOT NULL DEFAULT false,
    "reduced_motion" BOOLEAN NOT NULL DEFAULT false,
    "relaxed_spacing" BOOLEAN NOT NULL DEFAULT false,
    "strong_focus" BOOLEAN NOT NULL DEFAULT false,
    "simple_layout" BOOLEAN NOT NULL DEFAULT false,
    "read_aloud" BOOLEAN NOT NULL DEFAULT false,
    "language" TEXT NOT NULL DEFAULT 'en',
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "accessibility_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "onboarding_progress_institution_id_idx" ON "onboarding_progress"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "onboarding_progress_institution_id_user_id_key" ON "onboarding_progress"("institution_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "user_invitations_token_hash_key" ON "user_invitations"("token_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_invitations_institution_id_email_idx" ON "user_invitations"("institution_id", "email");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_invitations_institution_id_status_idx" ON "user_invitations"("institution_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "password_reset_tokens_institution_id_user_id_idx" ON "password_reset_tokens"("institution_id", "user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "external_auth_links_institution_id_user_id_idx" ON "external_auth_links"("institution_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "external_auth_links_institution_id_provider_provider_subjec_key" ON "external_auth_links"("institution_id", "provider", "provider_subject");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "user_contact_profiles_institution_id_idx" ON "user_contact_profiles"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "user_contact_profiles_institution_id_user_id_key" ON "user_contact_profiles"("institution_id", "user_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "communication_templates_institution_id_idx" ON "communication_templates"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "communication_templates_institution_id_code_key" ON "communication_templates"("institution_id", "code");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "communication_delivery_logs_institution_id_status_created_a_idx" ON "communication_delivery_logs"("institution_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "communication_delivery_logs_institution_id_idempotency_key_key" ON "communication_delivery_logs"("institution_id", "idempotency_key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "communication_budgets_institution_id_idx" ON "communication_budgets"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "communication_budgets_institution_id_department_code_month__key" ON "communication_budgets"("institution_id", "department_code", "month_key");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "media_assets_institution_id_entity_type_entity_id_idx" ON "media_assets"("institution_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "pdf_document_records_institution_id_reference_entity_id_idx" ON "pdf_document_records"("institution_id", "reference_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "pdf_document_records_institution_id_document_number_key" ON "pdf_document_records"("institution_id", "document_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "accessibility_preferences_institution_id_idx" ON "accessibility_preferences"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "accessibility_preferences_institution_id_user_id_key" ON "accessibility_preferences"("institution_id", "user_id");
