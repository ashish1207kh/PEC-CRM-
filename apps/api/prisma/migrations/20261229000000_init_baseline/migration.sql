-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('PLATFORM_OWNER', 'INSTITUTION_SUPER_ADMIN', 'MANAGEMENT_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'DEAN', 'REGISTRAR', 'ADMIN_OFFICER', 'HOD', 'PROGRAMME_COORDINATOR', 'FACULTY', 'CLASS_ADVISOR', 'EXAM_CONTROLLER', 'EXAM_CELL_STAFF', 'ADMISSION_OFFICER', 'ACCOUNTS_MANAGER', 'ACCOUNTS_STAFF', 'LIBRARIAN', 'HOSTEL_WARDEN', 'TRANSPORT_MANAGER', 'MESS_MANAGER', 'PLACEMENT_OFFICER', 'IT_ADMINISTRATOR', 'GRIEVANCE_OFFICER', 'INTERNAL_AUDITOR', 'ATTENDANCE_OPERATOR', 'STUDENT', 'PARENT', 'DIGITAL_MARKETING', 'ADMISSION_COUNSELLOR');

-- CreateEnum
CREATE TYPE "PermissionAction" AS ENUM ('VIEW', 'CREATE', 'EDIT', 'EDIT_DRAFT', 'EDIT_APPROVED', 'DELETE', 'SUBMIT', 'APPROVE', 'REJECT', 'PUBLISH', 'EXPORT', 'ASSIGN', 'CONFIGURE', 'AUDIT', 'REOPEN_APPROVED');

-- CreateEnum
CREATE TYPE "AccessScope" AS ENUM ('PLATFORM', 'INSTITUTION', 'DEPARTMENT', 'PROGRAMME', 'BATCH', 'SECTION', 'SUBJECT', 'INDIVIDUAL', 'LINKED_INDIVIDUAL', 'ASSIGNED_CASES', 'DELEGATED_UNIT', 'ASSIGNED_LEAD', 'AUDIT_MANDATE');

-- CreateEnum
CREATE TYPE "EnquiryStage" AS ENUM ('NEW', 'CONTACTED', 'VISIT', 'APPLIED', 'ADMITTED', 'LOST');

-- CreateEnum
CREATE TYPE "AttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'LATE', 'EXEMPTED_MEDICAL', 'LEAVE', 'ON_DUTY');

-- CreateEnum
CREATE TYPE "SessionState" AS ENUM ('SCHEDULED', 'ACTIVE', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MarksState" AS ENUM ('DRAFT', 'FACULTY_VERIFIED', 'HOD_APPROVED', 'EXAM_CELL_VALIDATED', 'PUBLISHED', 'REOPENED');

-- CreateEnum
CREATE TYPE "PolicyStatus" AS ENUM ('DRAFT', 'AWAITING_CONFIRMATION', 'ACTIVE', 'EXPIRED', 'SUPERSEDED');

-- CreateTable
CREATE TABLE "institutions" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "tnea_code" TEXT,
    "subtitle" TEXT,
    "accreditation" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "website" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "policy_revision" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "institutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "platform_tenants" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "subscription_tier" TEXT NOT NULL DEFAULT 'AUTONOMOUS_ENTERPRISE',
    "max_students" INTEGER NOT NULL DEFAULT 5000,
    "storage_quota_gb" INTEGER NOT NULL DEFAULT 500,
    "health_status" TEXT NOT NULL DEFAULT 'HEALTHY',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "platform_tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "secondary_roles" "Role"[] DEFAULT ARRAY[]::"Role"[],
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "activation_token" TEXT,
    "mfa_enabled" BOOLEAN NOT NULL DEFAULT false,
    "mfa_secret" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "code" "Role" NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "is_privileged" BOOLEAN NOT NULL DEFAULT false,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "module_key" TEXT NOT NULL,
    "action" "PermissionAction" NOT NULL,
    "description" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "scope" "AccessScope" NOT NULL DEFAULT 'INSTITUTION',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_delegated" BOOLEAN NOT NULL DEFAULT false,
    "delegated_by" UUID,
    "reason" TEXT,
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_scope_assignments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_code" "Role" NOT NULL,
    "scope" "AccessScope" NOT NULL,
    "target_id" TEXT NOT NULL,
    "label" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_scope_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_assignment_history" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_code" "Role" NOT NULL,
    "event" TEXT NOT NULL,
    "actor_id" UUID NOT NULL,
    "reason" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_assignment_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mfa_recovery_codes" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "code_hash" TEXT NOT NULL,
    "used_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mfa_recovery_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "password_reset_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "resolved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "password_reset_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dpdp_consents" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "purpose" TEXT NOT NULL,
    "is_minor" BOOLEAN NOT NULL DEFAULT false,
    "guardian_name" TEXT,
    "granted" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dpdp_consents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_flags" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "department_id" UUID,
    "module_key" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "module_flags_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "refresh_token_hash" TEXT NOT NULL,
    "user_agent" TEXT,
    "ip_address" TEXT,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "login_history" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "success" BOOLEAN NOT NULL,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "login_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "actor_id" UUID,
    "actor_role" TEXT,
    "module_key" TEXT,
    "action" TEXT NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" TEXT,
    "outcome" TEXT NOT NULL DEFAULT 'ALLOW',
    "reason_code" TEXT,
    "correlation_id" TEXT,
    "policy_revision" INTEGER,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campuses" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campuses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "departments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "campus_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "hod_user_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "programmes" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "degree_level" TEXT NOT NULL DEFAULT 'UG',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "courses" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "programme_id" UUID,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "duration_years" INTEGER NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "regulations" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,

    CONSTRAINT "regulations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_years" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3) NOT NULL,
    "is_current" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "semesters" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "academic_year_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "course_id" UUID NOT NULL,
    "regulation_id" UUID NOT NULL,
    "start_year" INTEGER NOT NULL,
    "end_year" INTEGER NOT NULL,

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sections" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "class_advisor_id" UUID,

    CONSTRAINT "sections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "subjects" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "department_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "course_type" TEXT NOT NULL DEFAULT 'THEORY',
    "semester_no" INTEGER NOT NULL DEFAULT 4,

    CONSTRAINT "subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faculty_allocations" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "faculty_user_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,

    CONSTRAINT "faculty_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "faculty_profiles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "employee_code" TEXT NOT NULL,
    "designation" TEXT NOT NULL DEFAULT 'Assistant Professor',
    "department_id" UUID,
    "qualification" TEXT,
    "joined_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "faculty_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "students" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID,
    "section_id" UUID NOT NULL,
    "register_number" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',

    CONSTRAINT "students_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_profiles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "date_of_birth" DATE,
    "blood_group" TEXT,
    "quota" TEXT NOT NULL DEFAULT 'TNEA',
    "address" TEXT,
    "hostel_opted" BOOLEAN NOT NULL DEFAULT false,
    "transport_opted" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "student_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parents" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,

    CONSTRAINT "parents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_profiles" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "occupation" TEXT,
    "address" TEXT,

    CONSTRAINT "parent_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_parents" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "parent_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "relationship" TEXT NOT NULL DEFAULT 'GUARDIAN',
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_parents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "student_documents" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "doc_type" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "verified_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "student_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "admission_enquiries" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "applicant_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "quota" TEXT NOT NULL DEFAULT 'TNEA Counselling',
    "course_interest" TEXT NOT NULL,
    "cutoff_score" DOUBLE PRECISION,
    "twelfth_pct" DOUBLE PRECISION,
    "tnea_reg_no" TEXT,
    "city" TEXT,
    "document_file_id" UUID,
    "stage" "EnquiryStage" NOT NULL DEFAULT 'NEW',
    "counsellor_id" UUID,
    "follow_up_at" TIMESTAMP(3),
    "notes" TEXT,
    "lost_reason" TEXT,
    "converted_student_id" UUID,
    "campaign_id" UUID,
    "utm_source" TEXT,
    "utm_campaign" TEXT,
    "landing_page" TEXT,
    "intake_year" TEXT,
    "contact_opt_out" BOOLEAN NOT NULL DEFAULT false,
    "preferred_channel" TEXT,
    "handoff_status" TEXT,
    "handoff_at" TIMESTAMP(3),
    "handoff_by" UUID,
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "admission_enquiries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "institutional_policies" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "policy_code" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "official_source" TEXT NOT NULL,
    "source_version" TEXT NOT NULL,
    "academic_year" TEXT NOT NULL,
    "programme_scope" TEXT NOT NULL DEFAULT 'ALL',
    "status" "PolicyStatus" NOT NULL DEFAULT 'AWAITING_CONFIRMATION',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "institutional_policies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_versions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "policy_id" UUID NOT NULL,
    "version_number" INTEGER NOT NULL,
    "rules_json" JSONB NOT NULL,
    "effective_from" TIMESTAMP(3) NOT NULL,
    "effective_to" TIMESTAMP(3),
    "status" "PolicyStatus" NOT NULL DEFAULT 'AWAITING_CONFIRMATION',
    "created_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_approvals" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "policy_version_id" UUID NOT NULL,
    "approver_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "remarks" TEXT,
    "approved_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "policy_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_workflows" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "initiated_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "approval_workflows_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "approval_steps" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "workflow_id" UUID NOT NULL,
    "step_order" INTEGER NOT NULL,
    "approver_role" "Role" NOT NULL,
    "actor_id" UUID,
    "decision" TEXT NOT NULL DEFAULT 'PENDING',
    "remarks" TEXT,
    "acted_at" TIMESTAMP(3),

    CONSTRAINT "approval_steps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_entries" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "period" INTEGER NOT NULL,
    "room" TEXT NOT NULL,

    CONSTRAINT "timetable_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timetable_substitutions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "timetable_entry_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "substitute_user_id" UUID NOT NULL,
    "approved_by" UUID,
    "status" TEXT NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "timetable_substitutions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_holidays" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "title" TEXT NOT NULL,

    CONSTRAINT "academic_holidays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_devices" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "device_code" TEXT NOT NULL,
    "device_type" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ONLINE',
    "last_sync_at" TIMESTAMP(3),

    CONSTRAINT "attendance_devices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_sessions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "section_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "faculty_id" UUID NOT NULL,
    "state" "SessionState" NOT NULL DEFAULT 'ACTIVE',
    "weight_hours" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "qr_token" TEXT,
    "qr_expires_at" TIMESTAMP(3),
    "scheduled_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "attendance_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_records" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "session_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" "AttendanceStatus" NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'MANUAL',
    "device_id" UUID,
    "marked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_corrections" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "record_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "new_status" "AttendanceStatus" NOT NULL,
    "reason" TEXT NOT NULL,
    "approved" BOOLEAN,
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_corrections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "leave_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "leave_type" TEXT NOT NULL DEFAULT 'CASUAL',
    "from_date" TIMESTAMP(3) NOT NULL,
    "to_date" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL DEFAULT '',
    "approved" BOOLEAN NOT NULL DEFAULT false,
    "approved_by" UUID,

    CONSTRAINT "leave_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_exemptions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "category" TEXT NOT NULL,
    "dcc_recommended" BOOLEAN NOT NULL DEFAULT false,
    "hoi_approved" BOOLEAN NOT NULL DEFAULT false,
    "hoi_user_id" UUID,
    "max_relaxation_pct" DOUBLE PRECISION NOT NULL DEFAULT 10.0,
    "remarks" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_exemptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "course_type" TEXT NOT NULL DEFAULT 'THEORY',
    "max_marks" DOUBLE PRECISION NOT NULL,
    "weightage" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "assessments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "assessment_components" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "max_score" DOUBLE PRECISION NOT NULL,
    "weight" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "assessment_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marks" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "cam_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ese_score" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "score" DOUBLE PRECISION NOT NULL,
    "state" "MarksState" NOT NULL DEFAULT 'DRAFT',
    "submitted_by" UUID,
    "verified_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marks_templates" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "template_code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "schema_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marks_templates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marks_uploads" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "assessment_id" UUID NOT NULL,
    "template_id" UUID NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "object_key" TEXT NOT NULL,
    "sheet_mode" TEXT NOT NULL DEFAULT 'PRINTED',
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marks_uploads_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marks_extractions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "upload_id" UUID NOT NULL,
    "model_version" TEXT NOT NULL,
    "extracted_json" JSONB NOT NULL,
    "avg_confidence" DOUBLE PRECISION NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "marks_extractions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "marks_approvals" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "extraction_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "approver_id" UUID,
    "corrections" JSONB,
    "decision" TEXT NOT NULL DEFAULT 'PENDING',
    "approved_at" TIMESTAMP(3),

    CONSTRAINT "marks_approvals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "semester_results" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "semester_no" INTEGER NOT NULL,
    "sgpa" DOUBLE PRECISION NOT NULL,
    "cgpa" DOUBLE PRECISION NOT NULL,
    "arrears_count" INTEGER NOT NULL DEFAULT 0,
    "grading_mode" TEXT NOT NULL DEFAULT 'FIXED',
    "published" BOOLEAN NOT NULL DEFAULT false,
    "published_at" TIMESTAMP(3),
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "semester_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "result_subjects" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "result_id" UUID NOT NULL,
    "subject_id" UUID NOT NULL,
    "cam_score" DOUBLE PRECISION NOT NULL,
    "ese_score" DOUBLE PRECISION NOT NULL,
    "total_score" DOUBLE PRECISION NOT NULL,
    "letter_grade" TEXT NOT NULL,
    "grade_points" INTEGER NOT NULL,
    "attendance_code" TEXT NOT NULL DEFAULT 'H',
    "passed" BOOLEAN NOT NULL,

    CONSTRAINT "result_subjects_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_categories" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "fee_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_structures" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "category_id" UUID,
    "name" TEXT NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "due_date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fee_structures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_invoices" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Tuition Fee',
    "amount_paise" INTEGER NOT NULL,
    "paid_paise" INTEGER NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "receipt_no" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fee_transactions" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "invoice_id" UUID NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "mode" TEXT NOT NULL DEFAULT 'CASH',
    "reference_no" TEXT,
    "receipt_no" TEXT NOT NULL,
    "collected_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "fee_transactions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaints" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "reporter_id" UUID NOT NULL,
    "assigned_to_id" UUID,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "escalated" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_assignments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "assignee_id" UUID NOT NULL,
    "assigned_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_updates" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_updates_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mess_menus" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "day_of_week" INTEGER NOT NULL,
    "meal_type" TEXT NOT NULL,
    "items" TEXT NOT NULL,

    CONSTRAINT "mess_menus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mess_feedback" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "meal_type" TEXT NOT NULL DEFAULT 'LUNCH',
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mess_feedback_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mess_inspections" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "inspector_id" UUID NOT NULL,
    "hygiene_score" INTEGER NOT NULL,
    "checklist_json" JSONB NOT NULL,
    "remarks" TEXT,
    "inspected_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mess_inspections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hostel_allocations" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "hostel_block" TEXT NOT NULL,
    "room_number" TEXT NOT NULL,
    "warden_user_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hostel_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transport_routes" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "route_code" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "vehicle_no" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL DEFAULT 55,
    "fee_paise" INTEGER NOT NULL DEFAULT 1800000,

    CONSTRAINT "transport_routes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_books" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "isbn" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "author" TEXT NOT NULL,
    "total_copies" INTEGER NOT NULL DEFAULT 5,
    "avail_copies" INTEGER NOT NULL DEFAULT 5,

    CONSTRAINT "library_books_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "library_issues" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "book_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "issued_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "due_at" TIMESTAMP(3) NOT NULL,
    "returned_at" TIMESTAMP(3),
    "fine_paise" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "library_issues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "placement_drives" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "company_name" TEXT NOT NULL,
    "role_title" TEXT NOT NULL,
    "min_cgpa" DOUBLE PRECISION NOT NULL DEFAULT 7.0,
    "max_arrears" INTEGER NOT NULL DEFAULT 0,
    "drive_date" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "placement_drives_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "placement_registrations" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "drive_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REGISTERED',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "placement_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "certificate_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "cert_type" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'REQUESTED',
    "approved_by" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "certificate_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "action_url" TEXT,
    "read" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notification_preferences" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "channel_in_app" BOOLEAN NOT NULL DEFAULT true,
    "channel_digest" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "notification_preferences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "integration_configs" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "key" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'CONFIGURED',
    "config_json" JSONB NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "integration_configs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stored_files" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "uploaded_by_id" UUID NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'GENERAL',
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum_sha256" TEXT NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stored_files_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "change_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "requester_id" UUID NOT NULL,
    "requester_role" "Role" NOT NULL,
    "request_type" TEXT NOT NULL,
    "target_role" "Role" NOT NULL,
    "target_entity" TEXT NOT NULL,
    "target_entity_id" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "proposed_patch_json" JSONB,
    "attachment_file_id" UUID,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewer_id" UUID,
    "reviewer_remarks" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_roles" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "custom_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "custom_role_grants" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "custom_role_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "module_code" TEXT NOT NULL,
    "scope_code" TEXT NOT NULL DEFAULT 'B',
    "can_view" BOOLEAN NOT NULL DEFAULT false,
    "can_add" BOOLEAN NOT NULL DEFAULT false,
    "can_edit" BOOLEAN NOT NULL DEFAULT false,
    "can_delete" BOOLEAN NOT NULL DEFAULT false,
    "can_approve" BOOLEAN NOT NULL DEFAULT false,
    "can_export" BOOLEAN NOT NULL DEFAULT false,
    "named_actions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "field_allowlist" JSONB,
    "explicit_deny" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "custom_role_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_condition_rules" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "custom_role_id" UUID NOT NULL,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "module_code" TEXT NOT NULL,
    "action_key" TEXT NOT NULL,
    "effect" TEXT NOT NULL DEFAULT 'ALLOW',
    "combinator" TEXT NOT NULL DEFAULT 'ALL',
    "predicates_json" JSONB NOT NULL,

    CONSTRAINT "policy_condition_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "policy_change_requests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "custom_role_id" UUID,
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

-- CreateTable
CREATE TABLE "custom_role_bindings" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "custom_role_id" UUID NOT NULL,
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

-- CreateTable
CREATE TABLE "marketing_campaigns" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "marketing_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_spend_entries" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "spend_date" DATE NOT NULL,
    "amount_paise" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "notes" TEXT,
    "import_batch_id" UUID,
    "recorded_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "campaign_spend_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "campaign_import_batches" (
    "id" UUID NOT NULL,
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

-- CreateTable
CREATE TABLE "enquiry_assignments" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "enquiry_id" UUID NOT NULL,
    "counsellor_user_id" UUID NOT NULL,
    "assigned_by" UUID NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "reason" TEXT,
    "assigned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "unassigned_at" TIMESTAMP(3),

    CONSTRAINT "enquiry_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "enquiry_activities" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "enquiry_id" UUID NOT NULL,
    "actor_id" UUID NOT NULL,
    "activity_type" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "follow_up_at" TIMESTAMP(3),
    "visit_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "enquiry_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_controls" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grc_controls_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_control_tests" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "control_id" UUID NOT NULL,
    "tested_by" UUID NOT NULL,
    "reviewer_id" UUID,
    "result" TEXT NOT NULL DEFAULT 'PASS',
    "gap_notes" TEXT,
    "evidence_file_id" UUID,
    "evidence_ref" TEXT,
    "tested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grc_control_tests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_risks" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grc_risks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_obligations" (
    "id" UUID NOT NULL,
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

    CONSTRAINT "grc_obligations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_findings" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "grc_findings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "grc_exceptions" (
    "id" UUID NOT NULL,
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

    CONSTRAINT "grc_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_review_campaigns" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "scope_type" TEXT NOT NULL DEFAULT 'QUARTERLY',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "due_date" TIMESTAMP(3) NOT NULL,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "access_review_campaigns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "access_review_items" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "campaign_id" UUID NOT NULL,
    "subject_user_id" UUID NOT NULL,
    "role_code" TEXT NOT NULL,
    "snapshot_json" JSONB NOT NULL,
    "decision" TEXT NOT NULL DEFAULT 'PENDING',
    "rationale" TEXT,
    "reviewer_id" UUID,
    "decided_at" TIMESTAMP(3),

    CONSTRAINT "access_review_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "security_incidents" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "security_incidents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "patch_records" (
    "id" UUID NOT NULL,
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
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "patch_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_outbox" (
    "id" UUID NOT NULL,
    "institution_id" UUID NOT NULL,
    "event_id" TEXT NOT NULL,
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

-- CreateTable
CREATE TABLE "onboarding_progress" (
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
CREATE TABLE "user_invitations" (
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
CREATE TABLE "password_reset_tokens" (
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
CREATE TABLE "external_auth_links" (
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
CREATE TABLE "user_contact_profiles" (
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
CREATE TABLE "communication_templates" (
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
CREATE TABLE "communication_delivery_logs" (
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
CREATE TABLE "communication_budgets" (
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
CREATE TABLE "media_assets" (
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
CREATE TABLE "pdf_document_records" (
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
CREATE TABLE "accessibility_preferences" (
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
CREATE UNIQUE INDEX "institutions_code_key" ON "institutions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "platform_tenants_institution_id_key" ON "platform_tenants"("institution_id");

-- CreateIndex
CREATE INDEX "users_institution_id_idx" ON "users"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_institution_id_email_key" ON "users"("institution_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "users_institution_id_id_key" ON "users"("institution_id", "id");

-- CreateIndex
CREATE INDEX "roles_institution_id_idx" ON "roles"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "roles_institution_id_code_key" ON "roles"("institution_id", "code");

-- CreateIndex
CREATE INDEX "permissions_institution_id_idx" ON "permissions"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_institution_id_module_key_action_key" ON "permissions"("institution_id", "module_key", "action");

-- CreateIndex
CREATE INDEX "role_permissions_institution_id_idx" ON "role_permissions"("institution_id");

-- CreateIndex
CREATE INDEX "role_permissions_role_id_idx" ON "role_permissions"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "role_permissions_institution_id_role_id_permission_id_key" ON "role_permissions"("institution_id", "role_id", "permission_id");

-- CreateIndex
CREATE INDEX "user_roles_institution_id_idx" ON "user_roles"("institution_id");

-- CreateIndex
CREATE INDEX "user_roles_user_id_idx" ON "user_roles"("user_id");

-- CreateIndex
CREATE INDEX "user_roles_role_id_idx" ON "user_roles"("role_id");

-- CreateIndex
CREATE INDEX "user_scope_assignments_institution_id_idx" ON "user_scope_assignments"("institution_id");

-- CreateIndex
CREATE INDEX "user_scope_assignments_user_id_idx" ON "user_scope_assignments"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_scope_assignments_institution_id_user_id_role_code_sco_key" ON "user_scope_assignments"("institution_id", "user_id", "role_code", "scope", "target_id");

-- CreateIndex
CREATE INDEX "role_assignment_history_institution_id_idx" ON "role_assignment_history"("institution_id");

-- CreateIndex
CREATE INDEX "role_assignment_history_user_id_idx" ON "role_assignment_history"("user_id");

-- CreateIndex
CREATE INDEX "mfa_recovery_codes_institution_id_idx" ON "mfa_recovery_codes"("institution_id");

-- CreateIndex
CREATE INDEX "mfa_recovery_codes_user_id_idx" ON "mfa_recovery_codes"("user_id");

-- CreateIndex
CREATE INDEX "password_reset_requests_institution_id_idx" ON "password_reset_requests"("institution_id");

-- CreateIndex
CREATE INDEX "dpdp_consents_institution_id_idx" ON "dpdp_consents"("institution_id");

-- CreateIndex
CREATE INDEX "dpdp_consents_user_id_idx" ON "dpdp_consents"("user_id");

-- CreateIndex
CREATE INDEX "module_flags_institution_id_idx" ON "module_flags"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "module_flags_institution_id_module_key_key" ON "module_flags"("institution_id", "module_key");

-- CreateIndex
CREATE INDEX "sessions_institution_id_idx" ON "sessions"("institution_id");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "login_history_institution_id_idx" ON "login_history"("institution_id");

-- CreateIndex
CREATE INDEX "login_history_user_id_idx" ON "login_history"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_institution_id_idx" ON "audit_logs"("institution_id");

-- CreateIndex
CREATE INDEX "audit_logs_actor_id_idx" ON "audit_logs"("actor_id");

-- CreateIndex
CREATE INDEX "audit_logs_institution_id_created_at_idx" ON "audit_logs"("institution_id", "created_at");

-- CreateIndex
CREATE INDEX "audit_logs_institution_id_correlation_id_idx" ON "audit_logs"("institution_id", "correlation_id");

-- CreateIndex
CREATE INDEX "campuses_institution_id_idx" ON "campuses"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "campuses_institution_id_code_key" ON "campuses"("institution_id", "code");

-- CreateIndex
CREATE INDEX "departments_institution_id_idx" ON "departments"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "departments_institution_id_code_key" ON "departments"("institution_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "departments_institution_id_id_key" ON "departments"("institution_id", "id");

-- CreateIndex
CREATE INDEX "programmes_institution_id_idx" ON "programmes"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "programmes_institution_id_code_key" ON "programmes"("institution_id", "code");

-- CreateIndex
CREATE INDEX "courses_institution_id_idx" ON "courses"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "courses_institution_id_code_key" ON "courses"("institution_id", "code");

-- CreateIndex
CREATE INDEX "regulations_institution_id_idx" ON "regulations"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "regulations_institution_id_name_key" ON "regulations"("institution_id", "name");

-- CreateIndex
CREATE INDEX "academic_years_institution_id_idx" ON "academic_years"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_years_institution_id_name_key" ON "academic_years"("institution_id", "name");

-- CreateIndex
CREATE INDEX "semesters_institution_id_idx" ON "semesters"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "semesters_institution_id_academic_year_id_number_key" ON "semesters"("institution_id", "academic_year_id", "number");

-- CreateIndex
CREATE INDEX "batches_institution_id_idx" ON "batches"("institution_id");

-- CreateIndex
CREATE INDEX "sections_institution_id_idx" ON "sections"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "sections_institution_id_batch_id_name_key" ON "sections"("institution_id", "batch_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "sections_institution_id_id_key" ON "sections"("institution_id", "id");

-- CreateIndex
CREATE INDEX "subjects_institution_id_idx" ON "subjects"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_institution_id_code_key" ON "subjects"("institution_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_institution_id_id_key" ON "subjects"("institution_id", "id");

-- CreateIndex
CREATE INDEX "faculty_allocations_institution_id_idx" ON "faculty_allocations"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "faculty_allocations_institution_id_faculty_user_id_subject__key" ON "faculty_allocations"("institution_id", "faculty_user_id", "subject_id", "section_id");

-- CreateIndex
CREATE UNIQUE INDEX "faculty_profiles_user_id_key" ON "faculty_profiles"("user_id");

-- CreateIndex
CREATE INDEX "faculty_profiles_institution_id_idx" ON "faculty_profiles"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "faculty_profiles_institution_id_employee_code_key" ON "faculty_profiles"("institution_id", "employee_code");

-- CreateIndex
CREATE INDEX "students_institution_id_idx" ON "students"("institution_id");

-- CreateIndex
CREATE INDEX "students_section_id_idx" ON "students"("section_id");

-- CreateIndex
CREATE UNIQUE INDEX "students_institution_id_register_number_key" ON "students"("institution_id", "register_number");

-- CreateIndex
CREATE UNIQUE INDEX "students_institution_id_id_key" ON "students"("institution_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "student_profiles_user_id_key" ON "student_profiles"("user_id");

-- CreateIndex
CREATE INDEX "student_profiles_institution_id_idx" ON "student_profiles"("institution_id");

-- CreateIndex
CREATE INDEX "parents_institution_id_idx" ON "parents"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "parents_institution_id_user_id_key" ON "parents"("institution_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "parent_profiles_user_id_key" ON "parent_profiles"("user_id");

-- CreateIndex
CREATE INDEX "parent_profiles_institution_id_idx" ON "parent_profiles"("institution_id");

-- CreateIndex
CREATE INDEX "student_parents_institution_id_idx" ON "student_parents"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "student_parents_institution_id_parent_id_student_id_key" ON "student_parents"("institution_id", "parent_id", "student_id");

-- CreateIndex
CREATE INDEX "student_documents_institution_id_idx" ON "student_documents"("institution_id");

-- CreateIndex
CREATE INDEX "student_documents_student_id_idx" ON "student_documents"("student_id");

-- CreateIndex
CREATE INDEX "admission_enquiries_institution_id_idx" ON "admission_enquiries"("institution_id");

-- CreateIndex
CREATE INDEX "admission_enquiries_stage_idx" ON "admission_enquiries"("stage");

-- CreateIndex
CREATE INDEX "admission_enquiries_institution_id_counsellor_id_idx" ON "admission_enquiries"("institution_id", "counsellor_id");

-- CreateIndex
CREATE INDEX "admission_enquiries_institution_id_campaign_id_idx" ON "admission_enquiries"("institution_id", "campaign_id");

-- CreateIndex
CREATE INDEX "institutional_policies_institution_id_idx" ON "institutional_policies"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "institutional_policies_institution_id_policy_code_key" ON "institutional_policies"("institution_id", "policy_code");

-- CreateIndex
CREATE INDEX "policy_versions_institution_id_idx" ON "policy_versions"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "policy_versions_institution_id_policy_id_version_number_key" ON "policy_versions"("institution_id", "policy_id", "version_number");

-- CreateIndex
CREATE INDEX "policy_approvals_institution_id_idx" ON "policy_approvals"("institution_id");

-- CreateIndex
CREATE INDEX "approval_workflows_institution_id_idx" ON "approval_workflows"("institution_id");

-- CreateIndex
CREATE INDEX "approval_steps_institution_id_idx" ON "approval_steps"("institution_id");

-- CreateIndex
CREATE INDEX "timetable_entries_institution_id_idx" ON "timetable_entries"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "timetable_entries_institution_id_section_id_day_of_week_per_key" ON "timetable_entries"("institution_id", "section_id", "day_of_week", "period");

-- CreateIndex
CREATE INDEX "timetable_substitutions_institution_id_idx" ON "timetable_substitutions"("institution_id");

-- CreateIndex
CREATE INDEX "academic_holidays_institution_id_idx" ON "academic_holidays"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "academic_holidays_institution_id_date_key" ON "academic_holidays"("institution_id", "date");

-- CreateIndex
CREATE INDEX "attendance_devices_institution_id_idx" ON "attendance_devices"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_devices_institution_id_device_code_key" ON "attendance_devices"("institution_id", "device_code");

-- CreateIndex
CREATE INDEX "attendance_sessions_institution_id_idx" ON "attendance_sessions"("institution_id");

-- CreateIndex
CREATE INDEX "attendance_sessions_section_id_idx" ON "attendance_sessions"("section_id");

-- CreateIndex
CREATE INDEX "attendance_records_institution_id_idx" ON "attendance_records"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "attendance_records_institution_id_session_id_student_id_key" ON "attendance_records"("institution_id", "session_id", "student_id");

-- CreateIndex
CREATE INDEX "attendance_corrections_institution_id_idx" ON "attendance_corrections"("institution_id");

-- CreateIndex
CREATE INDEX "leave_requests_institution_id_idx" ON "leave_requests"("institution_id");

-- CreateIndex
CREATE INDEX "leave_requests_student_id_idx" ON "leave_requests"("student_id");

-- CreateIndex
CREATE INDEX "attendance_exemptions_institution_id_idx" ON "attendance_exemptions"("institution_id");

-- CreateIndex
CREATE INDEX "attendance_exemptions_student_id_idx" ON "attendance_exemptions"("student_id");

-- CreateIndex
CREATE INDEX "assessments_institution_id_idx" ON "assessments"("institution_id");

-- CreateIndex
CREATE INDEX "assessment_components_institution_id_idx" ON "assessment_components"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "assessment_components_institution_id_assessment_id_code_key" ON "assessment_components"("institution_id", "assessment_id", "code");

-- CreateIndex
CREATE INDEX "marks_institution_id_idx" ON "marks"("institution_id");

-- CreateIndex
CREATE INDEX "marks_student_id_idx" ON "marks"("student_id");

-- CreateIndex
CREATE UNIQUE INDEX "marks_institution_id_assessment_id_student_id_version_key" ON "marks"("institution_id", "assessment_id", "student_id", "version");

-- CreateIndex
CREATE INDEX "marks_templates_institution_id_idx" ON "marks_templates"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "marks_templates_institution_id_template_code_key" ON "marks_templates"("institution_id", "template_code");

-- CreateIndex
CREATE INDEX "marks_uploads_institution_id_idx" ON "marks_uploads"("institution_id");

-- CreateIndex
CREATE INDEX "marks_extractions_institution_id_idx" ON "marks_extractions"("institution_id");

-- CreateIndex
CREATE INDEX "marks_approvals_institution_id_idx" ON "marks_approvals"("institution_id");

-- CreateIndex
CREATE INDEX "semester_results_institution_id_idx" ON "semester_results"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "semester_results_institution_id_student_id_semester_no_vers_key" ON "semester_results"("institution_id", "student_id", "semester_no", "version");

-- CreateIndex
CREATE INDEX "result_subjects_institution_id_idx" ON "result_subjects"("institution_id");

-- CreateIndex
CREATE INDEX "fee_categories_institution_id_idx" ON "fee_categories"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "fee_categories_institution_id_code_key" ON "fee_categories"("institution_id", "code");

-- CreateIndex
CREATE INDEX "fee_structures_institution_id_idx" ON "fee_structures"("institution_id");

-- CreateIndex
CREATE INDEX "fee_invoices_institution_id_idx" ON "fee_invoices"("institution_id");

-- CreateIndex
CREATE INDEX "fee_invoices_student_id_idx" ON "fee_invoices"("student_id");

-- CreateIndex
CREATE INDEX "fee_transactions_institution_id_idx" ON "fee_transactions"("institution_id");

-- CreateIndex
CREATE INDEX "complaints_institution_id_idx" ON "complaints"("institution_id");

-- CreateIndex
CREATE INDEX "complaint_assignments_institution_id_idx" ON "complaint_assignments"("institution_id");

-- CreateIndex
CREATE INDEX "complaint_updates_institution_id_idx" ON "complaint_updates"("institution_id");

-- CreateIndex
CREATE INDEX "mess_menus_institution_id_idx" ON "mess_menus"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "mess_menus_institution_id_day_of_week_meal_type_key" ON "mess_menus"("institution_id", "day_of_week", "meal_type");

-- CreateIndex
CREATE INDEX "mess_feedback_institution_id_idx" ON "mess_feedback"("institution_id");

-- CreateIndex
CREATE INDEX "mess_inspections_institution_id_idx" ON "mess_inspections"("institution_id");

-- CreateIndex
CREATE INDEX "hostel_allocations_institution_id_idx" ON "hostel_allocations"("institution_id");

-- CreateIndex
CREATE INDEX "hostel_allocations_student_id_idx" ON "hostel_allocations"("student_id");

-- CreateIndex
CREATE INDEX "transport_routes_institution_id_idx" ON "transport_routes"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "transport_routes_institution_id_route_code_key" ON "transport_routes"("institution_id", "route_code");

-- CreateIndex
CREATE INDEX "library_books_institution_id_idx" ON "library_books"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "library_books_institution_id_isbn_key" ON "library_books"("institution_id", "isbn");

-- CreateIndex
CREATE INDEX "library_issues_institution_id_idx" ON "library_issues"("institution_id");

-- CreateIndex
CREATE INDEX "library_issues_student_id_idx" ON "library_issues"("student_id");

-- CreateIndex
CREATE INDEX "placement_drives_institution_id_idx" ON "placement_drives"("institution_id");

-- CreateIndex
CREATE INDEX "placement_registrations_institution_id_idx" ON "placement_registrations"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "placement_registrations_institution_id_drive_id_student_id_key" ON "placement_registrations"("institution_id", "drive_id", "student_id");

-- CreateIndex
CREATE INDEX "certificate_requests_institution_id_idx" ON "certificate_requests"("institution_id");

-- CreateIndex
CREATE INDEX "certificate_requests_student_id_idx" ON "certificate_requests"("student_id");

-- CreateIndex
CREATE INDEX "notifications_institution_id_idx" ON "notifications"("institution_id");

-- CreateIndex
CREATE INDEX "notifications_institution_id_user_id_read_archived_idx" ON "notifications"("institution_id", "user_id", "read", "archived");

-- CreateIndex
CREATE INDEX "notification_preferences_institution_id_idx" ON "notification_preferences"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "notification_preferences_institution_id_user_id_key" ON "notification_preferences"("institution_id", "user_id");

-- CreateIndex
CREATE INDEX "integration_configs_institution_id_idx" ON "integration_configs"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "integration_configs_institution_id_key_key" ON "integration_configs"("institution_id", "key");

-- CreateIndex
CREATE INDEX "stored_files_institution_id_idx" ON "stored_files"("institution_id");

-- CreateIndex
CREATE INDEX "stored_files_entity_type_entity_id_idx" ON "stored_files"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "change_requests_institution_id_idx" ON "change_requests"("institution_id");

-- CreateIndex
CREATE INDEX "change_requests_requester_id_idx" ON "change_requests"("requester_id");

-- CreateIndex
CREATE INDEX "change_requests_target_role_idx" ON "change_requests"("target_role");

-- CreateIndex
CREATE INDEX "custom_roles_institution_id_idx" ON "custom_roles"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_roles_institution_id_code_key" ON "custom_roles"("institution_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "custom_roles_institution_id_name_key" ON "custom_roles"("institution_id", "name");

-- CreateIndex
CREATE INDEX "custom_role_grants_institution_id_idx" ON "custom_role_grants"("institution_id");

-- CreateIndex
CREATE INDEX "custom_role_grants_custom_role_id_idx" ON "custom_role_grants"("custom_role_id");

-- CreateIndex
CREATE UNIQUE INDEX "custom_role_grants_institution_id_custom_role_id_revision_m_key" ON "custom_role_grants"("institution_id", "custom_role_id", "revision", "module_code");

-- CreateIndex
CREATE INDEX "policy_condition_rules_institution_id_idx" ON "policy_condition_rules"("institution_id");

-- CreateIndex
CREATE INDEX "policy_condition_rules_custom_role_id_idx" ON "policy_condition_rules"("custom_role_id");

-- CreateIndex
CREATE INDEX "policy_change_requests_institution_id_idx" ON "policy_change_requests"("institution_id");

-- CreateIndex
CREATE INDEX "policy_change_requests_custom_role_id_idx" ON "policy_change_requests"("custom_role_id");

-- CreateIndex
CREATE INDEX "custom_role_bindings_institution_id_idx" ON "custom_role_bindings"("institution_id");

-- CreateIndex
CREATE INDEX "custom_role_bindings_user_id_idx" ON "custom_role_bindings"("user_id");

-- CreateIndex
CREATE INDEX "custom_role_bindings_custom_role_id_idx" ON "custom_role_bindings"("custom_role_id");

-- CreateIndex
CREATE INDEX "marketing_campaigns_institution_id_idx" ON "marketing_campaigns"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "marketing_campaigns_institution_id_code_key" ON "marketing_campaigns"("institution_id", "code");

-- CreateIndex
CREATE INDEX "campaign_spend_entries_institution_id_idx" ON "campaign_spend_entries"("institution_id");

-- CreateIndex
CREATE INDEX "campaign_spend_entries_campaign_id_idx" ON "campaign_spend_entries"("campaign_id");

-- CreateIndex
CREATE INDEX "campaign_import_batches_institution_id_idx" ON "campaign_import_batches"("institution_id");

-- CreateIndex
CREATE INDEX "enquiry_assignments_institution_id_idx" ON "enquiry_assignments"("institution_id");

-- CreateIndex
CREATE INDEX "enquiry_assignments_enquiry_id_idx" ON "enquiry_assignments"("enquiry_id");

-- CreateIndex
CREATE INDEX "enquiry_assignments_institution_id_counsellor_user_id_activ_idx" ON "enquiry_assignments"("institution_id", "counsellor_user_id", "active");

-- CreateIndex
CREATE INDEX "enquiry_activities_institution_id_idx" ON "enquiry_activities"("institution_id");

-- CreateIndex
CREATE INDEX "enquiry_activities_enquiry_id_idx" ON "enquiry_activities"("enquiry_id");

-- CreateIndex
CREATE INDEX "grc_controls_institution_id_idx" ON "grc_controls"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "grc_controls_institution_id_code_key" ON "grc_controls"("institution_id", "code");

-- CreateIndex
CREATE INDEX "grc_control_tests_institution_id_idx" ON "grc_control_tests"("institution_id");

-- CreateIndex
CREATE INDEX "grc_control_tests_control_id_idx" ON "grc_control_tests"("control_id");

-- CreateIndex
CREATE INDEX "grc_risks_institution_id_idx" ON "grc_risks"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "grc_risks_institution_id_code_key" ON "grc_risks"("institution_id", "code");

-- CreateIndex
CREATE INDEX "grc_obligations_institution_id_idx" ON "grc_obligations"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "grc_obligations_institution_id_code_key" ON "grc_obligations"("institution_id", "code");

-- CreateIndex
CREATE INDEX "grc_findings_institution_id_idx" ON "grc_findings"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "grc_findings_institution_id_code_key" ON "grc_findings"("institution_id", "code");

-- CreateIndex
CREATE INDEX "grc_exceptions_institution_id_idx" ON "grc_exceptions"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "grc_exceptions_institution_id_code_key" ON "grc_exceptions"("institution_id", "code");

-- CreateIndex
CREATE INDEX "access_review_campaigns_institution_id_idx" ON "access_review_campaigns"("institution_id");

-- CreateIndex
CREATE INDEX "access_review_items_institution_id_idx" ON "access_review_items"("institution_id");

-- CreateIndex
CREATE INDEX "access_review_items_campaign_id_idx" ON "access_review_items"("campaign_id");

-- CreateIndex
CREATE INDEX "security_incidents_institution_id_idx" ON "security_incidents"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "security_incidents_institution_id_code_key" ON "security_incidents"("institution_id", "code");

-- CreateIndex
CREATE INDEX "patch_records_institution_id_idx" ON "patch_records"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "audit_outbox_event_id_key" ON "audit_outbox"("event_id");

-- CreateIndex
CREATE INDEX "audit_outbox_institution_id_idx" ON "audit_outbox"("institution_id");

-- CreateIndex
CREATE INDEX "audit_outbox_status_idx" ON "audit_outbox"("status");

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
CREATE INDEX "onboarding_progress_institution_id_idx" ON "onboarding_progress"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "onboarding_progress_institution_id_user_id_key" ON "onboarding_progress"("institution_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_token_hash_key" ON "user_invitations"("token_hash");

-- CreateIndex
CREATE INDEX "user_invitations_institution_id_email_idx" ON "user_invitations"("institution_id", "email");

-- CreateIndex
CREATE INDEX "user_invitations_institution_id_status_idx" ON "user_invitations"("institution_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");

-- CreateIndex
CREATE INDEX "password_reset_tokens_institution_id_user_id_idx" ON "password_reset_tokens"("institution_id", "user_id");

-- CreateIndex
CREATE INDEX "external_auth_links_institution_id_user_id_idx" ON "external_auth_links"("institution_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "external_auth_links_institution_id_provider_provider_subjec_key" ON "external_auth_links"("institution_id", "provider", "provider_subject");

-- CreateIndex
CREATE INDEX "user_contact_profiles_institution_id_idx" ON "user_contact_profiles"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "user_contact_profiles_institution_id_user_id_key" ON "user_contact_profiles"("institution_id", "user_id");

-- CreateIndex
CREATE INDEX "communication_templates_institution_id_idx" ON "communication_templates"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_templates_institution_id_code_key" ON "communication_templates"("institution_id", "code");

-- CreateIndex
CREATE INDEX "communication_delivery_logs_institution_id_status_created_a_idx" ON "communication_delivery_logs"("institution_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "communication_delivery_logs_institution_id_idempotency_key_key" ON "communication_delivery_logs"("institution_id", "idempotency_key");

-- CreateIndex
CREATE INDEX "communication_budgets_institution_id_idx" ON "communication_budgets"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "communication_budgets_institution_id_department_code_month__key" ON "communication_budgets"("institution_id", "department_code", "month_key");

-- CreateIndex
CREATE INDEX "media_assets_institution_id_entity_type_entity_id_idx" ON "media_assets"("institution_id", "entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "pdf_document_records_institution_id_reference_entity_id_idx" ON "pdf_document_records"("institution_id", "reference_entity_id");

-- CreateIndex
CREATE UNIQUE INDEX "pdf_document_records_institution_id_document_number_key" ON "pdf_document_records"("institution_id", "document_number");

-- CreateIndex
CREATE INDEX "accessibility_preferences_institution_id_idx" ON "accessibility_preferences"("institution_id");

-- CreateIndex
CREATE UNIQUE INDEX "accessibility_preferences_institution_id_user_id_key" ON "accessibility_preferences"("institution_id", "user_id");

-- AddForeignKey
ALTER TABLE "platform_tenants" ADD CONSTRAINT "platform_tenants_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_scope_assignments" ADD CONSTRAINT "user_scope_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mfa_recovery_codes" ADD CONSTRAINT "mfa_recovery_codes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dpdp_consents" ADD CONSTRAINT "dpdp_consents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "login_history" ADD CONSTRAINT "login_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_institution_id_fkey" FOREIGN KEY ("institution_id") REFERENCES "institutions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "departments" ADD CONSTRAINT "departments_campus_id_fkey" FOREIGN KEY ("campus_id") REFERENCES "campuses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "programmes" ADD CONSTRAINT "programmes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "semesters" ADD CONSTRAINT "semesters_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_regulation_id_fkey" FOREIGN KEY ("regulation_id") REFERENCES "regulations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sections" ADD CONSTRAINT "sections_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "subjects" ADD CONSTRAINT "subjects_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faculty_allocations" ADD CONSTRAINT "faculty_allocations_subject_id_fkey" FOREIGN KEY ("subject_id") REFERENCES "subjects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "faculty_profiles" ADD CONSTRAINT "faculty_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "students" ADD CONSTRAINT "students_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_profiles" ADD CONSTRAINT "student_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_profiles" ADD CONSTRAINT "parent_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "parents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_parents" ADD CONSTRAINT "student_parents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "student_documents" ADD CONSTRAINT "student_documents_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_versions" ADD CONSTRAINT "policy_versions_policy_id_fkey" FOREIGN KEY ("policy_id") REFERENCES "institutional_policies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_approvals" ADD CONSTRAINT "policy_approvals_policy_version_id_fkey" FOREIGN KEY ("policy_version_id") REFERENCES "policy_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "approval_steps" ADD CONSTRAINT "approval_steps_workflow_id_fkey" FOREIGN KEY ("workflow_id") REFERENCES "approval_workflows"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timetable_entries" ADD CONSTRAINT "timetable_entries_section_id_fkey" FOREIGN KEY ("section_id") REFERENCES "sections"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_records" ADD CONSTRAINT "attendance_records_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "attendance_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assessment_components" ADD CONSTRAINT "assessment_components_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marks" ADD CONSTRAINT "marks_assessment_id_fkey" FOREIGN KEY ("assessment_id") REFERENCES "assessments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marks_uploads" ADD CONSTRAINT "marks_uploads_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "marks_templates"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marks_extractions" ADD CONSTRAINT "marks_extractions_upload_id_fkey" FOREIGN KEY ("upload_id") REFERENCES "marks_uploads"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "marks_approvals" ADD CONSTRAINT "marks_approvals_extraction_id_fkey" FOREIGN KEY ("extraction_id") REFERENCES "marks_extractions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "result_subjects" ADD CONSTRAINT "result_subjects_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "semester_results"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_structures" ADD CONSTRAINT "fee_structures_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "fee_categories"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "fee_transactions" ADD CONSTRAINT "fee_transactions_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "fee_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_assignments" ADD CONSTRAINT "complaint_assignments_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_updates" ADD CONSTRAINT "complaint_updates_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_book_id_fkey" FOREIGN KEY ("book_id") REFERENCES "library_books"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "placement_registrations" ADD CONSTRAINT "placement_registrations_drive_id_fkey" FOREIGN KEY ("drive_id") REFERENCES "placement_drives"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_role_grants" ADD CONSTRAINT "custom_role_grants_custom_role_id_fkey" FOREIGN KEY ("custom_role_id") REFERENCES "custom_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_condition_rules" ADD CONSTRAINT "policy_condition_rules_custom_role_id_fkey" FOREIGN KEY ("custom_role_id") REFERENCES "custom_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "policy_change_requests" ADD CONSTRAINT "policy_change_requests_custom_role_id_fkey" FOREIGN KEY ("custom_role_id") REFERENCES "custom_roles"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "custom_role_bindings" ADD CONSTRAINT "custom_role_bindings_custom_role_id_fkey" FOREIGN KEY ("custom_role_id") REFERENCES "custom_roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "campaign_spend_entries" ADD CONSTRAINT "campaign_spend_entries_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "marketing_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_assignments" ADD CONSTRAINT "enquiry_assignments_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "admission_enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "enquiry_activities" ADD CONSTRAINT "enquiry_activities_enquiry_id_fkey" FOREIGN KEY ("enquiry_id") REFERENCES "admission_enquiries"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "grc_control_tests" ADD CONSTRAINT "grc_control_tests_control_id_fkey" FOREIGN KEY ("control_id") REFERENCES "grc_controls"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "access_review_items" ADD CONSTRAINT "access_review_items_campaign_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "access_review_campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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

