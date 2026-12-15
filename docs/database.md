# CampusOne — Database Architecture & ER Diagram

> Every tenant-owned table includes `institution_id UUID NOT NULL` with foreign key, index, and PostgreSQL Row-Level Security (`FORCE ROW LEVEL SECURITY`) enforced via transaction-local `app.current_institution_id` under non-owner DB role `campusone_app`.

```mermaid
erDiagram
  institutions ||--o{ users : owns
  institutions ||--o{ module_flags : configures
  institutions ||--o{ departments : has
  departments ||--o{ courses : offers
  courses ||--o{ batches : groups
  regulations ||--o{ batches : governs
  batches ||--o{ sections : divides
  sections ||--o{ students : enrolls
  parents ||--o{ parent_students : links
  students ||--o{ parent_students : linked_to
  institutions ||--o{ admission_enquiries : tracks
  sections ||--o{ timetable_slots : schedules
  sections ||--o{ attendance_sessions : runs
  attendance_sessions ||--o{ attendance_records : captures
  subjects ||--o{ assessments : defines
  assessments ||--o{ mark_entries : versions
  assessments ||--o{ ai_marks_scans : scans
  students ||--o{ fee_invoices : bills
  fee_invoices ||--o{ fee_payments : settles
  users ||--o{ complaints : reports
  users ||--o{ mess_feedback : rates
  users ||--o{ dpdp_consents : records
```

## Table Summary (All UUID PKs, Tenant-Scoped)
1. **Core & Auth**: `institutions`, `users`, `sessions`, `login_history`, `password_reset_requests`, `dpdp_consents`, `audit_logs`, `module_flags`
2. **Academics & People**: `campuses`, `departments`, `courses`, `regulations`, `academic_years`, `semesters`, `batches`, `sections`, `subjects`, `faculty_allocations`, `students`, `parents`, `parent_students`, `student_documents`
3. **Admissions CRM**: `admission_enquiries`, `enquiry_followups`, `enquiry_notes`
4. **Timetable & Attendance**: `timetable_slots`, `substitutions`, `academic_holidays`, `attendance_sessions`, `attendance_records`, `attendance_corrections`, `leave_requests`
5. **Exams, Marks & AI**: `assessments`, `mark_entries` (versioned, immutable once `PUBLISHED`), `ai_marks_scans`, `grade_rules`, `university_results`
6. **Fees & Services**: `fee_structures`, `fee_concessions`, `fee_invoices`, `fee_payments`, `fee_cancellations`, `complaints`, `mess_menus`, `mess_feedback`, `notifications`, `announcements`
