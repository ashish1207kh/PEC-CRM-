-- AlterTable
ALTER TABLE "institutions" ADD COLUMN     "access_policy" TEXT NOT NULL DEFAULT 'FULL',
ADD COLUMN     "is_showcase_approved" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "lifecycle_status" TEXT NOT NULL DEFAULT 'ACTIVE';

-- CreateTable
CREATE TABLE "platform_companies" (
    "id" UUID NOT NULL,
    "legal_name" TEXT NOT NULL,
    "brand_name" TEXT NOT NULL DEFAULT 'Campusone',
    "registered_address" TEXT NOT NULL,
    "gstin" TEXT,
    "pan" TEXT,
    "default_gst_bps" INTEGER NOT NULL DEFAULT 1800,
    "bank_account_name" TEXT,
    "bank_name" TEXT,
    "bank_account_no" TEXT,
    "bank_ifsc" TEXT,
    "support_email" TEXT NOT NULL DEFAULT 'support@campusone.local',
    "sales_email" TEXT NOT NULL DEFAULT 'sales@campusone.local',
    "target_margin_bps" INTEGER NOT NULL DEFAULT 8000,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "platform_companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_plans" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "pricing_model" TEXT NOT NULL DEFAULT 'FIXED_PLUS_METERED',
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "monthly_price_paise" INTEGER NOT NULL DEFAULT 0,
    "annual_price_paise" INTEGER NOT NULL DEFAULT 0,
    "per_student_paise" INTEGER NOT NULL DEFAULT 0,
    "min_commitment_months" INTEGER NOT NULL DEFAULT 12,
    "student_limit" INTEGER NOT NULL DEFAULT 1000,
    "staff_limit" INTEGER NOT NULL DEFAULT 150,
    "storage_quota_gb" INTEGER NOT NULL DEFAULT 50,
    "api_monthly_limit" INTEGER NOT NULL DEFAULT 250000,
    "ai_monthly_queries" INTEGER NOT NULL DEFAULT 2000,
    "email_allowance" INTEGER NOT NULL DEFAULT 5000,
    "sms_allowance" INTEGER NOT NULL DEFAULT 500,
    "whatsapp_allowance" INTEGER NOT NULL DEFAULT 1000,
    "custom_domain_allowed" BOOLEAN NOT NULL DEFAULT false,
    "trial_days" INTEGER NOT NULL DEFAULT 14,
    "grace_period_days" INTEGER NOT NULL DEFAULT 7,
    "support_priority" TEXT NOT NULL DEFAULT 'STANDARD',
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "activated_at" TIMESTAMP(3),
    "archived_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "subscription_plans_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_plan_versions" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "monthly_price_paise" INTEGER NOT NULL,
    "annual_price_paise" INTEGER NOT NULL,
    "per_student_paise" INTEGER NOT NULL DEFAULT 0,
    "terms_snapshot_json" JSONB NOT NULL,
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_plan_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "plan_entitlements" (
    "id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "module_key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "limit_value" INTEGER,

    CONSTRAINT "plan_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saas_addons" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "charge_type" TEXT NOT NULL DEFAULT 'RECURRING',
    "monthly_price_paise" INTEGER NOT NULL DEFAULT 0,
    "one_time_price_paise" INTEGER NOT NULL DEFAULT 0,
    "unit_cost_paise" INTEGER NOT NULL DEFAULT 0,
    "is_published" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saas_addons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "provider_cost_rates" (
    "id" UUID NOT NULL,
    "cost_key" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "unit_name" TEXT NOT NULL,
    "unit_cost_paise" INTEGER NOT NULL,
    "monthly_fixed_paise" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "provider_cost_rates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_expenses" (
    "id" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "vendor_name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "institution_id" UUID,
    "amount_paise" INTEGER NOT NULL,
    "expense_date" TIMESTAMP(3) NOT NULL,
    "approved_by_id" UUID,
    "approval_state" TEXT NOT NULL DEFAULT 'APPROVED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_expenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "financial_forecast_scenarios" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "scenario_type" TEXT NOT NULL DEFAULT 'EXPECTED',
    "initial_colleges" INTEGER NOT NULL DEFAULT 5,
    "avg_students_per_college" INTEGER NOT NULL DEFAULT 1800,
    "avg_monthly_fee_paise" INTEGER NOT NULL DEFAULT 3500000,
    "avg_discount_bps" INTEGER NOT NULL DEFAULT 500,
    "monthly_growth_bps" INTEGER NOT NULL DEFAULT 800,
    "monthly_churn_bps" INTEGER NOT NULL DEFAULT 150,
    "infra_monthly_paise" INTEGER NOT NULL DEFAULT 4500000,
    "payroll_monthly_paise" INTEGER NOT NULL DEFAULT 25000000,
    "marketing_monthly_paise" INTEGER NOT NULL DEFAULT 6000000,
    "comms_ai_monthly_paise" INTEGER NOT NULL DEFAULT 3500000,
    "other_opex_monthly_paise" INTEGER NOT NULL DEFAULT 2500000,
    "cac_paise" INTEGER NOT NULL DEFAULT 4000000,
    "projection_json" JSONB,
    "created_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_forecast_scenarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_leads" (
    "id" UUID NOT NULL,
    "source_type" TEXT NOT NULL DEFAULT 'WEBSITE_DEMO',
    "college_name" TEXT NOT NULL,
    "city" TEXT,
    "contact_person" TEXT NOT NULL,
    "designation" TEXT,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "estimated_students" INTEGER NOT NULL DEFAULT 1000,
    "required_modules" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "expected_plan_code" TEXT,
    "expected_acv_paise" INTEGER NOT NULL DEFAULT 0,
    "cac_paise" INTEGER NOT NULL DEFAULT 0,
    "stage" TEXT NOT NULL DEFAULT 'WEBSITE_ENQUIRY',
    "demo_scheduled_at" TIMESTAMP(3),
    "follow_up_at" TIMESTAMP(3),
    "assigned_sales_user_id" UUID,
    "contract_ref" TEXT,
    "converted_institution_id" UUID,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sales_leads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales_proposals" (
    "id" UUID NOT NULL,
    "lead_id" UUID NOT NULL,
    "proposal_number" TEXT NOT NULL,
    "plan_code" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL DEFAULT 'ANNUAL',
    "quoted_paise" INTEGER NOT NULL,
    "discount_bps" INTEGER NOT NULL DEFAULT 0,
    "discount_approved_by" UUID,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sales_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "actor_role" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT,
    "institution_id" UUID,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_announcements" (
    "id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'MAINTENANCE',
    "severity" TEXT NOT NULL DEFAULT 'INFO',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "published_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_announcements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_brandings" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "short_name" TEXT,
    "tagline" TEXT,
    "primary_color" TEXT NOT NULL DEFAULT '#981A1E',
    "secondary_color" TEXT NOT NULL DEFAULT '#555555',
    "accent_color" TEXT NOT NULL DEFAULT '#EB8240',
    "logo_data_url" TEXT,
    "favicon_url" TEXT,
    "login_bg_style" TEXT,
    "email_header" TEXT,
    "invoice_header" TEXT,
    "cert_footer" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_brandings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_domains" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "domain" TEXT NOT NULL,
    "domain_type" TEXT NOT NULL DEFAULT 'SUBDOMAIN',
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "dns_verification_txt" TEXT NOT NULL,
    "ssl_status" TEXT NOT NULL DEFAULT 'PENDING',
    "last_verified_at" TIMESTAMP(3),
    "last_error" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_domains_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_settings" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "institution_type" TEXT NOT NULL DEFAULT 'ENGINEERING',
    "affiliation" TEXT,
    "is_autonomous" BOOLEAN NOT NULL DEFAULT true,
    "city" TEXT,
    "state" TEXT,
    "country" TEXT NOT NULL DEFAULT 'India',
    "postal_code" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "gst_number" TEXT,
    "billing_address" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_onboardings" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "idempotency_key" TEXT,
    "checklist_json" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PROVISIONED',
    "provisioned_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_onboardings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_subscriptions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "plan_id" UUID NOT NULL,
    "plan_version_id" UUID,
    "plan_code" TEXT NOT NULL,
    "billing_cycle" TEXT NOT NULL DEFAULT 'ANNUAL',
    "status" TEXT NOT NULL DEFAULT 'TRIALING',
    "contract_price_paise" INTEGER NOT NULL DEFAULT 0,
    "discount_bps" INTEGER NOT NULL DEFAULT 0,
    "coupon_code" TEXT,
    "contract_ref" TEXT,
    "is_complimentary" BOOLEAN NOT NULL DEFAULT false,
    "trial_ends_at" TIMESTAMP(3),
    "current_period_start" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "current_period_end" TIMESTAMP(3) NOT NULL,
    "grace_ends_at" TIMESTAMP(3),
    "scheduled_plan_code" TEXT,
    "scheduled_change_at" TIMESTAMP(3),
    "student_limit" INTEGER NOT NULL DEFAULT 1000,
    "staff_limit" INTEGER NOT NULL DEFAULT 150,
    "storage_quota_gb" INTEGER NOT NULL DEFAULT 50,
    "ai_monthly_queries" INTEGER NOT NULL DEFAULT 2000,
    "cancelled_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_histories" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "from_plan_code" TEXT,
    "to_plan_code" TEXT NOT NULL,
    "from_status" TEXT,
    "to_status" TEXT NOT NULL,
    "reason" TEXT,
    "actor_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_entitlements" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "module_key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "source" TEXT NOT NULL DEFAULT 'PLAN',
    "limit_value" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_entitlements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_addon_subscriptions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "addon_code" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "price_paise" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_addon_subscriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_discounts" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "discount_bps" INTEGER NOT NULL DEFAULT 0,
    "amount_paise" INTEGER NOT NULL DEFAULT 0,
    "approved_by_id" UUID,
    "valid_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_discounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_quotas" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "max_students" INTEGER NOT NULL DEFAULT 1000,
    "max_staff" INTEGER NOT NULL DEFAULT 150,
    "max_storage_mb" INTEGER NOT NULL DEFAULT 51200,
    "max_ai_queries" INTEGER NOT NULL DEFAULT 2000,
    "max_ocr_pages" INTEGER NOT NULL DEFAULT 1000,
    "max_emails" INTEGER NOT NULL DEFAULT 5000,
    "max_sms" INTEGER NOT NULL DEFAULT 500,
    "max_whatsapp" INTEGER NOT NULL DEFAULT 1000,
    "overage_authorized" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usage_quotas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_records" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "period_month" TEXT NOT NULL,
    "metric_key" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "provider_cost_paise" INTEGER NOT NULL DEFAULT 0,
    "billable_paise" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "usage_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_alerts" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "period_month" TEXT NOT NULL,
    "metric_key" TEXT NOT NULL,
    "threshold_pct" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "billing_accounts" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "billing_name" TEXT NOT NULL,
    "billing_email" TEXT NOT NULL,
    "billing_address" TEXT,
    "gst_number" TEXT,
    "credit_paise" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_accounts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_invoices" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "financial_year" TEXT NOT NULL,
    "plan_code" TEXT NOT NULL,
    "billing_period" TEXT NOT NULL,
    "base_amount_paise" INTEGER NOT NULL,
    "discount_paise" INTEGER NOT NULL DEFAULT 0,
    "tax_bps" INTEGER NOT NULL DEFAULT 1800,
    "tax_amount_paise" INTEGER NOT NULL DEFAULT 0,
    "total_amount_paise" INTEGER NOT NULL,
    "paid_amount_paise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "idempotency_key" TEXT,
    "pdf_storage_key" TEXT,
    "due_date" TIMESTAMP(3) NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_invoice_items" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_paise" INTEGER NOT NULL,
    "line_paise" INTEGER NOT NULL,

    CONSTRAINT "subscription_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invoice_id" UUID,
    "amount_paise" INTEGER NOT NULL,
    "payment_method" TEXT NOT NULL,
    "reference_number" TEXT NOT NULL,
    "idempotency_key" TEXT,
    "status" TEXT NOT NULL DEFAULT 'CONFIRMED',
    "evidence_note" TEXT,
    "recorded_by_id" UUID,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subscription_payment_events" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "provider" TEXT NOT NULL,
    "provider_event_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "payload_json" JSONB NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "processed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "subscription_payment_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "credit_notes" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "credit_number" TEXT NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "issued_by_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "credit_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_suspensions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "reason_code" TEXT NOT NULL,
    "reason_note" TEXT NOT NULL,
    "access_policy" TEXT NOT NULL DEFAULT 'SUSPENDED',
    "suspended_by_id" UUID NOT NULL,
    "suspended_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reactivated_at" TIMESTAMP(3),
    "reactivated_by" UUID,

    CONSTRAINT "tenant_suspensions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_status_histories" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "from_status" TEXT NOT NULL,
    "to_status" TEXT NOT NULL,
    "access_policy" TEXT NOT NULL,
    "reason" TEXT,
    "actor_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_status_histories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_campchamp_configs" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "assistant_name" TEXT NOT NULL DEFAULT 'CampChamp',
    "welcome_message" TEXT,
    "supported_languages" TEXT[] DEFAULT ARRAY['en']::TEXT[],
    "knowledge_base_json" JSONB NOT NULL DEFAULT '[]',
    "faq_json" JSONB NOT NULL DEFAULT '[]',
    "contact_details" TEXT,
    "ai_allowance_queries" INTEGER NOT NULL DEFAULT 2000,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_campchamp_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_support_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "request_type" TEXT NOT NULL DEFAULT 'TECHNICAL_SUPPORT',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "subject" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "assigned_engineer_id" UUID,
    "sla_due_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolution_notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenant_support_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "support_access_grants" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "authorized_by_id" UUID NOT NULL,
    "support_engineer_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "scope" TEXT NOT NULL DEFAULT 'READ_ONLY_DIAGNOSTIC',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "support_access_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tenant_backups" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "backup_type" TEXT NOT NULL DEFAULT 'SCHEDULED',
    "checksum_sha" TEXT,
    "size_mb" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'VERIFIED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "tenant_backups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plans_code_key" ON "subscription_plans"("code");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_plan_versions_plan_id_version_number_key" ON "subscription_plan_versions"("plan_id", "version_number");

-- CreateIndex
CREATE UNIQUE INDEX "plan_entitlements_plan_id_module_key_key" ON "plan_entitlements"("plan_id", "module_key");

-- CreateIndex
CREATE UNIQUE INDEX "saas_addons_code_key" ON "saas_addons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "provider_cost_rates_cost_key_key" ON "provider_cost_rates"("cost_key");

-- CreateIndex
CREATE INDEX "platform_expenses_category_expense_date_idx" ON "platform_expenses"("category", "expense_date");

-- CreateIndex
CREATE INDEX "sales_leads_stage_idx" ON "sales_leads"("stage");

-- CreateIndex
CREATE UNIQUE INDEX "sales_proposals_proposal_number_key" ON "sales_proposals"("proposal_number");

-- CreateIndex
CREATE INDEX "platform_audit_logs_created_at_idx" ON "platform_audit_logs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_brandings_institution_id_key" ON "tenant_brandings"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_domains_domain_key" ON "tenant_domains"("domain");

-- CreateIndex
CREATE INDEX "tenant_domains_institution_id_idx" ON "tenant_domains"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_settings_institution_id_key" ON "tenant_settings"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_onboardings_institution_id_key" ON "tenant_onboardings"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_onboardings_idempotency_key_key" ON "tenant_onboardings"("idempotency_key");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_subscriptions_institution_id_key" ON "tenant_subscriptions"("institution_id");

-- CreateIndex
CREATE INDEX "tenant_subscriptions_institution_id_idx" ON "tenant_subscriptions"("institution_id");

-- CreateIndex
CREATE INDEX "subscription_histories_institution_id_created_at_idx" ON "subscription_histories"("institution_id", "created_at");

-- CreateIndex
CREATE INDEX "tenant_entitlements_institution_id_idx" ON "tenant_entitlements"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_entitlements_institution_id_module_key_key" ON "tenant_entitlements"("institution_id", "module_key");

-- CreateIndex
CREATE INDEX "tenant_addon_subscriptions_institution_id_idx" ON "tenant_addon_subscriptions"("institution_id");

-- CreateIndex
CREATE INDEX "subscription_discounts_institution_id_idx" ON "subscription_discounts"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "usage_quotas_institution_id_key" ON "usage_quotas"("institution_id");

-- CreateIndex
CREATE INDEX "usage_records_institution_id_idx" ON "usage_records"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "usage_records_institution_id_period_month_metric_key_key" ON "usage_records"("institution_id", "period_month", "metric_key");

-- CreateIndex
CREATE INDEX "usage_alerts_institution_id_idx" ON "usage_alerts"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "usage_alerts_institution_id_period_month_metric_key_thresho_key" ON "usage_alerts"("institution_id", "period_month", "metric_key", "threshold_pct");

-- CreateIndex
CREATE UNIQUE INDEX "billing_accounts_institution_id_key" ON "billing_accounts"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_invoice_number_key" ON "subscription_invoices"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_invoices_idempotency_key_key" ON "subscription_invoices"("idempotency_key");

-- CreateIndex
CREATE INDEX "subscription_invoices_institution_id_status_idx" ON "subscription_invoices"("institution_id", "status");

-- CreateIndex
CREATE INDEX "subscription_invoice_items_institution_id_idx" ON "subscription_invoice_items"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payments_idempotency_key_key" ON "subscription_payments"("idempotency_key");

-- CreateIndex
CREATE INDEX "subscription_payments_institution_id_idx" ON "subscription_payments"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "subscription_payment_events_provider_event_id_key" ON "subscription_payment_events"("provider_event_id");

-- CreateIndex
CREATE INDEX "subscription_payment_events_institution_id_idx" ON "subscription_payment_events"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "credit_notes_credit_number_key" ON "credit_notes"("credit_number");

-- CreateIndex
CREATE INDEX "credit_notes_institution_id_idx" ON "credit_notes"("institution_id");

-- CreateIndex
CREATE INDEX "tenant_suspensions_institution_id_idx" ON "tenant_suspensions"("institution_id");

-- CreateIndex
CREATE INDEX "tenant_status_histories_institution_id_idx" ON "tenant_status_histories"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "tenant_campchamp_configs_institution_id_key" ON "tenant_campchamp_configs"("institution_id");

-- CreateIndex
CREATE INDEX "tenant_support_requests_institution_id_status_idx" ON "tenant_support_requests"("institution_id", "status");

-- CreateIndex
CREATE INDEX "support_access_grants_institution_id_idx" ON "support_access_grants"("institution_id");

-- CreateIndex
CREATE INDEX "tenant_backups_institution_id_idx" ON "tenant_backups"("institution_id");

-- AddForeignKey
ALTER TABLE "subscription_plan_versions" ADD CONSTRAINT "subscription_plan_versions_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "plan_entitlements" ADD CONSTRAINT "plan_entitlements_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "subscription_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales_proposals" ADD CONSTRAINT "sales_proposals_lead_id_fkey" FOREIGN KEY ("lead_id") REFERENCES "sales_leads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_invoice_items" ADD CONSTRAINT "subscription_invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "subscription_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subscription_payments" ADD CONSTRAINT "subscription_payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "subscription_invoices"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce PostgreSQL FORCE ROW LEVEL SECURITY across all new tenant-owned tables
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
  END IF;
END $$;