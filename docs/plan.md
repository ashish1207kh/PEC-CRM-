# CampusOne — Master Plan (Stage A & Stage B)

## 1. Scope & Product
- **Product**: CampusOne — On-premises Multi-Tenant College ERP & Admissions CRM.
- **First Deployment**: Prathyusha Engineering College, Chennai (affiliated to Anna University). Institution name, logo, address, and rules are configurable settings.
- **Runtime Boundary**: 100% on-campus LAN / Wi-Fi servers (including parent access while on campus). Zero external APIs, cloud services, CDNs, online fonts, analytics, SMS, email, push, or online payment gateways.
- **Clients**: Responsive Web App (desktop 1440px, tablet 768px, mobile 360px — also serves iPhone users) + Capacitor-wrapped Android APK distributed via campus server.
- **Rollout**: Pilot in one department (e.g., CSE) via per-department module feature flags, then college-wide.
- **Localization & Formatting**: English UI (`apps/web/src/lib/i18n/en.ts`), `DD MMM YYYY` dates, `INR` with Indian digit grouping (`en-IN`), `Asia/Kolkata` timezone.

## 2. Key Design Assumptions (Pending Confirmation)
1. **Attendance Threshold**: 75% minimum (Anna University norm, *Example, to be confirmed*); 65%–74% medical condonation range; configurable per regulation.
2. **Internal Marks Split**: 40% internal (CIA + assignment) / 60% end-semester (*Example, to be confirmed*); configurable per assessment scheme.
3. **Grading Scale**: Anna University 10-point (`O=10, A+=9, A=8, B+=7, B=6, C=5, U=0`, *Example, to be confirmed*); configurable per regulation.
4. **Fee Payment Mode**: Counter-only (Cash, Cheque, DD, or external reference entry). No online gateway.
5. **Dual Roles**: Users holding multiple roles (e.g., HOD + Faculty) switch active role context from the top profile menu; permissions apply strictly to the active role.
6. **Campus Network Restriction**: Enforced at reverse proxy / LAN subnet + campus Wi-Fi ACL; app renders a dedicated "Not on campus network" guidance screen if API is unreachable off-campus.

## 3. Phases
- **Stage A (Current)**: Complete UX/UI design, documentation (`docs/`), and clickable Next.js/Tailwind design preview across all 12 roles with typed synthetic data. **Stop for approval.**
- **Stage B (Build — one phase at a time, UI to DB)**:
  - Phase 1: Foundation, design system, auth (Argon2id, httpOnly cookies, CSRF, TOTP MFA, recovery codes, activation, password reset, RLS)
  - Phase 2: Setup, people, CSV/Excel import wizard, parent linking
  - Phase 3: Admissions CRM (pipeline, follow-ups, duplicate check, convert to student)
  - Phase 4: Timetable (clash detection, substitutions), academic calendar, attendance (60-student <1m, QR, corrections, leave, RFID/biometric simulator)
  - Phase 5: Marks, multi-step approvals, versioning, Anna Univ grades/GPA/CGPA, university result import
  - Phase 6: AI marks reading (local FastAPI + OpenCV + PaddleOCR, side-by-side review, accuracy benchmarks)
  - Phase 7: Fees (counter payments, receipts, day close), complaints, mess, notifications, dashboards, CSV/PDF reports
  - Phase 8: Capacitor Android APK, security audit, load test, cross-building backup/restore drill, offline bundle & role guides

## 4. Key Risks & Mitigations
- **Android 2027 Sideloading Verification**: Unregistered APKs face install blocks globally in 2027. Mitigation: Register Prathyusha Engineering College via Android Developer Console & register package SHA-256; document CA cert install.
- **DPDP Act Under-18 Students**: 1st-year entrants are often 17. Mitigation: Verifiable parental consent records, zero behavioral tracking, retention rules flagged for legal counsel.
- **AI Marks Accuracy**: Handwritten digits vary. Mitigation: Human-in-the-loop side-by-side review mandatory; low-confidence cells sorted first; AI never writes directly to official marks.
- **Offline Campus Upgrades**: No internet in production. Mitigation: Versioned Docker image + npm/pip wheel offline tar bundle with SHA-256 checksums and DB migration rollback procedure.
