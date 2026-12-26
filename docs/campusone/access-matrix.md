# CampusOne — Normalized 30-Role × 80-Module Access Policy Matrix

Generated from Section 2C target policy and `policy.json`.
- **Roles:** 30
- **Modules:** 80 (`W01..W12`, `A01..A20`, `C01..C14`, `F01..F06`, `S01..S15`, `G01..G13`)
- **Actions per module:** 6 (`View, Add, Edit, Delete, Approve, Export`)
- **Total explicit decisions:** 14400 (**886 ALLOW**, **13514 DENY**)
- **Machine-readable fixtures:** `docs/campusone/policy-matrix.json`, `docs/campusone/policy-matrix.csv`, `packages/shared-types/src/policyCatalog.ts`

## Per-Role Allowance Counts
| # | Role Code | Portal Route | Granted Modules | Allowed Actions | Denied Actions |
|---|---|---|---|---:|---:|
| 01 | `PLATFORM_OWNER` | `/super-admin` | 6/80 | 9 | 471 |
| 02 | `INSTITUTION_SUPER_ADMIN` | `/college-admin` | 27/80 | 62 | 418 |
| 03 | `MANAGEMENT_ADMIN` | `/management` | 11/80 | 24 | 456 |
| 04 | `PRINCIPAL` | `/principal` | 27/80 | 53 | 427 |
| 05 | `VICE_PRINCIPAL` | `/vice-principal` | 9/80 | 19 | 461 |
| 06 | `DEAN` | `/dean` | 10/80 | 21 | 459 |
| 07 | `REGISTRAR` | `/registrar` | 15/80 | 41 | 439 |
| 08 | `ADMIN_OFFICER` | `/admin-officer` | 12/80 | 31 | 449 |
| 09 | `HOD` | `/hod` | 23/80 | 45 | 435 |
| 10 | `PROGRAMME_COORDINATOR` | `/programme-coordinator` | 15/80 | 27 | 453 |
| 11 | `FACULTY` | `/faculty` | 21/80 | 41 | 439 |
| 12 | `CLASS_ADVISOR` | `/class-advisor` | 14/80 | 24 | 456 |
| 13 | `EXAM_CONTROLLER` | `/exam-controller` | 10/80 | 24 | 456 |
| 14 | `EXAM_CELL_STAFF` | `/exam-cell` | 11/80 | 24 | 456 |
| 15 | `ADMISSION_OFFICER` | `/admissions-crm` | 18/80 | 42 | 438 |
| 16 | `ACCOUNTS_MANAGER` | `/accounts-manager` | 11/80 | 27 | 453 |
| 17 | `ACCOUNTS_STAFF` | `/accounts` | 11/80 | 21 | 459 |
| 18 | `LIBRARIAN` | `/librarian` | 8/80 | 21 | 459 |
| 19 | `HOSTEL_WARDEN` | `/hostel-warden` | 8/80 | 20 | 460 |
| 20 | `TRANSPORT_MANAGER` | `/transport-manager` | 8/80 | 20 | 460 |
| 21 | `MESS_MANAGER` | `/mess` | 8/80 | 20 | 460 |
| 22 | `PLACEMENT_OFFICER` | `/placement-officer` | 9/80 | 25 | 455 |
| 23 | `IT_ADMINISTRATOR` | `/it-admin` | 14/80 | 33 | 447 |
| 24 | `GRIEVANCE_OFFICER` | `/grievance-officer` | 7/80 | 16 | 464 |
| 25 | `INTERNAL_AUDITOR` | `/internal-auditor` | 31/80 | 40 | 440 |
| 26 | `ATTENDANCE_OPERATOR` | `/attendance-operator` | 9/80 | 21 | 459 |
| 27 | `STUDENT` | `/student` | 30/80 | 55 | 425 |
| 28 | `PARENT` | `/parent` | 17/80 | 27 | 453 |
| 29 | `DIGITAL_MARKETING` | `/digital-marketing` | 10/80 | 24 | 456 |
| 30 | `ADMISSION_COUNSELLOR` | `/admission-counsellor` | 13/80 | 29 | 451 |
