# CampusOne 30-Role Workspace Coverage

All 30 roles share backend-enforced RBAC/ABAC, institution isolation, multi-role workspace switcher, CampChamp live retrieval, profile/MFA, help, notifications, and search:

| # | Role Code | Display Name | Scope Model | Web Dashboard & Modules | Mobile Workspace | Status |
|---|---|---|---|---|---|---|
| 01 | `PLATFORM_OWNER` | Platform Owner | `PLATFORM` | Tenants, modules, audit, telemetry (zero student PII; IT_SUPPORT blocked) | Home + CampChamp | `[D]` |
| 02 | `INSTITUTION_SUPER_ADMIN` | College Super Admin | `INSTITUTION` | 30-role RBAC/ABAC, custom roles, setup, GRC, storage, recovery evidence | Home + CampChamp | `[D]` |
| 03 | `MANAGEMENT_ADMIN` | Management | `INSTITUTION` | Executive KPIs, fee summary, CRM funnel, GRC summary | Home + CampChamp | `[D]` |
| 04 | `PRINCIPAL` | Principal | `INSTITUTION` | Policies, mark/ticket/workflow approvals, escalations, results | Home + CampChamp | `[D]` |
| 05 | `VICE_PRINCIPAL` | Vice Principal | `INSTITUTION` | Academic schedules, grievances, hostel/discipline reviews | Home + CampChamp | `[D]` |
| 06 | `DEAN` | Dean | `PROGRAMME` | R2024 regulations, curriculum, programme marks/policies | Home + CampChamp | `[D]` |
| 07 | `REGISTRAR` | Registrar | `INSTITUTION` | Enrolment, certificates, parent linking, section transfers | Home + CampChamp | `[D]` |
| 08 | `ADMIN_OFFICER` | Admin Officer | `INSTITUTION` | Institutional setup, website items, announcements, student roster | Home + CampChamp | `[D]` |
| 09 | `HOD` | Head of Department | `DEPARTMENT` | Dept workload, clash-free timetable, substitutions, mark approval, mentoring | Home + CampChamp | `[D]` |
| 10 | `PROGRAMME_COORDINATOR` | Programme Coordinator | `PROGRAMME` | Programme subjects, credits, timetable schedules | Home + CampChamp | `[D]` |
| 11 | `FACULTY` | Faculty | `SUBJECT` | <1m roll call, rotating QR, manual/AI marks, learning items, submissions review | Home + Marks + Camera OCR + CampChamp | `[T]` |
| 12 | `CLASS_ADVISOR` | Class Advisor | `SECTION` | Assigned section attendance shortages, DCC counseling & mentoring logs | Home + CampChamp | `[D]` |
| 13 | `EXAM_CONTROLLER` | Controller of Examinations | `INSTITUTION` | Box-Cox/Fixed grading, versioned result publication & reopen | Home + Marks + CampChamp | `[T]` |
| 14 | `EXAM_CELL_STAFF` | Exam Cell Staff | `INSTITUTION` | Assessment validation, AI scan review, result preparation | Home + Marks + CampChamp | `[T]` |
| 15 | `ADMISSION_OFFICER` | Admission Officer | `INSTITUTION` | CRM pipeline, counsellor assignment, C14 imports/exports, 1-click convert | Home + CRM + CampChamp | `[T]` |
| 16 | `ACCOUNTS_MANAGER` | Accounts Manager | `INSTITUTION` | Fee structures, invoice issuance, receipt cancellations, reconciliation | Home + Fees + CampChamp | `[D]` |
| 17 | `ACCOUNTS_STAFF` | Accounts Staff | `INSTITUTION` | Student dues lookup, counter Cash/Cheque/DD collection, receipts | Home + Fees + CampChamp | `[D]` |
| 18 | `LIBRARIAN` | Librarian | `INSTITUTION` | Catalog, create book, atomic issue/return, renew, overdue fines, S01 access | Home + Ops + CampChamp | `[T]` |
| 19 | `HOSTEL_WARDEN` | Hostel Warden | `INSTITUTION` | Hostel allocation, room transfer, vacate, hostel complaints, S01 access | Home + Ops + CampChamp | `[T]` |
| 20 | `TRANSPORT_MANAGER` | Transport Manager | `INSTITUTION` | Bus routes, vehicle capacity, student transport allocation, S01 access | Home + Ops + CampChamp | `[T]` |
| 21 | `MESS_MANAGER` | Mess Manager | `INSTITUTION` | Weekly mess menus, hygiene inspections, meal ratings & feedback | Home + Ops + CampChamp | `[D]` |
| 22 | `PLACEMENT_OFFICER` | Placement Officer | `INSTITUTION` | Companies, drives, CGPA/arrear eligibility check, shortlist/offer tracking | Home + Ops + CampChamp | `[T]` |
| 23 | `IT_ADMINISTRATOR` | IT Administrator | `INSTITUTION` | Telemetry, devices, storage, IT tickets (no approve/reject), reset requests | Home + Tickets + CampChamp | `[T]` |
| 24 | `GRIEVANCE_OFFICER` | Grievance Officer | `ASSIGNED_CASES` | Confidential grievance investigation, updates, escalations & resolution | Home + Tickets + CampChamp | `[D]` |
| 25 | `INTERNAL_AUDITOR` | Internal Auditor | `AUDIT_MANDATE` | Strictly read-only audit search, GRC, RBAC history & evidence export | Home (Read-Only) + CampChamp | `[T]` |
| 26 | `ATTENDANCE_OPERATOR` | Attendance Operator | `INSTITUTION` | RFID/biometric device sync, zero raw biometric storage | Home + CampChamp | `[D]` |
| 27 | `STUDENT` | Student | `INDIVIDUAL` | Attendance %, QR scan, assignments/submissions, published marks, fees, services | Home + Att + Marks + Fees + CampChamp | `[T]` |
| 28 | `PARENT` | Parent | `LINKED_INDIVIDUAL` | Verified child attendance, published results, mentoring notes, fee receipts | Home + Att + Marks + Fees + CampChamp | `[D]` |
| 29 | `DIGITAL_MARKETING` | Digital Marketing | `DELEGATED_UNIT` | Campaigns, spend (paise), channel integrations, suppressed aggregate funnel | Home + CRM + CampChamp | `[T]` |
| 30 | `ADMISSION_COUNSELLOR` | Admission Counsellor | `ASSIGNED_LEAD` | Assigned leads, call/visit/follow-up logs, opt-out suppression, handoff | Home + CRM + CampChamp | `[T]` |
