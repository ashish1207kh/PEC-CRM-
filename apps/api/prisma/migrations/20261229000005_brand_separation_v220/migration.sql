-- Brand Separation & Multi-App Architecture Schema Extensions (v2.2.0)

ALTER TABLE "institutions"
  ADD COLUMN IF NOT EXISTS "is_demo" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "admission_enquiries"
  ADD COLUMN IF NOT EXISTS "application_code" TEXT,
  ADD COLUMN IF NOT EXISTS "admission_number" TEXT,
  ADD COLUMN IF NOT EXISTS "fee_confirmation_ref" TEXT,
  ADD COLUMN IF NOT EXISTS "parent_linked" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS "academic_allocated" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "tenant_brandings"
  ADD COLUMN IF NOT EXISTS "dark_logo_data_url" TEXT,
  ADD COLUMN IF NOT EXISTS "welcome_message" TEXT,
  ADD COLUMN IF NOT EXISTS "support_email" TEXT,
  ADD COLUMN IF NOT EXISTS "support_phone" TEXT,
  ADD COLUMN IF NOT EXISTS "address" TEXT,
  ADD COLUMN IF NOT EXISTS "university_affiliation" TEXT,
  ADD COLUMN IF NOT EXISTS "accreditation_details" TEXT,
  ADD COLUMN IF NOT EXISTS "email_signature" TEXT,
  ADD COLUMN IF NOT EXISTS "receipt_header" TEXT,
  ADD COLUMN IF NOT EXISTS "certificate_header" TEXT,
  ADD COLUMN IF NOT EXISTS "id_card_branding" TEXT,
  ADD COLUMN IF NOT EXISTS "mobile_branding" TEXT,
  ADD COLUMN IF NOT EXISTS "revision_number" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "draft_json" JSONB;

CREATE TABLE IF NOT EXISTS "tenant_branding_revisions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "institution_id" UUID NOT NULL,
  "revision_number" INTEGER NOT NULL,
  "snapshot_json" JSONB NOT NULL,
  "published_by_id" UUID,
  "note" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "tenant_branding_revisions_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "tenant_branding_revisions_institution_id_revision_number_idx"
  ON "tenant_branding_revisions"("institution_id", "revision_number");

CREATE TABLE IF NOT EXISTS "user_feedback" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "surface" TEXT NOT NULL DEFAULT 'CORPORATE',
  "route_path" TEXT NOT NULL,
  "rating" INTEGER NOT NULL DEFAULT 5,
  "category" TEXT NOT NULL DEFAULT 'USABILITY',
  "comment" TEXT NOT NULL,
  "institution_code" TEXT,
  "target_institution_id" UUID,
  "actor_role" TEXT,
  "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "user_feedback_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "user_feedback_surface_created_at_idx"
  ON "user_feedback"("surface", "created_at");
