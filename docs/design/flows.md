# CampusOne — End-to-End User Flows (Section 6)

## 1. Account Activation & TOTP MFA
```mermaid
flowchart LR
  A["Admin creates account"] --> B["SHR-02 Activate Page"]
  B --> C{"Valid token & DPDP consent?"}
  C -- No --> D["Error: Invalid/Expired token"]
  C -- Yes --> E["Set Argon2id password"]
  E --> F{"Privileged role?"}
  F -- Yes --> G["SHR-04 TOTP Setup + Recovery Codes"]
  G --> H["Notify: Account active & MFA bound"]
  F -- No --> H
```

## 2. Enquiry → Admitted Student → Parent Linked
```mermaid
flowchart LR
  A["ADR-02 Enquiry Capture"] --> B{"Duplicate Phone/Email?"}
  B -- Yes --> C["Show warning + merge/link"]
  B -- No --> D["Pipeline: New > Contacted > Visit > Applied"]
  D --> E["Convert to Student (Zero retyping)"]
  E --> F["Atomic Tx: Create User + Student + Link Parent + Audit"]
  F --> G["Notify: Admission Staff & Admin"]
```

## 3. Bulk Student Import with Row Errors
```mermaid
flowchart LR
  A["ADM-05 Upload CSV/XLSX"] --> B["Map Columns & Preview"]
  B --> C{"Validation Errors?"}
  C -- Partial --> D["Show row-level error CSV + valid count"]
  D --> E["Confirm import valid rows only"]
  C -- All Valid --> E
  E --> F["Commit + Audit + Notify Admin"]
```

## 4. Timetable with Clash Detection & Substitution
```mermaid
flowchart LR
  A["HOD-03 Assign Slot (Day, Period, Room, Faculty)"] --> B{"Room or Faculty Clash?"}
  B -- Yes --> C["Inline Error: Conflict with Section X"]
  B -- No --> D["Save TimetableSlot"]
  D --> E["FAC-02 Request Substitution"]
  E --> F["HOD Approves Sub -> Notify both Faculty & Students"]
```

## 5. Attendance (Manual, QR, Correction, Leave)
```mermaid
flowchart LR
  A["FAC-04 Open Session (All Present Default)"] --> B{"Mode?"}
  B -- Manual --> C["Tap Absentees -> Save (<60s)"]
  B -- QR --> D["Project 30s Rotating QR -> STU-03 Scan"]
  D --> E{"Valid QR + Same Section + Not Duplicate + Active Class?"}
  E -- No --> F["Reject + Explain reason"]
  E -- Yes --> G["Save Record (Auto-LEAVE if approved leave)"]
  C --> H["Student/Faculty requests correction -> HOD Approves -> Audit + Notify"]
```

## 6. Marks Entry → Approval → Publishing → Revision
```mermaid
flowchart LR
  A["FAC-05 Enter Grid (Draft)"] --> B["Faculty Verify -> HOD-06 Review"]
  HOD_Decision{"HOD Approves?"}
  B --> HOD_Decision
  HOD_Decision -- Return --> A1["Returned with reason -> Notify Faculty"]
  HOD_Decision -- Approve --> C["EXM-03 Exam Cell Validate & Publish"]
  C --> D["Locked (Version N) -> Notify Students & Parents"]
  D --> E["Revision with reason -> Creates Version N+1 (Never overwrites)"]
```

## 7. AI Marks Sheet Processing & Failure Path
```mermaid
flowchart LR
  A["FAC-06 Upload Scan"] --> B["BullMQ -> Local FastAPI (OpenCV Deskew + PaddleOCR)"]
  B --> C{"QR Template Readable?"}
  C -- No --> D["Mark UNREADABLE -> Notify Faculty for manual entry"]
  C -- Yes --> E["Side-by-Side Viewer (Low confidence sorted first)"]
  E --> F{"Human Approves?"}
  F -- Reject --> A
  F -- Approve --> G["Write to DRAFT MarkEntry + AuditLog"]
```

## 8. Fee Invoice → Counter Payment → Receipt → Cancellation
```mermaid
flowchart LR
  A["ACC-02 Generate Invoice"] --> B["ACC-04 Counter Payment (Cash/Cheque/DD/Ref)"]
  B --> C["Generate Receipt + AuditLog + Notify Student/Parent"]
  C --> D{"Receipt Cancellation Needed?"}
  D -- Yes --> E["Request Cancellation -> Principal/Accounts Head Approves -> Reopen Dues"]
```

## 9. Complaint Lifecycle & Escalation
```mermaid
flowchart LR
  A["STU/PAR Raise Ticket"] --> B["Auto-route to Dept/Mess/Admin"]
  B --> C{"SLA Breached or Unresolved?"}
  C -- Yes --> D["Escalate to HOD/Principal -> Notify Escalation"]
  C -- No --> E["Resolve -> Reporter Can Reopen within 7 days"]
```

## 10. Semester Rollover & Student Promotion
```mermaid
flowchart LR
  A["ADM-04 Select Batch/Section"] --> B["Evaluate Configurable Promotion Rule"]
  B --> C["Preview Eligible vs Detained"]
  C --> D["Confirm Rollover -> Update Active Semester/Section + Audit + Notify"]
```
