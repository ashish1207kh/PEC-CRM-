import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  PermissionAction,
  Role,
  ROLE_DISPLAY_NAMES,
  ROLE_PROFILES,
} from '@campusone/shared-types';

const SIGNING_SECRET =
  process.env.JWT_ACCESS_SECRET ||
  process.env.VERCEL_PROJECT_PRODUCTION_URL ||
  'campusone-pec-r2024-vercel-session-secret-v1';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'text/csv',
  'text/plain',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.csv',
  '.txt',
  '.xls',
  '.xlsx',
]);

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const TMP_VAULT_ROOT = '/tmp/campusone_vault';

export interface SessionPayload {
  sub: string;
  institutionId: string;
  role: Role;
  availableRoles: Role[];
  sessionId: string;
  email: string;
  fullName: string;
  exp: number;
}

interface UserRecord {
  id: string;
  institutionId: string;
  email: string;
  fullName: string;
  password: string;
  role: Role;
  secondaryRoles: Role[];
  isActive: boolean;
  activationToken?: string | null;
  mfaEnabled: boolean;
}

interface EnquiryRecord {
  id: string;
  institutionId: string;
  applicantName: string;
  email: string;
  phone: string;
  source: string;
  quota: string;
  courseInterest: string;
  cutoffScore: number | null;
  twelfthPct: number | null;
  tneaRegNo: string | null;
  city: string | null;
  documentFileId: string | null;
  stage: 'NEW' | 'CONTACTED' | 'VISIT' | 'APPLIED' | 'ADMITTED' | 'LOST';
  notes: string | null;
  lostReason: string | null;
  convertedStudent: string | null;
  createdAt: string;
}

interface StoredFileMeta {
  id: string;
  institutionId: string;
  uploadedById: string;
  uploadedByName: string;
  entityType: string;
  entityId: string;
  category: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  createdAt: string;
  contentBase64: string;
}

