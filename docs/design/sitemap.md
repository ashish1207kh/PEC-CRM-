# CampusOne — Role Sitemaps & Navigation

## Navigation Architecture
- **Desktop (`1440px`)**: Collapsible left sidebar (240px expanded / 64px collapsed), top bar (global search, notifications, role switcher, theme toggle, profile), breadcrumbs, page title + 1 primary action.
- **Tablet (`768px`)**: Icon rail (64px) that expands on hover/click.
- **Mobile (`360px`)**: Top bar + sticky bottom nav (max 5 items) for **Student, Parent, Faculty, Mess Staff**; extra routes live under **More**. Other roles use a top-bar menu drawer.

---

## 1. Shared Routes (All Roles)
- `/login` — Sign in (`institutionCode`, email, password, TOTP)
- `/activate` — First-time account activation & password set
- `/forgot-password` — Request password reset from admin (no email available offline)
- `/profile` — Profile, change password, TOTP setup/verify/recovery codes, sessions, login history
- `/notifications` — In-app notification center
- `/search` — Role-scoped global search results
- `/help` — Role guide & campus CA certificate install guide
- `/privacy` — DPDP privacy notice, consent records & data correction request
- Error/System States: `/403`, `/404`, `/500`, `/maintenance`, `/offline`

## 2. Role-Specific Menus

### Super Admin
1. Dashboard (`/super-admin`) — Server health, storage, last backup, failed jobs
2. Institutions (`/super-admin/institutions`)
3. College Admins (`/super-admin/admins`)
4. Roles & Permissions (`/super-admin/permissions`)
5. Module Switches (`/super-admin/modules`) — Per-college/department flags
6. Security Policy (`/super-admin/security`)
7. Audit Log (`/super-admin/audit`)
8. Backups & Updates (`/super-admin/backups`) — Backup status, restore guide, update history

### College Admin
1. Dashboard (`/admin`)
2. College Profile (`/admin/college`) — Branding, logo, rules (attendance, grading, fees)
3. Academics Setup (`/admin/setup`) — Departments, courses, regulations, academic years, semesters, batches, sections, subjects, faculty allocation
4. People (`/admin/people`) — Students (list, profile, promote, transfer, discontinue), faculty/staff, parent linking, documents, import wizard
5. Accounts & Security (`/admin/users`) — User accounts, password resets
6. Announcements & Calendar (`/admin/calendar`)
7. Settings (`/admin/settings`)

### Management (Read-Only)
1. College Overview (`/management`)
2. Admissions Funnel & Sources (`/management/admissions`)
3. Attendance & Results by Dept (`/management/academics`)
4. Fee Collection & Dues (`/management/fees`)
5. Complaints Summary (`/management/complaints`)
6. Reports (`/management/reports`)

### Principal
1. Dashboard (`/principal`)
2. Department Comparison (`/principal/departments`)
3. Attendance Shortages (`/principal/shortages`)
4. Results & Arrears (`/principal/results`)
5. Approvals (`/principal/approvals`)
6. Escalated Complaints (`/principal/complaints`)
7. Announcements & Reports (`/principal/reports`)

### HOD
1. Dept Dashboard (`/hod`)
2. Faculty Workload & Allocation (`/hod/faculty`)
3. Timetable & Substitutions (`/hod/timetable`)
4. Attendance & Leave (`/hod/attendance`) — Overview, shortages, corrections, student/faculty leave approvals
5. Marks Approval Queue (`/hod/marks`)
6. Results & Student Profiles (`/hod/students`)
7. Complaints & Reports (`/hod/reports`)

### Faculty (Mobile bottom nav: Today, Classes, Attendance, Marks, More)
1. Today (`/faculty`) — Today's classes, pending attendance, pending marks
2. Timetable & Substitutions (`/faculty/timetable`)
3. My Classes & Students (`/faculty/classes`)
4. Attendance (`/faculty/attendance`) — Fast roll call, rotating QR, history & corrections
5. Marks & AI Review (`/faculty/marks`) — Assessments, marks grid, upload marks sheet, side-by-side AI review, submitted/returned
6. My Leave (`/faculty/leave`) *(under More)*

### Exam Cell
1. Dashboard (`/exam-cell`)
2. Assessment Schemes (`/exam-cell/schemes`)
3. Marks Verification & Publish (`/exam-cell/marks`) — Status by dept/subject, verify, publish, revisions
4. University Result Import (`/exam-cell/import`)
5. Grades, GPA/CGPA & Arrears (`/exam-cell/results`)
6. Printable Reports (`/exam-cell/reports`)

### Admission Staff
1. Dashboard (`/admissions`)
2. Pipeline (`/admissions/pipeline`) — Kanban + List view
3. Enquiries (`/admissions/enquiries`) — Capture, detail, timeline, notes, documents, duplicate check, convert to student
4. Follow-ups (`/admissions/followups`) — Today, overdue, upcoming, counsellor assignment
5. Reports (`/admissions/reports`) — Source & conversion reports

### Accounts Staff
1. Dashboard (`/accounts`)
2. Fee Structures & Concessions (`/accounts/structures`)
3. Invoices & Ledgers (`/accounts/invoices`)
4. Counter Payments & Receipts (`/accounts/payments`) — Cash/Cheque/DD/Ref, print receipt, cancellation
5. Dues & Day Close (`/accounts/day-close`) — Defaulters, daily collection, day close, reports

### Mess Staff (Mobile bottom nav: Menu, Ratings, Tickets, Tasks, More)
1. Today's Menu (`/mess`)
2. Weekly Menu Editor (`/mess/weekly`)
3. Meal Ratings & Comments (`/mess/ratings`)
4. Mess Tickets (`/mess/tickets`)
5. Assigned Tasks (`/mess/tasks`)

### Student (Mobile bottom nav: Home, Timetable, Attendance, Marks, More)
1. Home (`/student`)
2. Timetable & Calendar (`/student/timetable`)
3. Attendance (`/student/attendance`) — By subject, shortage warning, scan QR, correction request, leave apply
4. Marks & Results (`/student/results`) — Marks, GPA/CGPA, arrears
5. Fees, Docs, Complaints, Mess (`/student/services`) *(under More)*

### Parent (Mobile bottom nav: Overview, Attendance, Results, Fees, More)
1. Child Overview (`/parent`) — Child switcher + summary
2. Attendance (`/parent/attendance`) & Leave Status
3. Published Marks (`/parent/results`)
4. Fees & Receipts (`/parent/fees`)
5. Timetable, Notices, Complaints (`/parent/more`) *(under More)*
