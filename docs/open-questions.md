# CampusOne — Open Questions (Grouped by Owner)

> **Design-impacting questions (highlighted first):** We assumed defaults labeled `"Example, to be confirmed"` in the Stage A preview so design continues without waiting.

## A. Principal & Academic Council (Design-Impacting)
1. **Attendance & Shortage Rule**: Is the minimum threshold strictly 75%, and what is the exact condonation window (e.g., 65%–74%) and medical/ON-DUTY exemption cap?
2. **Department Pilot Scope**: Which single department (assumed: CSE) and which modules launch first in Pilot Phase?
3. **Promotion & Semester Rollover**: Can students with >N arrears promote to the next academic year, or follow Anna University standard promotion rules?
4. **Parent On-Campus Viewing**: Should parents authenticate with an OTP generated at the campus desk/kiosk or standard admin-issued credentials + TOTP? (Assumed: admin-issued credentials since SMS/email are disabled).

## B. Controller of Examinations (Exam Cell)
5. **Internal Mark Weightage**: Exact CIA-1, CIA-2, Model Exam, Assignment, and Lab split per subject type (Theory, Lab, Integrated)?
6. **Grading Scale & Passing Minimum**: Confirm Anna University R2021 10-point scale (`O` to `U`), minimum internal + end-sem passing scores, and re-evaluation/revision approval chain.
7. **Marks-Sheet Physical Template**: Provide 5–10 blank and filled sample printed/handwritten marks sheets to finalize the fixed QR template & digit-box grid.
8. **University Result Import Format**: Provide a sample Anna University result CSV/Excel/PDF export file.

## C. Admissions Officer
9. **CRM Pipeline Stages & Lead Sources**: Confirm exact stages (`New, Contacted, Visit, Applied, Admitted, Lost`), mandatory duplicate-check fields (phone vs email vs Aadhaar/application ID), and standard Lost reasons.
10. **Counseling / TNEA Quota Fields**: What quota/reservation fields (GQ, MQ, Lateral Entry, First Graduate) must capture during conversion to Student?

## D. Accounts Officer
11. **Fee Structure & Concessions**: Exact fee heads (Tuition, Exam, Hostel, Bus, Lab), scholarship/first-graduate concession rules, and late-fee fine policy?
12. **Receipt Cancellation & Day Close**: Who approves receipt cancellations (Accounts Head vs Principal) and what fields are required on the daily cash/cheque/DD close report?

## E. Campus IT & Facilities Admin
13. **Campus LAN Subnets & Reverse Proxy Domain**: Exact internal domain (e.g., `erp.prathyusha.local`) and Wi-Fi VLAN subnets allowed to access CampusOne.
14. **Second Building Backup Target**: Target host/NAS IP and storage path in Building 2 for encrypted daily pg_dump + MinIO backups.
15. **RFID & Biometric Hardware**: Which device vendor/model (e.g., eSSL, ZKTeco, Matrix) will be procured, and does it push HTTP webhooks or require local polling?
16. **Android Developer Console Registration**: Who will complete the college's D-U-N-S & Google ADC organization identity verification for 2027 non-Play APK distribution?

## F. Legal / DPDP Counsel
17. **Verifiable Parental Consent (Rule 10)**: Confirm acceptable verification method for under-18 students at admission (physical guardian ID verification logged by admission staff vs DigiLocker offline verification).
18. **Retention & Erasure Policy**: Confirm statutory retention periods for academic transcripts, fee ledgers, and CCTV/attendance logs vs DPDP 3-year inactivity erasure rules.