interface ChangeRequestRecord {
  id: string;
  institutionId: string;
  requesterId: string;
  requesterRole: Role;
  targetRole: Role;
  requestType: string;
  targetEntity: string;
  targetEntityId: string | null;
  title: string;
  description: string;
  proposedPatchJson: Record<string, unknown> | null;
  attachmentFileId: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerId: string | null;
  reviewerRemarks: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

interface StoreState {
  institutions: Array<{
    id: string;
    code: string;
    name: string;
    tneaCode: string;
    subtitle: string;
    accreditation: string;
    address: string;
    phone: string;
    email: string;
    website: string;
    isActive: boolean;
  }>;
  departments: Array<{ id: string; code: string; name: string }>;
  programmes: Array<{ id: string; code: string; name: string; degreeLevel: string }>;
  courses: Array<{ id: string; code: string; name: string; durationYears: number }>;
  sections: Array<{ id: string; name: string; batch: { course: { name: string } } }>;
  subjects: Array<{ id: string; code: string; name: string; credits: number }>;
  users: UserRecord[];
  students: Array<{
    id: string;
    institutionId: string;
    userId: string | null;
    registerNumber: string;
    fullName: string;
    email: string;
    phone: string | null;
    sectionId: string;
    status: string;
    section: { id: string; name: string };
  }>;
  parentLinks: Array<{ parentUserId: string; studentId: string; relationship: string; verified: boolean }>;
  enquiries: EnquiryRecord[];
  files: StoredFileMeta[];
  requests: ChangeRequestRecord[];
  ticketSetup: {
    autoEscalateAfterHours: number;
    allowStudentTickets: boolean;
    allowParentTickets: boolean;
    categories: Array<{
      code: string;
      label: string;
      targetRole: Role;
      slaHours: number;
      defaultPriority: 'NORMAL' | 'HIGH' | 'URGENT';
      requireProof: boolean;
      escalationRole: Role;
    }>;
  };
  sessions: Array<{ id: string; userId?: string; studentId?: string; sectionId: string; state: string; qrToken: string; scheduledAt: string }>;
  assessments: Array<{
    id: string;
    name: string;
    courseType: string;
    maxMarks: number;
    weightage: number;
    marks: Array<{ id: string; studentId: string; camScore: number; eseScore: number; score: number; state: string; version: number }>;
  }>;
  aiScans: Array<{
    id: string;
    fileName: string;
    templateId: string;
    status: string;
    extractions: Array<{
      avgConfidence: number;
      modelVersion: string;
      extractedJson: { predictions: Array<{ register_number: string; score: number; confidence: number; needs_review: boolean }> };
    }>;
  }>;
  invoices: Array<{ id: string; studentId: string; title: string; amountPaise: number; paidPaise: number; status: string; receiptNo?: string }>;
  complaints: Array<{ id: string; reporterId: string; category: string; description: string; status: string; escalated: boolean; createdAt: string }>;
  messFeedback: Array<{ id: string; mealType: string; rating: number; comment: string; createdAt: string }>;
  notifications: Array<{ id: string; userId: string; title: string; body: string; read: boolean; createdAt: string }>;
  auditLogs: Array<{ id: string; actorId: string; action: string; entity: string; entityId: string; createdAt: string }>;
  policies: Array<{
    id: string;
    policyCode: string;
    category: string;
    title: string;
    officialSource: string;
    status: string;
    versions: Array<{ id: string; versionNumber: number; rulesJson: Record<string, unknown>; status: string }>;
  }>;
  modules: Array<{ id: string; moduleKey: string; enabled: boolean }>;
  delegations: Array<{ id: string; isDelegated: boolean; expiresAt: string | null; revokedAt: string | null; user: { fullName: string; email: string }; role: { code: string } }>;
  resetRequests: Array<{ id: string; email: string; reason: string; status: string; createdAt: string }>;
  transportRoutes: Array<{ id: string; routeCode: string; origin: string; vehicleNo: string; capacity: number }>;
  placementDrives: Array<{ id: string; companyName: string; roleTitle: string; minCgpa: number; maxArrears: number; driveDate: string }>;
  libraryBooks: Array<{ id: string; isbn: string; title: string; author: string; totalCopies: number; availCopies: number }>;
  hostelAllocations: Array<{ id: string; block: string; roomNo: string; studentName: string; status: string }>;
  certificates: Array<{ id: string; type: string; studentName: string; registerNumber: string; status: string }>;
  devices: Array<{ id: string; deviceCode: string; deviceType: string; location: string; status: string }>;
}

const PEC_ID = '11111111-1111-4111-8111-111111111101';
const TECH_ID = '22222222-2222-4222-8222-222222222202';
const SEC_CSE_A_ID = '33333333-3333-4333-8333-333333333301';

const USER_NAMES_MAP: Record<Role, { prefix: string; name: string; secondary?: Role[] }> = {
  [Role.PLATFORM_OWNER]: { prefix: 'superadmin', name: 'Platform Owner (SaaS)' },
  [Role.INSTITUTION_SUPER_ADMIN]: { prefix: 'admin', name: 'Dr. Kavitha Raman (College Super Admin)' },
  [Role.MANAGEMENT_ADMIN]: { prefix: 'management', name: 'Shri P. Raja Rao (Management)' },
  [Role.PRINCIPAL]: { prefix: 'principal', name: 'Dr. P.L.N. Ramesh (Principal)' },
  [Role.VICE_PRINCIPAL]: { prefix: 'vp', name: 'Dr. S. Padmapriya (Vice Principal)' },
  [Role.DEAN]: { prefix: 'dean', name: 'Dr. M. Thiyagarajan (Dean Academics)' },
  [Role.REGISTRAR]: { prefix: 'registrar', name: 'Prof. R. Subramanian (Registrar)' },
  [Role.ADMIN_OFFICER]: { prefix: 'adminofficer', name: 'K. Muruganandam (Admin Officer)' },
  [Role.HOD]: { prefix: 'hod', name: 'Dr. Meenakshi S (HOD CSE)', secondary: [Role.FACULTY] },
  [Role.PROGRAMME_COORDINATOR]: { prefix: 'progcoord', name: 'Dr. V. Malathi (Programme Coordinator)' },
  [Role.FACULTY]: { prefix: 'faculty', name: 'Prof. Arvind Kumar (Faculty)' },
  [Role.CLASS_ADVISOR]: { prefix: 'advisor', name: 'Prof. Deepa Lakshmi (Class Advisor CSE-A)' },
  [Role.EXAM_CONTROLLER]: { prefix: 'coe', name: 'Dr. R. Balasubramanian (COE)' },
  [Role.EXAM_CELL_STAFF]: { prefix: 'exam', name: 'S. Kartikeyan (Exam Cell Staff)' },
  [Role.ADMISSION_OFFICER]: { prefix: 'admissions', name: 'Priya Nair (Admission Officer)' },
  [Role.ACCOUNTS_MANAGER]: { prefix: 'accountsmanager', name: 'L. Narayanan (Accounts Manager)' },
  [Role.ACCOUNTS_STAFF]: { prefix: 'accounts', name: 'S. Venkat (Accounts Staff)' },
  [Role.LIBRARIAN]: { prefix: 'librarian', name: 'G. Annapoorani (Librarian)' },
  [Role.HOSTEL_WARDEN]: { prefix: 'warden', name: 'T. Senthilkumar (Hostel Warden)' },
  [Role.TRANSPORT_MANAGER]: { prefix: 'transport', name: 'R. Manikandan (Transport Manager)' },
  [Role.MESS_MANAGER]: { prefix: 'mess', name: 'M. Selvam (Mess Manager)' },
  [Role.PLACEMENT_OFFICER]: { prefix: 'placement', name: 'V. Karthik (Placement Officer)' },
  [Role.IT_ADMINISTRATOR]: { prefix: 'itadmin', name: 'D. Praveen (IT Administrator)' },
  [Role.GRIEVANCE_OFFICER]: { prefix: 'grievance', name: 'Dr. K. Anitha (Grievance Officer)' },
  [Role.INTERNAL_AUDITOR]: { prefix: 'auditor', name: 'CA R. Srinivasan (Internal Auditor)' },
  [Role.ATTENDANCE_OPERATOR]: { prefix: 'attoperator', name: 'B. Vignesh (Attendance Operator)' },
  [Role.STUDENT]: { prefix: 'student', name: 'Aarav Krishnan (Student)' },
  [Role.PARENT]: { prefix: 'parent', name: 'Krishnan V (Parent)' },
};

function buildInitialStore(): StoreState {
  const users: UserRecord[] = (Object.values(Role) as Role[]).map((role, idx) => {
    const meta = USER_NAMES_MAP[role];
    return {
      id: `usr-pec-${String(idx + 1).padStart(2, '0')}`,
      institutionId: PEC_ID,
      email: `${meta.prefix}@prathyusha.edu`,
      fullName: meta.name,
      password: 'CampusOne@123',
      role,
      secondaryRoles: meta.secondary ?? [],
      isActive: true,
      mfaEnabled: false,
    };
  });

  users.push({
    id: 'usr-pec-pending',
    institutionId: PEC_ID,
    email: 'pending@prathyusha.edu',
    fullName: 'New Joinee (Pending Activation)',
    password: 'CampusOne@123',
    role: Role.FACULTY,
    secondaryRoles: [],
    isActive: false,
    activationToken: 'ACTIVATE-PEC-01',
    mfaEnabled: false,
  });

  users.push({
    id: 'usr-tech-admin',
    institutionId: TECH_ID,
    email: 'admin@tech02.edu',
    fullName: 'Tech Institute Admin',
    password: 'CampusOne@123',
    role: Role.INSTITUTION_SUPER_ADMIN,
    secondaryRoles: [],
    isActive: true,
    mfaEnabled: false,
  });

  const studentUser = users.find((u) => u.role === Role.STUDENT)!;
  const parentUser = users.find((u) => u.role === Role.PARENT)!;
  const facultyUser = users.find((u) => u.role === Role.FACULTY)!;

  const sampleNames = [
    'Aarav Krishnan',
    'Divya Ramesh',
    'Karthik Subramanian',
    'Sneha Murugan',
    'Vigneshwaran S',
    'Harini Natarajan',
    'Pranav Sundaram',
    'Keerthana Devi',
    'Arjun Balaji',
    'Meenakshi Sundaram',
    'Santhosh Kumar',
    'Lakshmi Priya',
  ];

  const students = sampleNames.map((fullName, i) => {
    const reg = `1114231040${String(i + 1).padStart(2, '0')}`;
    return {
      id: `stu-${i + 1}`,
      institutionId: PEC_ID,
      userId: i === 0 ? studentUser.id : null,
      registerNumber: reg,
      fullName,
      email: i === 0 ? 'student@prathyusha.edu' : `student${i + 1}@prathyusha.edu`,
      phone: `+91-9840011${String(i + 1).padStart(3, '0')}`,
      sectionId: SEC_CSE_A_ID,
      status: 'ACTIVE',
      section: { id: SEC_CSE_A_ID, name: 'CSE-A' },
    };
  });

  const sampleDoc1 = Buffer.from(
    'Prathyusha Engineering College (Autonomous) - TNEA Counselling Code 1110 - Academic Regulations R2024 V2.0 Overview.',
    'utf8',
  ).toString('base64');
  const sampleDoc2 = Buffer.from(
    'Applicant Academic Proof Record: Divya Ramesh | Cutoff: 189.5 / 200 | 12th Marks: 95.4% | Quota: TNEA Counselling.',
    'utf8',
  ).toString('base64');

  return {
    institutions: [
      {
        id: PEC_ID,
        code: 'PEC01',
        name: 'Prathyusha Engineering College, Chennai',
        tneaCode: '1110',
        subtitle: 'An Autonomous Institution • Affiliated to Anna University, Chennai',
        accreditation: 'AICTE Approved • NAAC A+ • NBA Accredited',
        address: 'Poonamallee - Tiruvallur Road, Aranvayal Kuppam Village, Aranvayal Post, Tiruvallur - 602025',
        phone: '044-27620331 / +91-9585504013',
        email: 'admissions@prathyusha.edu.in',
        website: 'https://prathyusha.edu.in',
        isActive: true,
      },
      {
        id: TECH_ID,
        code: 'TECH02',
        name: 'Tech Institute of Science',
        tneaCode: '2020',
        subtitle: 'Affiliated Engineering Institution',
        accreditation: 'AICTE Approved',
        address: 'Tambaram Campus, Chennai - 600045',
        phone: '044-22390000',
        email: 'info@tech02.edu',
        website: 'https://tech02.edu',
        isActive: true,
      },
    ],
    departments: [
      { id: 'd-cse', code: 'CSE', name: 'Computer Science & Engineering' },
      { id: 'd-aids', code: 'AIDS', name: 'Artificial Intelligence & Data Science' },
      { id: 'd-aiml', code: 'AIML', name: 'CSE (Artificial Intelligence & Machine Learning)' },
      { id: 'd-ece', code: 'ECE', name: 'Electronics & Communication Engineering' },
      { id: 'd-it', code: 'IT', name: 'Information Technology' },
      { id: 'd-csbs', code: 'CSBS', name: 'Computer Science & Business Systems' },
      { id: 'd-cscs', code: 'CSCS', name: 'CSE (Cyber Security)' },
      { id: 'd-bt', code: 'BT', name: 'Bio-Technology' },
      { id: 'd-eee', code: 'EEE', name: 'Electrical & Electronics Engineering' },
      { id: 'd-mech', code: 'MECH', name: 'Mechanical Engineering' },
      { id: 'd-sh', code: 'SH', name: 'Sciences & Humanities' },
      { id: 'd-mba', code: 'MBA', name: 'Management Studies' },
    ],
    programmes: [
      { id: 'p-1', code: 'BE-CSE', name: 'B.E. Computer Science & Engineering', degreeLevel: 'UG' },
      { id: 'p-2', code: 'BTECH-AIDS', name: 'B.Tech. AI & Data Science', degreeLevel: 'UG' },
      { id: 'p-3', code: 'BE-AIML', name: 'B.E. CSE (AI & Machine Learning)', degreeLevel: 'UG' },
      { id: 'p-4', code: 'BE-ECE', name: 'B.E. Electronics & Communication Engineering', degreeLevel: 'UG' },
      { id: 'p-5', code: 'BTECH-IT', name: 'B.Tech. Information Technology', degreeLevel: 'UG' },
      { id: 'p-6', code: 'BTECH-CSBS', name: 'B.Tech. CSBS (TCS)', degreeLevel: 'UG' },
      { id: 'p-7', code: 'BE-CSCS', name: 'B.E. CSE (Cyber Security)', degreeLevel: 'UG' },
      { id: 'p-8', code: 'BTECH-BT', name: 'B.Tech. Bio-Technology', degreeLevel: 'UG' },
      { id: 'p-9', code: 'BE-EEE', name: 'B.E. Electrical & Electronics Engineering', degreeLevel: 'UG' },
      { id: 'p-10', code: 'BE-MECH', name: 'B.E. Mechanical Engineering', degreeLevel: 'UG' },
      { id: 'p-11', code: 'MBA-FT', name: 'MBA Master of Business Administration', degreeLevel: 'PG' },
    ],
    courses: [{ id: 'c-1', code: 'BE-CSE', name: 'B.E. CSE', durationYears: 4 }],
    sections: [{ id: SEC_CSE_A_ID, name: 'CSE-A', batch: { course: { name: 'B.E. CSE' } } }],
    subjects: [{ id: 'sub-1', code: 'CS3451', name: 'Introduction to Operating Systems', credits: 4 }],
    users,
    students,
    parentLinks: [{ parentUserId: parentUser.id, studentId: 'stu-1', relationship: 'FATHER', verified: true }],
    enquiries: [
      {
        id: 'enq-1',
        institutionId: PEC_ID,
        applicantName: 'Divya Ramesh',
        email: 'divya.r@example.com',
        phone: '9840100001',
        source: 'TNEA Counselling (Code 1110)',
        quota: 'TNEA Counselling',
        courseInterest: 'B.E. Computer Science & Engineering',
        cutoffScore: 189.5,
        twelfthPct: 95.4,
        tneaRegNo: 'TNEA-2026-441209',
        city: 'Chennai',
        documentFileId: 'file-enq-1',
        stage: 'NEW',
        notes: 'Interested in Honours AI track under R2024.',
        lostReason: null,
        convertedStudent: null,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: 'enq-2',
        institutionId: PEC_ID,
        applicantName: 'Karthik Subramanian',
        email: 'karthik.s@example.com',
        phone: '9840100002',
        source: 'Campus Walk-in',
        quota: 'Management Quota',
        courseInterest: 'B.Tech. AI & Data Science',
        cutoffScore: 181.0,
        twelfthPct: 91.8,
        tneaRegNo: null,
        city: 'Thiruvallur',
        documentFileId: null,
        stage: 'CONTACTED',
        notes: 'Visited AI & Robotics Lab with parents; requested hostel info.',
        lostReason: null,
        convertedStudent: null,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
      {
        id: 'enq-3',
        institutionId: PEC_ID,
        applicantName: 'Nandhini Venkatesh',
        email: 'nandhini.v@example.com',
        phone: '9840100003',
        source: 'PEC Website',
        quota: 'TNEA Counselling',
        courseInterest: 'B.E. Electronics & Communication Engineering',
        cutoffScore: 176.5,
        twelfthPct: 89.2,
        tneaRegNo: 'TNEA-2026-508312',
        city: 'Kanchipuram',
        documentFileId: null,
        stage: 'VISIT',
        notes: 'Campus tour scheduled this Saturday morning.',
        lostReason: null,
        convertedStudent: null,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      {
        id: 'enq-4',
        institutionId: PEC_ID,
        applicantName: 'Rohan Balaji',
        email: 'rohan.b@example.com',
        phone: '9840100004',
        source: 'TANCET / MBA Portal',
        quota: 'CEETA-PG / TANCET',
        courseInterest: 'MBA Master of Business Administration',
        cutoffScore: null,
        twelfthPct: 84.5,
        tneaRegNo: null,
        city: 'Avadi',
        documentFileId: null,
        stage: 'APPLIED',
        notes: 'Uploaded UG consolidated marksheet & TANCET scorecard.',
        lostReason: null,
        convertedStudent: null,
        createdAt: new Date().toISOString(),
      },
    ],
    files: [
      {
        id: 'file-inst-1',
        institutionId: PEC_ID,
        uploadedById: users[1].id,
        uploadedByName: users[1].fullName,
        entityType: 'Institution',
        entityId: PEC_ID,
        category: 'CIRCULAR',
        fileName: 'PEC_R2024_Prospectus.txt',
        mimeType: 'text/plain',
        sizeBytes: Buffer.from(sampleDoc1, 'base64').length,
        checksumSha256: createHash('sha256').update(Buffer.from(sampleDoc1, 'base64')).digest('hex'),
        createdAt: new Date(Date.now() - 86400000 * 4).toISOString(),
        contentBase64: sampleDoc1,
      },
      {
        id: 'file-enq-1',
        institutionId: PEC_ID,
        uploadedById: users[14].id,
        uploadedByName: users[14].fullName,
        entityType: 'AdmissionEnquiry',
        entityId: 'enq-1',
        category: 'APPLICANT_PROOF',
        fileName: 'Divya_12th_Marksheet.txt',
        mimeType: 'text/plain',
        sizeBytes: Buffer.from(sampleDoc2, 'base64').length,
        checksumSha256: createHash('sha256').update(Buffer.from(sampleDoc2, 'base64')).digest('hex'),
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        contentBase64: sampleDoc2,
      },
    ],
    requests: [
      {
        id: 'req-1',
        institutionId: PEC_ID,
        requesterId: studentUser.id,
        requesterRole: Role.STUDENT,
        targetRole: Role.HOD,
        requestType: 'DATA_CORRECTION',
        targetEntity: 'Student',
        targetEntityId: 'stu-1',
        title: 'Update Student Contact Phone Number',
        description: 'Requesting update of personal mobile number in Student Profile after SIM change.',
        proposedPatchJson: { phone: '+91-9840011999' },
        attachmentFileId: null,
        status: 'PENDING',
        reviewerId: null,
        reviewerRemarks: null,
        reviewedAt: null,
        createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      },
      {
        id: 'req-2',
        institutionId: PEC_ID,
        requesterId: facultyUser.id,
        requesterRole: Role.FACULTY,
        targetRole: Role.INSTITUTION_SUPER_ADMIN,
        requestType: 'ACCESS_PERMISSION',
        targetEntity: 'UserRole',
        targetEntityId: facultyUser.id,
        title: 'Temporary Class Advisor Access for CS3451 Lab Substitute',
        description: 'Requesting 7-day temporary CLASS_ADVISOR role delegation during colleague leave.',
        proposedPatchJson: { roleCode: 'CLASS_ADVISOR', validDays: 7 },
        attachmentFileId: null,
        status: 'PENDING',
        reviewerId: null,
        reviewerRemarks: null,
        reviewedAt: null,
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
    ],
    ticketSetup: {
      autoEscalateAfterHours: 24,
      allowStudentTickets: true,
      allowParentTickets: true,
      categories: [
        { code: 'DATA_CORRECTION', label: 'Profile or Record Fix', targetRole: Role.HOD, slaHours: 24, defaultPriority: 'NORMAL', requireProof: false, escalationRole: Role.PRINCIPAL },
        { code: 'ACCESS_PERMISSION', label: 'Role or Edit Access Request', targetRole: Role.INSTITUTION_SUPER_ADMIN, slaHours: 8, defaultPriority: 'HIGH', requireProof: false, escalationRole: Role.PRINCIPAL },
        { code: 'ATTENDANCE_FIX', label: 'Attendance Correction / On-Duty', targetRole: Role.HOD, slaHours: 24, defaultPriority: 'NORMAL', requireProof: false, escalationRole: Role.DEAN },
        { code: 'MARKS_REOPEN', label: 'Reopen Marks or Result Review', targetRole: Role.EXAM_CONTROLLER, slaHours: 24, defaultPriority: 'HIGH', requireProof: false, escalationRole: Role.PRINCIPAL },
        { code: 'FEE_ADJUSTMENT', label: 'Fees, Scholarship or Receipt Issue', targetRole: Role.ACCOUNTS_MANAGER, slaHours: 24, defaultPriority: 'NORMAL', requireProof: false, escalationRole: Role.PRINCIPAL },
        { code: 'DOCUMENT_UPDATE', label: 'Bonafide / Certificate / Parent Link', targetRole: Role.REGISTRAR, slaHours: 48, defaultPriority: 'NORMAL', requireProof: false, escalationRole: Role.PRINCIPAL },
        { code: 'IT_SUPPORT', label: 'Campus Wi-Fi, Login or Device Help', targetRole: Role.IT_ADMINISTRATOR, slaHours: 12, defaultPriority: 'HIGH', requireProof: false, escalationRole: Role.INSTITUTION_SUPER_ADMIN },
        { code: 'HOSTEL_MESS', label: 'Hostel, Mess or Classroom Maintenance', targetRole: Role.GRIEVANCE_OFFICER, slaHours: 24, defaultPriority: 'NORMAL', requireProof: false, escalationRole: Role.PRINCIPAL },
      ],
    },
    sessions: [
      {
        id: 'sess-1',
        sectionId: SEC_CSE_A_ID,
        state: 'ACTIVE',
        qrToken: 'PEC-QR-CS3451-88412',
        scheduledAt: new Date().toISOString(),
      },
    ],
    assessments: [
      {
        id: 'asm-1',
        name: 'Internal Test 1 (R2024 Theory)',
        courseType: 'THEORY',
        maxMarks: 100,
        weightage: 40,
        marks: [
          { id: 'mk-1', studentId: 'stu-1', camScore: 36, eseScore: 52, score: 88, state: 'PUBLISHED', version: 1 },
          { id: 'mk-2', studentId: 'stu-2', camScore: 34, eseScore: 48, score: 82, state: 'HOD_APPROVED', version: 1 },
        ],
      },
    ],
    aiScans: [
      {
        id: 'scan-1',
        fileName: 'cs3451_internal1_batch_scan.png',
        templateId: 'PEC-TMPL-2024-V1',
        status: 'EXTRACTED_PENDING_REVIEW',
        extractions: [
          {
            avgConfidence: 0.91,
            modelVersion: 'opencv5-hog-knn-v2',
            extractedJson: {
              predictions: [
                { register_number: '111423104001', score: 88, confidence: 0.97, needs_review: false },
                { register_number: '111423104002', score: 64, confidence: 0.68, needs_review: true },
                { register_number: '111423104003', score: 91, confidence: 0.95, needs_review: false },
              ],
            },
          },
        ],
      },
    ],
    invoices: [
      { id: 'inv-1', studentId: 'stu-1', title: 'Semester IV Tuition Fee (Example, to be confirmed)', amountPaise: 4500000, paidPaise: 4500000, status: 'PAID', receiptNo: 'RCP-PEC01-0001' },
      { id: 'inv-2', studentId: 'stu-1', title: 'Autonomous Exam & Lab Fee (Example, to be confirmed)', amountPaise: 350000, paidPaise: 0, status: 'PENDING' },
    ],
    complaints: [
      { id: 'cmp-1', reporterId: studentUser.id, category: 'Hostel', description: 'Drinking water cooler servicing on 2nd floor.', status: 'OPEN', escalated: false, createdAt: new Date().toISOString() },
    ],
    messFeedback: [
      { id: 'mess-1', mealType: 'LUNCH', rating: 5, comment: 'Sambar rice and poriyal served hot and clean.', createdAt: new Date().toISOString() },
    ],
    notifications: [
      {
        id: 'not-1',
        userId: studentUser.id,
        title: 'R2024 Internal Test 1 Results Published',
        body: 'Your CS3451 Internal Test 1 marks (88/100) are published under Autonomous R2024.',
        read: false,
        createdAt: new Date().toISOString(),
      },
    ],
    auditLogs: [
      { id: 'aud-1', actorId: users[1].id, action: 'INSTITUTION_SEEDED', entity: 'Institution', entityId: PEC_ID, createdAt: new Date().toISOString() },
    ],
    policies: [
      {
        id: 'pol-att',
        policyCode: 'POL-ATT-2024',
        category: 'ATTENDANCE',
        title: 'PEC Autonomous UG R2024 Attendance Requirement & Bands',
        officialSource: 'PEC R2024 V2.0 Clause 10',
        status: 'ACTIVE',
        versions: [{ id: 'pv-1', versionNumber: 1, status: 'ACTIVE', rulesJson: { minAttendancePct: 75, condonationRange: [65, 74], saDetentionCode: 'SA', onDutyEliminated: true } }],
      },
      {
        id: 'pol-exm',
        policyCode: 'POL-EXM-2024',
        category: 'EXAMINATION',
        title: 'PEC R2024 Pass Criteria, Box-Cox Grading & CAM Expiry',
        officialSource: 'PEC R2024 V2.0 Clause 15',
        status: 'ACTIVE',
        versions: [{ id: 'pv-2', versionNumber: 1, status: 'ACTIVE', rulesJson: { minEsePct: 45, minTotalPct: 50, boxCoxCohortThreshold: 30, camMaxAttempts: 3 } }],
      },
      {
        id: 'pol-fee',
        policyCode: 'POL-FEE-001',
        category: 'FEES',
        title: 'Late Fee & Counter Fine Schedule (Awaiting Approval)',
        officialSource: 'Accounts Draft 2026',
        status: 'AWAITING_CONFIRMATION',
        versions: [{ id: 'pv-3', versionNumber: 1, status: 'AWAITING_CONFIRMATION', rulesJson: { graceDays: 14, lateFeePerWeekInr: 100, awaitingPrincipalApproval: true } }],
      },
    ],
    modules: [
      { id: 'mod-1', moduleKey: 'admissions_crm', enabled: true },
      { id: 'mod-2', moduleKey: 'attendance_qr', enabled: true },
      { id: 'mod-3', moduleKey: 'marks_ai_ocr', enabled: true },
      { id: 'mod-4', moduleKey: 'fees_counter', enabled: true },
      { id: 'mod-5', moduleKey: 'tickets_requests', enabled: true },
      { id: 'mod-6', moduleKey: 'file_storage', enabled: true },
    ],
    delegations: [],
    resetRequests: [],
    transportRoutes: [
      { id: 'tr-1', routeCode: 'R-07-ANNA', origin: 'Anna Nagar West -> Thiruvallur Campus', vehicleNo: 'TN-20-PEC-107', capacity: 55 },
    ],
    placementDrives: [
      { id: 'pl-1', companyName: 'Zoho Corporation', roleTitle: 'Software Developer', minCgpa: 7.5, maxArrears: 0, driveDate: '2026-09-15T09:00:00Z' },
    ],
    libraryBooks: [
      { id: 'bk-1', isbn: '978-1119800361', title: 'Operating System Concepts (Silberschatz)', author: 'Abraham Silberschatz', totalCopies: 12, availCopies: 11 },
    ],
    hostelAllocations: [
      { id: 'hs-1', block: 'Kurinji Boys Block', roomNo: 'B-204', studentName: 'Aarav Krishnan', status: 'ALLOCATED' },
    ],
    certificates: [
      { id: 'crt-1', type: 'Bonafide Certificate', studentName: 'Aarav Krishnan', registerNumber: '111423104001', status: 'ISSUED' },
    ],
    devices: [
      { id: 'dev-1', deviceCode: 'RFID-MAIN-01', deviceType: 'RFID', location: 'Main Block CSE Wing', status: 'ONLINE' },
      { id: 'dev-2', deviceCode: 'BIO-CSE-01', deviceType: 'BIOMETRIC', location: 'CS3451 Lab 2', status: 'ONLINE' },
    ],
  };
}

const globalForStore = globalThis as unknown as { __campusOneVercelStore?: StoreState };
function getStore(): StoreState {
  if (!globalForStore.__campusOneVercelStore) {
    globalForStore.__campusOneVercelStore = buildInitialStore();
  }
  return globalForStore.__campusOneVercelStore;
}

function signToken(payload: SessionPayload): string {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expected = createHmac('sha256', SIGNING_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function setAuthCookies(res: NextResponse, session: SessionPayload, csrfToken: string) {
  const token = signToken(session);
  const isProd = process.env.NODE_ENV === 'production';
  res.cookies.set('access_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: 60 * 60 * 24,
  });
  res.cookies.set('csrf_token', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

function jsonError(status: number, message: string) {
  return NextResponse.json({ message }, { status });
}

function requireSession(req: NextRequest): SessionPayload | NextResponse {
  const token = req.cookies.get('access_token')?.value;
  const session = verifyToken(token);
  if (!session) return jsonError(401, 'Session expired or not signed in.');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    if (session.role === Role.INTERNAL_AUDITOR) {
      return jsonError(403, 'Internal Auditor role is strictly read-only.');
    }
  }
  return session;
}

function recordAudit(store: StoreState, actorId: string, action: string, entity: string, entityId: string) {
  store.auditLogs.unshift({
    id: randomUUID(),
    actorId,
    action,
    entity,
    entityId,
    createdAt: new Date().toISOString(),
  });
}

async function readJsonBody<T>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    return {} as T;
  }
}

export async function handleVercelApi(req: NextRequest, segments: string[]): Promise<NextResponse> {
  const store = getStore();
  const route = `/${segments.join('/')}`;
  const method = req.method.toUpperCase();
  const url = new URL(req.url);

  // 1. PUBLIC ENDPOINTS
  if (method === 'GET' && route === '/setup/public-profile') {
    const code = (url.searchParams.get('institutionCode') || 'PEC01').trim().toUpperCase();
    const inst = store.institutions.find((i) => i.code === code) ?? store.institutions[0];
    return NextResponse.json({
      institution: {
        code: inst.code,
        name: inst.name,
        tneaCode: inst.tneaCode,
        subtitle: inst.subtitle,
        accreditation: inst.accreditation,
        address: inst.address,
        phone: inst.phone,
        email: inst.email,
        website: inst.website,
      },
      departments: store.departments.map(({ code: c, name }) => ({ code: c, name })),
      programmes: store.programmes.map(({ code: c, name, degreeLevel }) => ({ code: c, name, degreeLevel })),
      courses: store.courses.map(({ code: c, name, durationYears }) => ({ code: c, name, durationYears })),
    });
  }

  if (method === 'POST' && route === '/auth/login') {
    const body = await readJsonBody<{
      institutionCode?: string;
      email?: string;
      password?: string;
      expectedRole?: Role;
    }>(req);
    const code = (body.institutionCode || 'PEC01').trim().toUpperCase();
    const inst = store.institutions.find((i) => i.code === code);
    if (!inst) return jsonError(401, 'Invalid institution code or credentials.');

    const identifier = (body.email || '').trim().toLowerCase();
    const user = store.users.find((u) => {
      if (u.institutionId !== inst.id) return false;
      if (identifier.includes('@')) return u.email.toLowerCase() === identifier;
      return u.email.toLowerCase().startsWith(`${identifier}@`);
    });

    if (!user || !user.isActive || user.password !== body.password) {
      return jsonError(401, 'Invalid username/email or password.');
    }

    const availableRoles = Array.from(new Set([user.role, ...user.secondaryRoles]));
    if (body.expectedRole && !availableRoles.includes(body.expectedRole)) {
      recordAudit(store, user.id, 'PORTAL_ACCESS_DENIED', 'User', user.id);
      return jsonError(403, `Your account (${ROLE_DISPLAY_NAMES[user.role]}) cannot open ${ROLE_DISPLAY_NAMES[body.expectedRole]}.`);
    }

    const activeRole = body.expectedRole ?? user.role;
    const csrfToken = randomUUID().replace(/-/g, '');
    const session: SessionPayload = {
      sub: user.id,
      institutionId: inst.id,
      role: activeRole,
      availableRoles,
      sessionId: randomUUID(),
      email: user.email,
      fullName: user.fullName,
      exp: Date.now() + 24 * 60 * 60 * 1000,
    };
    const res = NextResponse.json({
      user: {
        id: user.id,
        institutionId: inst.id,
        email: user.email,
        fullName: user.fullName,
        role: activeRole,
        availableRoles,
      },
      csrfToken,
    });
    setAuthCookies(res, session, csrfToken);
    return res;
  }

  if (method === 'POST' && route === '/auth/logout') {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete('access_token');
    res.cookies.delete('csrf_token');
    return res;
  }

  if (method === 'POST' && route === '/auth/activate') {
    const body = await readJsonBody<{ institutionCode?: string; email?: string; activationToken?: string; newPassword?: string }>(req);
    const user = store.users.find(
      (u) => u.email.toLowerCase() === (body.email || '').trim().toLowerCase() && u.activationToken === body.activationToken,
    );
    if (!user) return jsonError(400, 'Invalid email or activation token.');
    user.isActive = true;
    if (body.newPassword) user.password = body.newPassword;
    user.activationToken = null;
    return NextResponse.json({ ok: true });
  }

  if (method === 'POST' && route === '/auth/forgot-password') {
    const body = await readJsonBody<{ email?: string; reason?: string }>(req);
    store.resetRequests.unshift({
      id: randomUUID(),
      email: body.email || 'user@prathyusha.edu',
      reason: body.reason || 'Forgot password',
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  }

  // 2. AUTHENTICATED ROUTES
  const auth = requireSession(req);
  if (auth instanceof NextResponse) return auth;

  if (method === 'GET' && route === '/auth/me') {
    return NextResponse.json(auth);
  }

  if (method === 'POST' && route === '/auth/switch-role') {
    const body = await readJsonBody<{ targetRole: Role }>(req);
    if (!auth.availableRoles.includes(body.targetRole)) {
      return jsonError(403, 'Role switch denied.');
    }
    const csrfToken = randomUUID().replace(/-/g, '');
    const updated: SessionPayload = { ...auth, role: body.targetRole };
    const res = NextResponse.json({
      user: {
        id: auth.sub,
        institutionId: auth.institutionId,
        email: auth.email,
        fullName: auth.fullName,
        role: body.targetRole,
        availableRoles: auth.availableRoles,
      },
      csrfToken,
    });
    setAuthCookies(res, updated, csrfToken);
    return res;
  }

  if (method === 'GET' && route === '/auth/my-access') {
    const p = ROLE_PROFILES[auth.role];
    return NextResponse.json({
      activeRole: auth.role,
      roleTitle: p.label,
      description: p.headline,
      isPrivileged: [Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.EXAM_CONTROLLER, Role.HOD].includes(auth.role),
      profile: p,
      split: {
        view: p.canView.map((m) => ({ module: m, action: PermissionAction.VIEW, scope: p.scopeLabel })),
        edit: p.canEdit.map((m) => ({ module: m, action: PermissionAction.EDIT, scope: p.scopeLabel })),
        approveConfig: p.canApprovePublish.map((m) => ({ module: m, action: PermissionAction.APPROVE, scope: p.scopeLabel })),
      },
      permissions: [
        ...p.canView.map((m) => ({ module: m, action: PermissionAction.VIEW, scope: p.scopeLabel })),
        ...p.canEdit.map((m) => ({ module: m, action: PermissionAction.EDIT, scope: p.scopeLabel })),
        ...p.canApprovePublish.map((m) => ({ module: m, action: PermissionAction.APPROVE, scope: p.scopeLabel })),
      ],
      assignedScopes: [],
      delegations: store.delegations.filter((d) => !d.revokedAt).map((d) => ({ roleCode: d.role.code, reason: 'Approved request' })),
    });
  }

  if (method === 'GET' && route === '/auth/sessions') {
    return NextResponse.json([
      { id: auth.sessionId, userAgent: 'Browser Session', ipAddress: 'On-Campus / Vercel', createdAt: new Date().toISOString() },
    ]);
  }
  if (method === 'POST' && /^\/auth\/sessions\/[^/]+\/revoke$/.test(route)) return NextResponse.json({ ok: true });
  if (method === 'GET' && route === '/auth/login-history') {
    return NextResponse.json([{ id: randomUUID(), email: auth.email, success: true, createdAt: new Date().toISOString() }]);
  }
  if (method === 'GET' && route === '/auth/privacy/consents') {
    return NextResponse.json([{ id: randomUUID(), purpose: 'Academic ERP & Attendance', granted: true, createdAt: new Date().toISOString() }]);
  }
  if (method === 'POST' && route === '/auth/change-password') {
    const body = await readJsonBody<{ newPassword?: string }>(req);
    const u = store.users.find((x) => x.id === auth.sub);
    if (u && body.newPassword) u.password = body.newPassword;
    return NextResponse.json({ ok: true });
  }
  if (method === 'POST' && route === '/auth/mfa/setup') {
    return NextResponse.json({ secret: 'JBSWY3DPEHPK3PXP', otpauthUrl: `otpauth://totp/CampusOne:${auth.email}?secret=JBSWY3DPEHPK3PXP&issuer=CampusOne` });
  }
  if (method === 'POST' && route === '/auth/mfa/verify') {
    return NextResponse.json({ recoveryCodes: ['PEC-9104-A', 'PEC-4418-B', 'PEC-7382-C', 'PEC-1190-D'] });
  }
  if (method === 'GET' && route === '/auth/users') {
    return NextResponse.json(store.users.filter((u) => u.institutionId === auth.institutionId));
  }
  if (method === 'POST' && route === '/auth/users') {
    const body = await readJsonBody<{ fullName: string; email: string; role: Role }>(req);
    const created: UserRecord = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      fullName: body.fullName,
      email: body.email,
      password: 'CampusOne@123',
      role: body.role || Role.FACULTY,
      secondaryRoles: [],
      isActive: false,
      activationToken: `ACT-${Math.floor(100000 + Math.random() * 899999)}`,
      mfaEnabled: false,
    };
    store.users.push(created);
    return NextResponse.json({ ...created, activationToken: created.activationToken });
  }
  if (method === 'POST' && /^\/auth\/users\/[^/]+\/reset-password$/.test(route)) {
    return NextResponse.json({ ok: true });
  }
  if (method === 'GET' && route === '/auth/reset-requests') return NextResponse.json(store.resetRequests);
  if (method === 'GET' && route === '/auth/super-admin/institutions') return NextResponse.json(store.institutions);
  if (method === 'GET' && route === '/auth/super-admin/modules') return NextResponse.json(store.modules);
  if (method === 'POST' && route === '/auth/super-admin/modules') {
    const body = await readJsonBody<{ moduleKey: string; enabled: boolean }>(req);
    const m = store.modules.find((x) => x.moduleKey === body.moduleKey);
    if (m) m.enabled = body.enabled;
    return NextResponse.json(m ?? { ok: true });
  }
  if (method === 'GET' && route === '/auth/platform/telemetry') {
    return NextResponse.json({ status: 'HEALTHY', uptimeSeconds: Math.floor(process.uptime()), memoryMb: Math.round(process.memoryUsage().rss / 1024 / 1024) });
  }

  // 3. SETUP & INSTITUTION
  if (method === 'GET' && route === '/setup/overview') {
    const inst = store.institutions.find((i) => i.id === auth.institutionId) ?? store.institutions[0];
    return NextResponse.json({
      institution: inst,
      campuses: [{ id: 'cmp-main', name: 'Aranvayalkuppam Main Campus', code: 'MAIN' }],
      departments: store.departments,
      programmes: store.programmes,
      courses: store.courses,
      regulations: [{ id: 'reg-r2024', name: 'R2024', year: 2024 }],
      academicYears: [{ id: 'ay-26', name: '2026-27', isCurrent: true }],
      batches: [{ id: 'bat-24', startYear: 2024, endYear: 2028 }],
      sections: store.sections,
      subjects: store.subjects,
      allocations: [{ id: 'alloc-1', subject: store.subjects[0] }],
    });
  }

  if (method === 'PATCH' && route === '/setup/institution') {
    if (auth.role !== Role.INSTITUTION_SUPER_ADMIN) {
      return jsonError(403, 'Only College Super Admin can edit institution details.');
    }
    const body = await readJsonBody<Record<string, string>>(req);
    const inst = store.institutions.find((i) => i.id === auth.institutionId) ?? store.institutions[0];
    Object.assign(inst, {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.tneaCode !== undefined ? { tneaCode: body.tneaCode } : {}),
      ...(body.subtitle !== undefined ? { subtitle: body.subtitle } : {}),
      ...(body.accreditation !== undefined ? { accreditation: body.accreditation } : {}),
      ...(body.address !== undefined ? { address: body.address } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
      ...(body.website !== undefined ? { website: body.website } : {}),
    });
    recordAudit(store, auth.sub, 'INSTITUTION_PROFILE_UPDATED', 'Institution', inst.id);
    return NextResponse.json(inst);
  }

  // 4. STORAGE VAULT
  if (method === 'GET' && route === '/storage/files') {
    const entityType = url.searchParams.get('entityType');
    const entityId = url.searchParams.get('entityId');
    const search = (url.searchParams.get('search') || '').trim().toLowerCase();
    const isRestricted = auth.role === Role.STUDENT || auth.role === Role.PARENT;

    const list = store.files
      .filter((f) => f.institutionId === auth.institutionId)
      .filter((f) => (!entityType ? true : f.entityType === entityType))
      .filter((f) => (!entityId ? true : f.entityId === entityId))
      .filter((f) => (!search ? true : f.fileName.toLowerCase().includes(search)))
      .filter((f) =>
        isRestricted
          ? f.uploadedById === auth.sub || f.entityType === 'Institution' || (auth.role === Role.STUDENT && f.entityId === 'stu-1')
          : true,
      )
      .map(({ contentBase64: _b, ...meta }) => meta);
    return NextResponse.json(list);
  }

  if (method === 'POST' && route === '/storage/upload') {
    const fd = await req.formData();
    const file = fd.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return jsonError(400, 'Please choose a non-empty file to upload.');
    }
    if (file.size > MAX_FILE_BYTES) {
      return jsonError(400, 'File exceeds 10 MB limit.');
    }
    const mimeType = (file.type || 'application/octet-stream').toLowerCase();
    const baseName = path.basename(file.name || 'document').replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(baseName).toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(mimeType) || !ALLOWED_EXTENSIONS.has(ext)) {
      return jsonError(400, 'File format blocked. Allowed: PDF, PNG, JPG, WEBP, CSV, XLSX, TXT.');
    }
    const buf = Buffer.from(await file.arrayBuffer());
    const id = randomUUID();
    const checksumSha256 = createHash('sha256').update(buf).digest('hex');

    try {
      await fs.mkdir(TMP_VAULT_ROOT, { recursive: true });
      await fs.writeFile(path.join(TMP_VAULT_ROOT, `${id}_${baseName}`), buf);
    } catch {
      // ignore fs failures in read-only environments; binary cached cleanly in store
    }

    const record: StoredFileMeta = {
      id,
      institutionId: auth.institutionId,
      uploadedById: auth.sub,
      uploadedByName: auth.fullName,
      entityType: String(fd.get('entityType') || 'GENERAL'),
      entityId: String(fd.get('entityId') || auth.institutionId),
      category: String(fd.get('category') || 'DOCUMENT'),
      fileName: baseName,
      mimeType,
      sizeBytes: buf.length,
      checksumSha256,
      createdAt: new Date().toISOString(),
      contentBase64: buf.toString('base64'),
    };
    store.files.unshift(record);
    recordAudit(store, auth.sub, 'FILE_UPLOADED', 'StoredFile', id);
    const { contentBase64: _b, ...meta } = record;
    return NextResponse.json(meta);
  }

  if (method === 'GET' && /^\/storage\/files\/[^/]+\/download$/.test(route)) {
    const id = segments[2];
    const rec = store.files.find((f) => f.id === id && f.institutionId === auth.institutionId);
    if (!rec) return jsonError(404, 'File not found.');
    if ((auth.role === Role.STUDENT || auth.role === Role.PARENT) && rec.uploadedById !== auth.sub && rec.entityType !== 'Institution' && rec.entityId !== 'stu-1') {
      return jsonError(403, 'You do not have permission to open this file.');
    }
    const buf = Buffer.from(rec.contentBase64, 'base64');
    const safeInline = rec.mimeType === 'application/pdf' || rec.mimeType.startsWith('image/') || rec.mimeType === 'text/plain';
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': rec.mimeType,
        'Content-Disposition': `${safeInline ? 'inline' : 'attachment'}; filename="${rec.fileName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store',
      },
    });
  }

  if (method === 'DELETE' && /^\/storage\/files\/[^/]+$/.test(route)) {
    const id = segments[2];
    store.files = store.files.filter((f) => f.id !== id);
    recordAudit(store, auth.sub, 'FILE_DELETED', 'StoredFile', id);
    return NextResponse.json({ ok: true, id });
  }

  // 5. TICKETS & CHANGE REQUESTS
  if (method === 'GET' && route === '/requests/ticket-setup') {
    return NextResponse.json(store.ticketSetup);
  }
  if (method === 'PUT' && route === '/requests/ticket-setup') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to change ticket setup rules.');
    }
    const body = await readJsonBody<StoreState['ticketSetup']>(req);
    store.ticketSetup = body;
    recordAudit(store, auth.sub, 'TICKET_SETUP_UPDATED', 'IntegrationConfig', 'TICKET_SETUP');
    return NextResponse.json(store.ticketSetup);
  }
  if (method === 'GET' && route === '/requests') {
    const scope = url.searchParams.get('scope') || 'all';
    const oversight = [Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.REGISTRAR, Role.GRIEVANCE_OFFICER, Role.INTERNAL_AUDITOR].includes(auth.role);
    const list = store.requests
      .filter((r) => r.institutionId === auth.institutionId)
      .filter((r) => {
        if (scope === 'mine') return r.requesterId === auth.sub;
        if (scope === 'inbox') return r.targetRole === auth.role;
        return oversight || r.requesterId === auth.sub || r.targetRole === auth.role;
      })
      .map((r) => ({
        ...r,
        requester: store.users.find((u) => u.id === r.requesterId) ?? null,
        reviewer: r.reviewerId ? store.users.find((u) => u.id === r.reviewerId) ?? null : null,
      }));
    return NextResponse.json(list);
  }
  if (method === 'POST' && route === '/requests') {
    const body = await readJsonBody<Partial<ChangeRequestRecord> & { priority?: string }>(req);
    if (!body.title || !body.description) return jsonError(400, 'Title and explanation are required.');
    const rule = store.ticketSetup.categories.find((c) => c.code === body.requestType);
    const created: ChangeRequestRecord = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      requesterId: auth.sub,
      requesterRole: auth.role,
      targetRole: (body.targetRole as Role) ?? rule?.targetRole ?? Role.INSTITUTION_SUPER_ADMIN,
      requestType: body.requestType || 'DATA_CORRECTION',
      targetEntity: body.targetEntity || 'Student',
      targetEntityId: body.targetEntityId ?? null,
      title: body.title.trim(),
      description: body.description.trim(),
      proposedPatchJson: { ...(body.proposedPatchJson ?? {}), ...(body.priority ? { priority: body.priority } : {}) },
      attachmentFileId: body.attachmentFileId ?? null,
      status: 'PENDING',
      reviewerId: null,
      reviewerRemarks: null,
      reviewedAt: null,
      createdAt: new Date().toISOString(),
    };
    store.requests.unshift(created);
    recordAudit(store, auth.sub, 'CHANGE_REQUEST_CREATED', 'ChangeRequest', created.id);
    return NextResponse.json(created);
  }
  if (method === 'POST' && /^\/requests\/[^/]+\/escalate$/.test(route)) {
    const id = segments[1];
    const reqItem = store.requests.find((r) => r.id === id);
    if (!reqItem) return jsonError(404, 'Ticket not found.');
    reqItem.targetRole = Role.PRINCIPAL;
    reqItem.reviewerRemarks = `Escalated by ${ROLE_DISPLAY_NAMES[auth.role]}`;
    return NextResponse.json(reqItem);
  }
  if (method === 'POST' && /^\/requests\/[^/]+\/decide$/.test(route)) {
    const id = segments[1];
    const reqItem = store.requests.find((r) => r.id === id);
    if (!reqItem) return jsonError(404, 'Ticket not found.');
    const canDecide = reqItem.targetRole === auth.role || auth.role === Role.INSTITUTION_SUPER_ADMIN || auth.role === Role.PRINCIPAL;
    if (!canDecide) return jsonError(403, 'Not authorized to decide this ticket.');
    const body = await readJsonBody<{ decision: 'APPROVED' | 'REJECTED'; remarks?: string }>(req);
    reqItem.status = body.decision;
    reqItem.reviewerId = auth.sub;
    reqItem.reviewedAt = new Date().toISOString();
    reqItem.reviewerRemarks = body.remarks || (body.decision === 'APPROVED' ? 'Approved and applied.' : 'Rejected.');

    if (body.decision === 'APPROVED' && reqItem.proposedPatchJson) {
      const p = reqItem.proposedPatchJson;
      if (reqItem.requestType === 'ACCESS_PERMISSION' && typeof p.roleCode === 'string') {
        const u = store.users.find((x) => x.id === reqItem.requesterId);
        if (u && !u.secondaryRoles.includes(p.roleCode as Role)) {
          u.secondaryRoles.push(p.roleCode as Role);
        }
      } else if (reqItem.targetEntity === 'Student' && reqItem.targetEntityId) {
        const stu = store.students.find((s) => s.id === reqItem.targetEntityId);
        if (stu && typeof p.phone === 'string') stu.phone = p.phone;
      } else if (reqItem.targetEntity === 'AdmissionEnquiry' && reqItem.targetEntityId) {
        const enq = store.enquiries.find((e) => e.id === reqItem.targetEntityId);
        if (enq && typeof p.city === 'string') enq.city = p.city;
      }
    }
    store.notifications.unshift({
      id: randomUUID(),
      userId: reqItem.requesterId,
      title: `Ticket ${body.decision}: ${reqItem.title}`,
      body: reqItem.reviewerRemarks,
      read: false,
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json(reqItem);
  }

  // 6. ADMISSIONS CRM
  if (method === 'GET' && route === '/crm/enquiries') {
    return NextResponse.json(store.enquiries.filter((e) => e.institutionId === auth.institutionId));
  }
  if (method === 'POST' && route === '/crm/enquiries') {
    const body = await readJsonBody<Partial<EnquiryRecord>>(req);
    const duplicate = store.enquiries.some((e) => e.email === body.email || e.phone === body.phone);
    const created: EnquiryRecord = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      applicantName: body.applicantName || 'Applicant',
      email: body.email || '',
      phone: body.phone || '',
      source: body.source || 'TNEA Counselling (Code 1110)',
      quota: body.quota || 'TNEA Counselling',
      courseInterest: body.courseInterest || 'B.E. Computer Science & Engineering',
      cutoffScore: body.cutoffScore ?? null,
      twelfthPct: body.twelfthPct ?? null,
      tneaRegNo: body.tneaRegNo ?? null,
      city: body.city ?? null,
      documentFileId: null,
      stage: 'NEW',
      notes: body.notes ?? null,
      lostReason: null,
      convertedStudent: null,
      createdAt: new Date().toISOString(),
    };
    store.enquiries.unshift(created);
    return NextResponse.json({ ...created, duplicateWarning: duplicate });
  }
  if (method === 'PATCH' && /^\/crm\/enquiries\/[^/]+$/.test(route)) {
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<Partial<EnquiryRecord>>(req);
    Object.assign(enq, body);
    recordAudit(store, auth.sub, 'ENQUIRY_UPDATED', 'AdmissionEnquiry', id);
    return NextResponse.json(enq);
  }
  if (method === 'PATCH' && /^\/crm\/enquiries\/[^/]+\/stage$/.test(route)) {
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<{ stage: EnquiryRecord['stage']; notes?: string; lostReason?: string }>(req);
    if (body.stage === 'LOST' && !body.lostReason?.trim()) {
      return jsonError(400, 'A reason is required when marking an enquiry as Lost.');
    }
    enq.stage = body.stage;
    if (body.notes !== undefined) enq.notes = body.notes;
    if (body.lostReason !== undefined) enq.lostReason = body.lostReason;
    return NextResponse.json(enq);
  }
  if (method === 'POST' && /^\/crm\/enquiries\/[^/]+\/convert$/.test(route)) {
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<{ sectionId: string; registerNumber: string }>(req);
    const stuId = randomUUID();
    store.students.push({
      id: stuId,
      institutionId: auth.institutionId,
      userId: null,
      registerNumber: body.registerNumber,
      fullName: enq.applicantName,
      email: enq.email,
      phone: enq.phone,
      sectionId: body.sectionId || SEC_CSE_A_ID,
      status: 'ACTIVE',
      section: store.sections.find((s) => s.id === body.sectionId) ?? store.sections[0],
    });
    enq.stage = 'ADMITTED';
    enq.convertedStudent = stuId;
    return NextResponse.json({ enquiry: enq, studentId: stuId });
  }
  if (method === 'GET' && route === '/crm/reports/sources') {
    const grouped: Record<string, number> = {};
    store.enquiries.forEach((e) => {
      const k = `${e.source}|||${e.stage}`;
      grouped[k] = (grouped[k] ?? 0) + 1;
    });
    return NextResponse.json(
      Object.entries(grouped).map(([k, _count]) => {
        const [source, stage] = k.split('|||');
        return { source, stage, _count };
      }),
    );
  }

  // 7. COLLEGE & PEOPLE
  if (method === 'GET' && route === '/college/students') {
    return NextResponse.json(store.students.filter((s) => s.institutionId === auth.institutionId));
  }
  if (method === 'POST' && route === '/college/students') {
    const body = await readJsonBody<{ registerNumber: string; fullName: string; email: string; sectionId: string }>(req);
    if (store.students.some((s) => s.registerNumber === body.registerNumber)) {
      return jsonError(409, `Duplicate register number: ${body.registerNumber}`);
    }
    const created = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      userId: null,
      registerNumber: body.registerNumber,
      fullName: body.fullName,
      email: body.email,
      phone: null,
      sectionId: body.sectionId || SEC_CSE_A_ID,
      status: 'ACTIVE',
      section: store.sections.find((s) => s.id === body.sectionId) ?? store.sections[0],
    };
    store.students.push(created);
    return NextResponse.json(created);
  }
  if (method === 'PATCH' && /^\/college\/students\/[^/]+$/.test(route)) {
    const id = segments[2];
    const stu = store.students.find((s) => s.id === id);
    if (!stu) return jsonError(404, 'Student not found.');
    const body = await readJsonBody<Record<string, string>>(req);
    Object.assign(stu, {
      ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
      ...(body.email !== undefined ? { email: body.email } : {}),
      ...(body.phone !== undefined ? { phone: body.phone } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.sectionId !== undefined
        ? { sectionId: body.sectionId, section: store.sections.find((s) => s.id === body.sectionId) ?? stu.section }
        : {}),
    });
    recordAudit(store, auth.sub, 'STUDENT_UPDATED', 'Student', id);
    return NextResponse.json(stu);
  }
  if (method === 'POST' && route === '/college/students/import') {
    const body = await readJsonBody<{ rows: Array<{ registerNumber: string; fullName: string; email: string; sectionId: string }> }>(req);
    const errors: Array<{ row: number; registerNumber: string; error: string }> = [];
    let imported = 0;
    (body.rows || []).forEach((row, i) => {
      if (store.students.some((s) => s.registerNumber === row.registerNumber)) {
        errors.push({ row: i + 1, registerNumber: row.registerNumber, error: `Duplicate register number: ${row.registerNumber}` });
      } else {
        store.students.push({
          id: randomUUID(),
          institutionId: auth.institutionId,
          userId: null,
          registerNumber: row.registerNumber,
          fullName: row.fullName,
          email: row.email,
          phone: null,
          sectionId: row.sectionId || SEC_CSE_A_ID,
          status: 'ACTIVE',
          section: store.sections[0],
        });
        imported++;
      }
    });
    return NextResponse.json({ imported, failed: errors.length, errors });
  }
  if (method === 'GET' && route === '/college/faculty') {
    return NextResponse.json(store.users.filter((u) => [Role.FACULTY, Role.HOD, Role.CLASS_ADVISOR, Role.PROGRAMME_COORDINATOR].includes(u.role)));
  }
  if (method === 'GET' && route === '/college/parent/children') {
    const ids = store.parentLinks.filter((l) => l.parentUserId === auth.sub && l.verified).map((l) => l.studentId);
    return NextResponse.json(store.students.filter((s) => ids.includes(s.id)));
  }

  // 8. ATTENDANCE & MARKS
  if (method === 'GET' && route === '/attendance/sessions') return NextResponse.json(store.sessions);
  if (method === 'POST' && route === '/attendance/sessions') {
    const body = await readJsonBody<{ sectionId?: string }>(req);
    const created = { id: randomUUID(), sectionId: body.sectionId || SEC_CSE_A_ID, state: 'ACTIVE', qrToken: `PEC-QR-${Math.floor(10000 + Math.random() * 89999)}`, scheduledAt: new Date().toISOString() };
    store.sessions.unshift(created);
    return NextResponse.json(created);
  }
  if (method === 'POST' && /^\/attendance\/sessions\/[^/]+\/mark-bulk$/.test(route)) {
    const body = await readJsonBody<{ absentStudentIds?: string[] }>(req);
    const absent = body.absentStudentIds?.length ?? 0;
    return NextResponse.json({ present: store.students.length - absent, absent });
  }
  if (method === 'POST' && /^\/attendance\/sessions\/[^/]+\/rotate-qr$/.test(route)) {
    const s = store.sessions.find((x) => x.id === segments[2]) ?? store.sessions[0];
    s.qrToken = `PEC-QR-${Math.floor(10000 + Math.random() * 89999)}`;
    return NextResponse.json(s);
  }
  if (method === 'POST' && route === '/attendance/device/simulate') {
    const body = await readJsonBody<Record<string, unknown>>(req);
    if (body.fingerprint || body.rawTemplate) return jsonError(400, 'Raw biometric templates/images are prohibited.');
    return NextResponse.json({ ok: true, recorded: true });
  }
  if (method === 'GET' && route === '/attendance/devices') return NextResponse.json(store.devices);
  if (method === 'GET' && route === '/attendance/summary/me') {
    return NextResponse.json({ percentage: 91.5, total: 48, present: 44, shortage: false });
  }

  if (method === 'GET' && route === '/marks/assessments') return NextResponse.json(store.assessments);
  if (method === 'POST' && route === '/marks/entry') {
    const body = await readJsonBody<{ assessmentId: string; studentId: string; score: number }>(req);
    const a = store.assessments.find((x) => x.id === body.assessmentId) ?? store.assessments[0];
    const mk = { id: randomUUID(), studentId: body.studentId, camScore: Math.round(body.score * 0.4), eseScore: Math.round(body.score * 0.6), score: body.score, state: 'DRAFT', version: 1 };
    a.marks.push(mk);
    return NextResponse.json(mk);
  }
  if (method === 'POST' && /^\/marks\/[^/]+\/state$/.test(route)) {
    const body = await readJsonBody<{ state: string }>(req);
    if (body.state === 'PUBLISHED' && auth.role !== Role.EXAM_CONTROLLER && auth.role !== Role.PRINCIPAL) {
      return jsonError(403, 'Only Controller of Examinations or Principal can publish marks.');
    }
    for (const a of store.assessments) {
      const m = a.marks.find((x) => x.id === segments[1]);
      if (m) { m.state = body.state; return NextResponse.json(m); }
    }
    return jsonError(404, 'Mark entry not found.');
  }
  if (method === 'GET' && route === '/marks/student/me') {
    return NextResponse.json(store.assessments[0].marks.filter((m) => m.state === 'PUBLISHED'));
  }
  if (method === 'GET' && route === '/marks/ai-scans') return NextResponse.json(store.aiScans);
  if (method === 'POST' && /^\/marks\/ai-scans\/[^/]+$/.test(route)) {
    const fd = await req.formData();
    const f = fd.get('file');
    const scan = {
      id: randomUUID(),
      fileName: f instanceof File ? f.name : 'marksheet.png',
      templateId: 'PEC-TMPL-2024-V1',
      status: 'EXTRACTED_PENDING_REVIEW',
      extractions: store.aiScans[0].extractions,
    };
    store.aiScans.unshift(scan);
    return NextResponse.json({ upload: scan });
  }
  if (method === 'POST' && /^\/marks\/ai-scans\/[^/]+\/approve$/.test(route)) {
    const scan = store.aiScans.find((s) => s.id === segments[2]);
    if (scan) scan.status = 'APPROVED';
    return NextResponse.json({ ok: true });
  }

  // 9. RBAC, POLICIES, SERVICES & OPS
  if (method === 'GET' && route === '/rbac/matrix') {
    return NextResponse.json({
      roles: Object.values(Role).map((code) => ({ id: code, code, name: ROLE_DISPLAY_NAMES[code], isPrivileged: false })),
      rolePermissions: [],
      userRoles: store.delegations,
      history: store.auditLogs.slice(0, 12).map((a) => ({ id: a.id, roleCode: auth.role, event: a.action, reason: a.entity, createdAt: a.createdAt })),
    });
  }
  if (method === 'POST' && route === '/rbac/delegate') {
    const body = await readJsonBody<{ userId: string; roleCode: Role; reason: string }>(req);
    const u = store.users.find((x) => x.id === body.userId);
    if (u && !u.secondaryRoles.includes(body.roleCode)) u.secondaryRoles.push(body.roleCode);
    store.delegations.unshift({ id: randomUUID(), isDelegated: true, expiresAt: null, revokedAt: null, user: { fullName: u?.fullName || 'Faculty', email: u?.email || '' }, role: { code: body.roleCode } });
    return NextResponse.json({ ok: true });
  }
  if (method === 'GET' && route === '/policies/compliance') {
    return NextResponse.json({
      summary: {
        activePolicies: store.policies.filter((p) => p.status === 'ACTIVE').length,
        awaitingConfirmation: store.policies.filter((p) => p.status === 'AWAITING_CONFIRMATION').length,
        studentsMonitored: store.students.length,
        attendanceShortageFlags: 1,
      },
      policies: store.policies,
    });
  }
  if (method === 'POST' && /^\/policies\/versions\/[^/]+\/decision$/.test(route)) {
    const verId = segments[2];
    const body = await readJsonBody<{ decision: string }>(req);
    for (const p of store.policies) {
      const v = p.versions.find((x) => x.id === verId);
      if (v) {
        p.status = body.decision === 'APPROVED' ? 'ACTIVE' : 'DRAFT';
        v.status = p.status;
      }
    }
    return NextResponse.json({ ok: true });
  }

  if (method === 'GET' && route === '/services/dashboard') {
    return NextResponse.json({
      students: store.students.length,
      enquiries: store.enquiries.length,
      openComplaints: store.complaints.filter((c) => c.status === 'OPEN').length,
      pendingFees: store.invoices.filter((i) => i.status === 'PENDING').length,
    });
  }
  if (method === 'GET' && route === '/services/notifications') return NextResponse.json(store.notifications);
  if (method === 'GET' && route === '/services/invoices') return NextResponse.json(store.invoices);
  if (method === 'POST' && /^\/services\/invoices\/[^/]+\/pay-counter$/.test(route)) {
    const inv = store.invoices.find((i) => i.id === segments[2]);
    if (inv) { inv.status = 'PAID'; inv.paidPaise = inv.amountPaise; inv.receiptNo = `RCP-PEC01-${Math.floor(100 + Math.random() * 900)}`; }
    return NextResponse.json(inv ?? { ok: true });
  }
  if (method === 'GET' && route === '/services/complaints') return NextResponse.json(store.complaints);
  if (method === 'POST' && route === '/services/complaints') {
    const body = await readJsonBody<{ category: string; description: string }>(req);
    const c = { id: randomUUID(), reporterId: auth.sub, category: body.category || 'General', description: body.description || '', status: 'OPEN', escalated: false, createdAt: new Date().toISOString() };
    store.complaints.unshift(c);
    return NextResponse.json(c);
  }
  if (method === 'POST' && /^\/services\/complaints\/[^/]+\/escalate$/.test(route)) {
    const c = store.complaints.find((x) => x.id === segments[2]);
    if (c) c.escalated = true;
    return NextResponse.json(c ?? { ok: true });
  }
  if (method === 'GET' && route === '/services/mess-feedback') return NextResponse.json(store.messFeedback);
  if (method === 'POST' && route === '/services/mess-feedback') {
    const body = await readJsonBody<{ mealType: string; rating: number; comment: string }>(req);
    const m = { id: randomUUID(), ...body, createdAt: new Date().toISOString() };
    store.messFeedback.unshift(m);
    return NextResponse.json(m);
  }
  if (method === 'GET' && route === '/services/audit-logs') return NextResponse.json(store.auditLogs);
  if (method === 'GET' && route === '/services/search') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const items: Array<{ category: string; id: string; title: string; subtitle: string; route: string }> = [];
    for (const s of store.students) {
      if (!q || s.fullName.toLowerCase().includes(q) || s.registerNumber.toLowerCase().includes(q)) {
        items.push({ category: 'Student', id: s.id, title: s.fullName, subtitle: `${s.registerNumber} • ${s.section.name}`, route: '/college-admin/people' });
      }
    }
    if ([Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL].includes(auth.role)) {
      for (const e of store.enquiries) {
        if (!q || e.applicantName.toLowerCase().includes(q) || e.courseInterest.toLowerCase().includes(q)) {
          items.push({ category: 'Admission Enquiry', id: e.id, title: e.applicantName, subtitle: `${e.courseInterest} • ${e.stage}`, route: '/admissions' });
        }
      }
    }
    return NextResponse.json(items.slice(0, 25));
  }

  if (method === 'GET' && route === '/ops/library/books') return NextResponse.json(store.libraryBooks);
  if (method === 'GET' && route === '/ops/hostel') return NextResponse.json(store.hostelAllocations);
  if (method === 'GET' && route === '/ops/transport') return NextResponse.json(store.transportRoutes);
  if (method === 'POST' && route === '/ops/transport/routes') {
    const body = await readJsonBody<{ routeCode: string; origin: string; vehicleNo: string }>(req);
    const r = { id: randomUUID(), routeCode: body.routeCode, origin: body.origin, vehicleNo: body.vehicleNo, capacity: 55 };
    store.transportRoutes.push(r);
    return NextResponse.json(r);
  }
  if (method === 'GET' && route === '/ops/placement/drives') return NextResponse.json(store.placementDrives);
  if (method === 'POST' && route === '/ops/placement/drives') {
    const body = await readJsonBody<{ companyName: string; roleTitle: string; minCgpa: number; maxArrears: number }>(req);
    const d = { id: randomUUID(), ...body, driveDate: new Date().toISOString() };
    store.placementDrives.push(d);
    return NextResponse.json(d);
  }
  if (method === 'GET' && route === '/ops/certificates') return NextResponse.json(store.certificates);
  if (method === 'POST' && route === '/ops/results/publish') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Only Exam Controller or Principal can publish semester results');
    }
    const body = await readJsonBody<{ cohortScores?: Array<{ studentId: string; total: number }> }>(req);
    const targetAssessment = store.assessments[0];
    let publishedCount = 0;
    if (targetAssessment) {
      for (const m of targetAssessment.marks) {
        m.state = 'PUBLISHED';
        publishedCount += 1;
      }
    }
    if (Array.isArray(body.cohortScores) && body.cohortScores.length > publishedCount) {
      publishedCount = body.cohortScores.length;
    }
    store.auditLogs.unshift({
      id: randomUUID(),
      actorId: auth.sub,
      action: 'RESULTS_PUBLISHED',
      entity: 'Assessment',
      entityId: targetAssessment?.id ?? 'sem-4',
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({
      gradingMode: 'Anna University R2024 Relative Grading',
      publishedCount,
    });
  }

  return jsonError(404, `Unhandled route: ${method} ${route}`);
}
