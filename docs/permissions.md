# CampusOne — Role × Resource × Action × Data Scope Matrix

> **Deny by default.** Every endpoint requires explicit `@Roles(...)` + active role context from JWT. Dual-role users switch active role from the profile menu.

| Resource | Super Admin | College Admin | Management | Principal | HOD | Faculty | Exam Cell | Admission | Accounts | Mess | Student | Parent |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Institutions & Modules** | CRUD (All) | R (Own) | R (Own) | R (Own) | - | - | - | - | - | - | - | - |
| **Users & Resets** | CRUD (Admins) | CRUD (Own) | - | R (Own) | - | Self | Self | Self | Self | Self | Self | Self |
| **Academic Setup** | - | CRUD (Own) | R (Own) | R (Own) | CRUD (Dept) | R (Own) | R (Own) | R (Own) | - | - | R (Own) | - |
| **Students / Faculty / Parents** | - | CRUD (Own) | R (Own) | R (Own) | R (Dept) | R (Classes) | R (Own) | C/R (Own) | R (Own) | - | Self | Linked Child |
| **Admissions CRM** | - | CRUD (Own) | R (Own) | R (Own) | - | - | - | CRUD (Own) | - | - | - | - |
| **Timetable & Subs** | - | CRUD (Own) | R (Own) | R (Own) | CRUD (Dept) | R / SubReq | - | - | - | - | R (Section) | R (Child) |
| **Attendance & Leave** | - | CRUD (Own) | R (Own) | R (Own) | Approve (Dept) | Mark/QR (Class) | R (Own) | - | - | - | Scan/Req (Self) | R (Child) |
| **Marks & Grades** | - | R (Own) | R (Pub) | R (Own) | Approve (Dept) | Entry/Verify (Class) | Validate/Pub | - | - | - | R (Pub Self) | R (Pub Child) |
| **AI Marks Review** | - | R/Approve | - | R | Approve (Dept) | Upload/Approve | Upload/Approve | - | - | - | - | - |
| **Fees & Receipts** | - | R (Own) | R (Own) | Approve Cancel | - | - | - | - | CRUD (Own) | - | R (Self) | R (Child) |
| **Complaints** | - | CRUD (Own) | R (Own) | Escalate | Escalate (Dept) | C/R (Self) | C/R | C/R | C/R | R/Resolve (Mess) | C/R (Self) | C/R (Self) |
| **Mess Menu & Ratings** | - | CRUD (Own) | R (Own) | R (Own) | - | Rate | - | - | - | CRUD Menu | Rate | - |
| **Audit Logs & Backups** | R (Global) | R (Own) | - | R (Own) | - | - | - | - | - | - | - | - |
