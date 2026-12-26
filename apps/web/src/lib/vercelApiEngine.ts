import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import * as fs from 'node:fs/promises';
import * as path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import {
  PermissionAction,
  Role,
  ROLE_DISPLAY_NAMES,
  ROLE_PROFILES,
} from '@campusone/shared-types';

const globalForSecret = globalThis as unknown as {
  __campusOneSigningSecret?: string;
  __campusOneLoginAttempts?: Map<string, { count: number; resetAt: number }>;
};

function getSigningSecret(): string {
  const configured = process.env.JWT_ACCESS_SECRET || process.env.SESSION_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (!globalForSecret.__campusOneSigningSecret) {
    globalForSecret.__campusOneSigningSecret = randomBytes(32).toString('hex');
  }
  return globalForSecret.__campusOneSigningSecret;
}

const PASSWORD_POLICY_RE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

function safeStrEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB);
}

function validateFileMagicBytes(buf: Buffer, mimeType: string, ext: string): boolean {
  if (mimeType === 'application/pdf' || ext === '.pdf') {
    return buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF';
  }
  if (mimeType === 'image/png' || ext === '.png') {
    return buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mimeType === 'image/jpeg' || mimeType === 'image/jpg' || ext === '.jpg' || ext === '.jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mimeType === 'image/webp' || ext === '.webp') {
    return buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  if (ext === '.xlsx') {
    return buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b;
  }
  if (ext === '.xls') {
    return buf.length >= 4 && buf[0] === 0xd0 && buf[1] === 0xcf && buf[2] === 0x11 && buf[3] === 0xe0;
  }
  if (mimeType === 'text/plain' || mimeType === 'text/csv' || ext === '.txt' || ext === '.csv') {
    const sample = buf.subarray(0, Math.min(buf.length, 4096)).toString('utf8').toLowerCase();
    return !/<script\b|<iframe\b|<!doctype\s+html|<html\b|javascript:/i.test(sample);
  }
  return false;
}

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
  assignedToUserId?: string | null;
  campaignCode?: string | null;
  followUpAt?: string | null;
  contactOptOut?: boolean;
  handoffStatus?: string | null;
  activities?: Array<{ id: string; activityType: string; summary: string; createdAt: string }>;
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
  workflows: Array<{
    id: string;
    entityType: string;
    entityId: string;
    status: string;
    initiatedBy: string;
    createdAt: string;
    steps: Array<{ id: string; stepOrder: number; approverRole: string; decision: string; remarks?: string | null }>;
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
  [Role.DIGITAL_MARKETING]: { prefix: 'marketing', name: 'K. Deepika (Digital Marketing)' },
  [Role.ADMISSION_COUNSELLOR]: { prefix: 'counsellor', name: 'R. Harish (Admission Counsellor)' },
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
    workflows: [
      {
        id: 'wf-pec-1',
        entityType: 'INTERNAL_MARKS_MODERATION',
        entityId: 'CS3451-SEM4-2026',
        status: 'PENDING',
        initiatedBy: 'usr-fac-seeded',
        createdAt: '2026-12-15T08:00:00Z',
        steps: [
          { id: 'wfs-1', stepOrder: 1, approverRole: 'HOD', decision: 'PENDING', remarks: null },
          { id: 'wfs-2', stepOrder: 2, approverRole: 'EXAM_CONTROLLER', decision: 'PENDING', remarks: null },
          { id: 'wfs-3', stepOrder: 3, approverRole: 'PRINCIPAL', decision: 'PENDING', remarks: null },
        ],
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
  const sig = createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expected = createHmac('sha256', getSigningSecret()).update(encoded).digest('base64url');
  if (!safeStrEqual(sig, expected)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function sanitizeUser(u: UserRecord) {
  return {
    id: u.id,
    institutionId: u.institutionId,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    secondaryRoles: u.secondaryRoles,
    isActive: u.isActive,
    mfaEnabled: u.mfaEnabled,
  };
}

function setAuthCookies(res: NextResponse, session: SessionPayload, csrfToken: string, maxAgeSec = 60 * 60 * 24 * 7) {
  const token = signToken(session);
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
  res.cookies.set('access_token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: maxAgeSec,
  });
  res.cookies.set('csrf_token', csrfToken, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    maxAge: maxAgeSec,
  });
}

function jsonError(status: number, message: string) {
  return NextResponse.json({ message }, { status });
}

function requireSession(req: NextRequest): SessionPayload | NextResponse {
  const authHeader = req.headers.get('authorization');
  const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : undefined;
  const cookieToken = req.cookies.get('access_token')?.value;
  const session = verifyToken(bearerToken || cookieToken);
  if (!session) return jsonError(401, 'Session expired or not signed in.');
  if (!bearerToken && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    const csrfCookie = req.cookies.get('csrf_token')?.value || '';
    const csrfHeader = req.headers.get('x-csrf-token') || '';
    if (!csrfCookie || !csrfHeader || !safeStrEqual(csrfCookie, csrfHeader)) {
      return jsonError(403, 'Invalid or missing CSRF token.');
    }
  }
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    if (session.role === Role.INTERNAL_AUDITOR || session.role === Role.MANAGEMENT_ADMIN) {
      return jsonError(403, `${ROLE_DISPLAY_NAMES[session.role]} role is strictly read-only.`);
    }
  }
  return session;
}

function resolveStudentForUser(store: StoreState, auth: SessionPayload): string | null {
  const direct = store.students.find((s) => s.institutionId === auth.institutionId && s.userId === auth.sub);
  return direct?.id ?? null;
}

function resolveAllowedStudentIds(store: StoreState, auth: SessionPayload): Set<string> {
  if (auth.role === Role.STUDENT) {
    const id = resolveStudentForUser(store, auth);
    return new Set(id ? [id] : []);
  }
  if (auth.role === Role.PARENT) {
    return new Set(
      store.parentLinks.filter((l) => l.parentUserId === auth.sub && l.verified).map((l) => l.studentId),
    );
  }
  return new Set();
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
      totpCode?: string;
      rememberDevice?: boolean;
    }>(req);
    const code = (body.institutionCode || 'PEC01').trim().toUpperCase();
    const identifier = (body.email || '').trim().toLowerCase();
    const rateKey = `${code}:${identifier || 'anon'}`;
    if (!globalForSecret.__campusOneLoginAttempts) {
      globalForSecret.__campusOneLoginAttempts = new Map();
    }
    const attempts = globalForSecret.__campusOneLoginAttempts;
    const now = Date.now();
    const rec = attempts.get(rateKey);
    if (rec && rec.resetAt > now && rec.count >= 10) {
      return jsonError(429, 'Too many failed sign-in attempts. Please wait 60 seconds.');
    }

    const inst = store.institutions.find((i) => i.code === code);
    if (!inst || !inst.isActive) return jsonError(401, 'Invalid institution code or credentials.');

    const user = store.users.find((u) => {
      if (u.institutionId !== inst.id) return false;
      if (identifier.includes('@')) return u.email.toLowerCase() === identifier;
      return u.email.toLowerCase().startsWith(`${identifier}@`);
    });

    const pwdOk = Boolean(user && typeof body.password === 'string' && safeStrEqual(user.password, body.password));
    if (!user || !user.isActive || !pwdOk) {
      const nextCount = rec && rec.resetAt > now ? rec.count + 1 : 1;
      attempts.set(rateKey, { count: nextCount, resetAt: now + 60_000 });
      return jsonError(401, 'Invalid username/email or password.');
    }

    if (user.mfaEnabled && (!body.totpCode || !/^\d{6}$/.test(body.totpCode.trim()))) {
      return jsonError(401, '6-digit TOTP authenticator code required.');
    }
    attempts.delete(rateKey);

    const availableRoles = Array.from(new Set([user.role, ...user.secondaryRoles]));
    if (body.expectedRole && !availableRoles.includes(body.expectedRole)) {
      recordAudit(store, user.id, 'PORTAL_ACCESS_DENIED', 'User', user.id);
      return jsonError(403, `Your account (${ROLE_DISPLAY_NAMES[user.role]}) cannot open ${ROLE_DISPLAY_NAMES[body.expectedRole]}.`);
    }

    const activeRole = body.expectedRole ?? user.role;
    const csrfToken = randomBytes(24).toString('hex');
    const ttlMs = body.rememberDevice === false ? 12 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    const session: SessionPayload = {
      sub: user.id,
      institutionId: inst.id,
      role: activeRole,
      availableRoles,
      sessionId: randomUUID(),
      email: user.email,
      fullName: user.fullName,
      exp: Date.now() + ttlMs,
    };
    const isMobile = req.headers.get('x-client-type') === 'mobile';
    const signedToken = signToken(session);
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
      ...(isMobile ? { accessToken: signedToken, refreshToken: signedToken } : {}),
    });
    setAuthCookies(res, session, csrfToken, Math.floor(ttlMs / 1000));
    return res;
  }

  if (method === 'POST' && route === '/auth/logout') {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete('access_token');
    res.cookies.delete('csrf_token');
    return res;
  }

  if (method === 'POST' && route === '/auth/activate') {
    const body = await readJsonBody<{ institutionCode?: string; email?: string; activationToken?: string; newPassword?: string; dpdpConsent?: boolean }>(req);
    const code = (body.institutionCode || 'PEC01').trim().toUpperCase();
    const inst = store.institutions.find((i) => i.code === code);
    const emailNorm = (body.email || '').trim().toLowerCase();
    const tok = (body.activationToken || '').trim();
    if (!inst || !emailNorm || !tok) return jsonError(400, 'Institution code, email, and activation token are required.');
    if (!body.newPassword || !PASSWORD_POLICY_RE.test(body.newPassword)) {
      return jsonError(400, 'Password must be at least 8 characters and include uppercase, lowercase, and a number.');
    }
    if (body.dpdpConsent === false) {
      return jsonError(400, 'DPDP privacy consent must be acknowledged to activate your account.');
    }
    const user = store.users.find(
      (u) =>
        u.institutionId === inst.id &&
        u.email.toLowerCase() === emailNorm &&
        typeof u.activationToken === 'string' &&
        safeStrEqual(u.activationToken, tok),
    );
    if (!user) return jsonError(400, 'Invalid email or activation token.');
    user.isActive = true;
    user.password = body.newPassword;
    user.activationToken = null;
    recordAudit(store, user.id, 'ACCOUNT_ACTIVATED', 'User', user.id);
    return NextResponse.json({ ok: true });
  }

  if (method === 'POST' && route === '/auth/forgot-password') {
    const body = await readJsonBody<{ institutionCode?: string; email?: string; reason?: string }>(req);
    const emailNorm = (body.email || '').trim().toLowerCase();
    if (!emailNorm || !emailNorm.includes('@')) {
      return jsonError(400, 'Please enter a valid campus email address.');
    }
    store.resetRequests.unshift({
      id: randomUUID(),
      email: emailNorm,
      reason: String(body.reason || 'Forgot password').slice(0, 300),
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  }

  if (method === 'POST' && route === '/public/enquiry') {
    const body = await readJsonBody<Partial<EnquiryRecord> & { institutionCode?: string }>(req);
    const code = (body.institutionCode || 'PEC01').trim().toUpperCase();
    const inst = store.institutions.find((i) => i.code === code) ?? store.institutions[0];
    if (!body.applicantName?.trim() || !body.email?.trim() || !body.phone?.trim() || !body.courseInterest?.trim()) {
      return jsonError(400, 'Name, email, phone, and preferred programme are required.');
    }
    const created: EnquiryRecord = {
      id: randomUUID(),
      institutionId: inst.id,
      applicantName: body.applicantName.trim(),
      email: body.email.trim(),
      phone: body.phone.trim(),
      source: body.source || 'Official Website Enquiry Form',
      quota: body.quota || 'TNEA Counselling',
      courseInterest: body.courseInterest.trim(),
      cutoffScore: body.cutoffScore ?? null,
      twelfthPct: body.twelfthPct ?? null,
      tneaRegNo: body.tneaRegNo ?? null,
      city: body.city ?? null,
      documentFileId: null,
      stage: 'NEW',
      notes: body.notes ?? 'Submitted via Public College Website',
      lostReason: null,
      convertedStudent: null,
      createdAt: new Date().toISOString(),
    };
    store.enquiries.unshift(created);
    recordAudit(store, 'public-visitor', 'PUBLIC_ENQUIRY_SUBMITTED', 'AdmissionEnquiry', created.id);
    return NextResponse.json({ id: created.id, applicantName: created.applicantName, courseInterest: created.courseInterest, status: 'RECEIVED' });
  }

  if (method === 'POST' && route === '/auth/refresh') {
    const body = req.headers.get('content-type')?.includes('application/json')
      ? await readJsonBody<{ refreshToken?: string }>(req)
      : {};
    const token = body.refreshToken || req.cookies.get('access_token')?.value;
    const session = verifyToken(token);
    if (!session) return jsonError(401, 'Session expired.');
    const csrfToken = randomBytes(24).toString('hex');
    const nextSession: SessionPayload = { ...session, exp: Date.now() + 24 * 60 * 60 * 1000 };
    const signedToken = signToken(nextSession);
    const isMobile = req.headers.get('x-client-type') === 'mobile';
    const res = NextResponse.json({
      ok: true,
      ...(isMobile ? { accessToken: signedToken, refreshToken: signedToken } : {}),
    });
    setAuthCookies(res, nextSession, csrfToken);
    return res;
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
      availableRoles: auth.availableRoles,
      roleTitle: p.label,
      description: p.headline,
      scopes: [],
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
      customRoles: [],
      policyRevision: 1,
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
    const body = await readJsonBody<{ currentPassword?: string; newPassword?: string }>(req);
    const u = store.users.find((x) => x.id === auth.sub);
    if (!u) return jsonError(404, 'User not found.');
    if (!body.currentPassword || !safeStrEqual(u.password, body.currentPassword)) {
      return jsonError(400, 'Current password is incorrect.');
    }
    if (!body.newPassword || !PASSWORD_POLICY_RE.test(body.newPassword)) {
      return jsonError(400, 'New password must be 8+ characters with upper, lower, and a number.');
    }
    u.password = body.newPassword;
    recordAudit(store, auth.sub, 'PASSWORD_CHANGED', 'User', u.id);
    return NextResponse.json({ ok: true });
  }
  if (method === 'POST' && route === '/auth/mfa/setup') {
    const sec = randomBytes(10).toString('hex').toUpperCase();
    return NextResponse.json({ secret: sec, otpauthUrl: `otpauth://totp/CampusOne:${encodeURIComponent(auth.email)}?secret=${sec}&issuer=CampusOne` });
  }
  if (method === 'POST' && route === '/auth/mfa/verify') {
    const body = await readJsonBody<{ code?: string }>(req);
    if (!body.code || !/^\d{6}$/.test(body.code.trim())) {
      return jsonError(400, 'Enter a valid 6-digit verification code.');
    }
    const u = store.users.find((x) => x.id === auth.sub);
    if (u) u.mfaEnabled = true;
    const codes = Array.from({ length: 4 }, () => `PEC-${randomBytes(2).toString('hex').toUpperCase()}-${randomBytes(1).toString('hex').toUpperCase()}`);
    recordAudit(store, auth.sub, 'MFA_ENABLED', 'User', auth.sub);
    return NextResponse.json({ recoveryCodes: codes });
  }
  if (method === 'GET' && route === '/auth/users') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Only College Admin, Principal, IT Admin, or Auditor can view user accounts.');
    }
    return NextResponse.json(store.users.filter((u) => u.institutionId === auth.institutionId).map(sanitizeUser));
  }
  if (method === 'POST' && route === '/auth/users') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to provision user accounts.');
    }
    const body = await readJsonBody<{ fullName?: string; email?: string; role?: Role }>(req);
    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanName = (body.fullName || '').trim();
    if (!cleanName || !cleanEmail.includes('@')) {
      return jsonError(400, 'Valid full name and institutional email are required.');
    }
    if (store.users.some((u) => u.institutionId === auth.institutionId && u.email.toLowerCase() === cleanEmail)) {
      return jsonError(409, 'A user with this email already exists.');
    }
    const targetRole = body.role && Object.values(Role).includes(body.role) ? body.role : Role.FACULTY;
    if (targetRole === Role.PLATFORM_OWNER && auth.role !== Role.PLATFORM_OWNER) {
      return jsonError(403, 'Only Platform Owner can create Platform Owner accounts.');
    }
    const tempPassword = `Pec#${randomBytes(6).toString('hex')}`;
    const activationToken = `ACT-${randomBytes(4).toString('hex').toUpperCase()}`;
    const created: UserRecord = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      fullName: cleanName,
      email: cleanEmail,
      password: tempPassword,
      role: targetRole,
      secondaryRoles: [],
      isActive: false,
      activationToken,
      mfaEnabled: false,
    };
    store.users.push(created);
    recordAudit(store, auth.sub, 'USER_PROVISIONED', 'User', created.id);
    return NextResponse.json({ ...sanitizeUser(created), activationToken });
  }
  if (method === 'POST' && /^\/auth\/users\/[^/]+\/reset-password$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to reset user passwords.');
    }
    const targetId = segments[2];
    const target = store.users.find((u) => u.id === targetId && u.institutionId === auth.institutionId);
    if (!target) return jsonError(404, 'User not found.');
    if (auth.role === Role.IT_ADMINISTRATOR && [Role.INSTITUTION_SUPER_ADMIN, Role.PLATFORM_OWNER, Role.PRINCIPAL].includes(target.role)) {
      return jsonError(403, 'IT Administrator cannot reset executive accounts.');
    }
    const body = await readJsonBody<{ newPassword?: string }>(req);
    const nextPwd = body.newPassword?.trim() || `Tmp#${randomBytes(5).toString('hex')}9`;
    if (!PASSWORD_POLICY_RE.test(nextPwd)) {
      return jsonError(400, 'Password must be 8+ characters with upper, lower, and a number.');
    }
    target.password = nextPwd;
    recordAudit(store, auth.sub, 'PASSWORD_RESET_BY_ADMIN', 'User', target.id);
    return NextResponse.json({ ok: true, temporaryPassword: nextPwd });
  }
  if (method === 'PATCH' && /^\/auth\/users\/[^/]+\/status$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to change user status.');
    }
    const targetId = segments[2];
    const target = store.users.find((u) => u.id === targetId && u.institutionId === auth.institutionId);
    if (!target) return jsonError(404, 'User not found.');
    const body = await readJsonBody<{ isActive?: boolean }>(req);
    if (target.id === auth.sub && body.isActive === false) {
      return jsonError(403, 'Cannot deactivate your own active session.');
    }
    target.isActive = Boolean(body.isActive);
    recordAudit(store, auth.sub, target.isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED', 'User', target.id);
    return NextResponse.json(sanitizeUser(target));
  }
  if (method === 'GET' && route === '/auth/reset-requests') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Restricted to Admins.');
    }
    return NextResponse.json(store.resetRequests);
  }
  if (method === 'GET' && route === '/auth/super-admin/institutions') {
    if (![Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Restricted to Super Admin.');
    }
    return NextResponse.json(
      auth.role === Role.PLATFORM_OWNER ? store.institutions : store.institutions.filter((i) => i.id === auth.institutionId),
    );
  }
  if (method === 'GET' && route === '/auth/super-admin/modules') {
    if (![Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Restricted to Super Admin / IT Admin.');
    }
    return NextResponse.json(store.modules);
  }
  if (method === 'POST' && route === '/auth/super-admin/modules') {
    if (![Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only Super Admin can toggle institution modules.');
    }
    const body = await readJsonBody<{ moduleKey: string; enabled: boolean }>(req);
    const m = store.modules.find((x) => x.moduleKey === body.moduleKey);
    if (m) m.enabled = Boolean(body.enabled);
    recordAudit(store, auth.sub, 'MODULE_TOGGLED', 'Module', body.moduleKey);
    return NextResponse.json(m ?? { ok: true });
  }
  if (method === 'GET' && route === '/auth/platform/telemetry') {
    if (![Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR].includes(auth.role)) {
      return jsonError(403, 'Restricted to Platform/IT Admins.');
    }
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

  if (method === 'POST' && route === '/setup/departments') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER].includes(auth.role)) return jsonError(403, 'Not authorized.');
    const body = await readJsonBody<{ name: string; code: string }>(req);
    const created = { id: randomUUID(), code: body.code.toUpperCase(), name: body.name };
    store.departments.push(created);
    return NextResponse.json(created);
  }
  if (method === 'POST' && route === '/setup/programmes') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.DEAN, Role.REGISTRAR].includes(auth.role)) return jsonError(403, 'Not authorized.');
    const body = await readJsonBody<{ name: string; code: string; degreeLevel?: string }>(req);
    const created = { id: randomUUID(), code: body.code.toUpperCase(), name: body.name, degreeLevel: body.degreeLevel || 'UG' };
    store.programmes.push(created);
    return NextResponse.json(created);
  }
  if (method === 'POST' && route === '/setup/subjects') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.DEAN].includes(auth.role)) return jsonError(403, 'Not authorized.');
    const body = await readJsonBody<{ code: string; name: string; credits: number }>(req);
    const created = { id: randomUUID(), code: body.code.toUpperCase(), name: body.name, credits: Number(body.credits) || 3 };
    store.subjects.push(created);
    return NextResponse.json(created);
  }
  if (method === 'POST' && (route === '/setup/academic-years' || route === '/setup/semesters' || route === '/setup/batches' || route === '/setup/sections' || route === '/setup/allocations')) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.PRINCIPAL, Role.HOD, Role.DEAN].includes(auth.role)) {
      return jsonError(403, 'Not authorized.');
    }
    const body = await readJsonBody<Record<string, unknown>>(req);
    if (route === '/setup/sections' && typeof body.name === 'string') {
      const sec = { id: randomUUID(), name: body.name, batch: { course: { name: 'B.E. CSE' } } };
      store.sections.push(sec);
      return NextResponse.json(sec);
    }
    return NextResponse.json({ id: randomUUID(), ...body });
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
    const allowedIds = isRestricted ? resolveAllowedStudentIds(store, auth) : new Set<string>();

    const list = store.files
      .filter((f) => f.institutionId === auth.institutionId)
      .filter((f) => (!entityType ? true : f.entityType === entityType))
      .filter((f) => (!entityId ? true : f.entityId === entityId))
      .filter((f) => (!search ? true : f.fileName.toLowerCase().includes(search)))
      .filter((f) =>
        isRestricted
          ? f.uploadedById === auth.sub || f.entityType === 'Institution' || (f.entityType === 'Student' && allowedIds.has(f.entityId))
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
    if (!validateFileMagicBytes(buf, mimeType, ext)) {
      return jsonError(400, 'File signature does not match declared file format or contains unsafe active content.');
    }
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
    const isRestricted = auth.role === Role.STUDENT || auth.role === Role.PARENT;
    const allowedIds = isRestricted ? resolveAllowedStudentIds(store, auth) : new Set<string>();
    if (isRestricted && rec.uploadedById !== auth.sub && rec.entityType !== 'Institution' && !(rec.entityType === 'Student' && allowedIds.has(rec.entityId))) {
      return jsonError(403, 'You do not have permission to open this file.');
    }
    const buf = Buffer.from(rec.contentBase64, 'base64');
    const safeInline =
      rec.mimeType === 'application/pdf' ||
      rec.mimeType === 'image/png' ||
      rec.mimeType === 'image/jpeg' ||
      rec.mimeType === 'image/jpg' ||
      rec.mimeType === 'image/webp';
    const safeFileName = rec.fileName.replace(/["\\\r\n;]/g, '_');
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': rec.mimeType,
        'Content-Disposition': `${safeInline ? 'inline' : 'attachment'}; filename="${safeFileName}"`,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'Cache-Control': 'private, no-store',
      },
    });
  }

  if (method === 'DELETE' && /^\/storage\/files\/[^/]+$/.test(route)) {
    const id = segments[2];
    const rec = store.files.find((f) => f.id === id && f.institutionId === auth.institutionId);
    if (!rec) return jsonError(404, 'File not found.');
    const canDelete =
      [Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.ADMISSION_OFFICER, Role.EXAM_CONTROLLER, Role.HOD].includes(auth.role) ||
      rec.uploadedById === auth.sub;
    if (!canDelete) return jsonError(403, 'Only authorized admins or the original uploader can delete this file.');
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
      .map((r) => {
        const reqUser = store.users.find((u) => u.id === r.requesterId);
        const revUser = r.reviewerId ? store.users.find((u) => u.id === r.reviewerId) : null;
        return {
          ...r,
          requester: reqUser ? sanitizeUser(reqUser) : null,
          reviewer: revUser ? sanitizeUser(revUser) : null,
        };
      });
    return NextResponse.json(list);
  }
  if (method === 'POST' && route === '/requests') {
    const body = await readJsonBody<Partial<ChangeRequestRecord> & { priority?: string }>(req);
    if (!body.title?.trim() || !body.description?.trim()) return jsonError(400, 'Title and explanation are required.');
    const rule = store.ticketSetup.categories.find((c) => c.code === body.requestType);
    const reqType = body.requestType || 'DATA_CORRECTION';
    const safeTargetRole =
      rule?.targetRole ??
      (body.targetRole && Object.values(Role).includes(body.targetRole as Role) && body.targetRole !== Role.PLATFORM_OWNER
        ? (body.targetRole as Role)
        : Role.INSTITUTION_SUPER_ADMIN);
    const created: ChangeRequestRecord = {
      id: randomUUID(),
      institutionId: auth.institutionId,
      requesterId: auth.sub,
      requesterRole: auth.role,
      targetRole: safeTargetRole,
      requestType: reqType,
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
    const reqItem = store.requests.find((r) => r.id === id && r.institutionId === auth.institutionId);
    if (!reqItem) return jsonError(404, 'Ticket not found.');
    const canEscalate =
      reqItem.requesterId === auth.sub ||
      reqItem.targetRole === auth.role ||
      [Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.HOD].includes(auth.role);
    if (!canEscalate) return jsonError(403, 'Not authorized to escalate this ticket.');
    reqItem.targetRole = Role.PRINCIPAL;
    reqItem.reviewerRemarks = `Escalated by ${ROLE_DISPLAY_NAMES[auth.role]}`;
    recordAudit(store, auth.sub, 'CHANGE_REQUEST_ESCALATED', 'ChangeRequest', id);
    return NextResponse.json(reqItem);
  }
  if (method === 'POST' && /^\/requests\/[^/]+\/decide$/.test(route)) {
    const id = segments[1];
    const reqItem = store.requests.find((r) => r.id === id && r.institutionId === auth.institutionId);
    if (!reqItem) return jsonError(404, 'Ticket not found.');
    const canDecide = reqItem.targetRole === auth.role || auth.role === Role.INSTITUTION_SUPER_ADMIN || auth.role === Role.PRINCIPAL;
    if (!canDecide) return jsonError(403, 'Not authorized to decide this ticket.');
    if (reqItem.requesterId === auth.sub && auth.role !== Role.INSTITUTION_SUPER_ADMIN) {
      return jsonError(403, 'You cannot approve your own ticket.');
    }
    const body = await readJsonBody<{ decision: 'APPROVED' | 'REJECTED'; remarks?: string }>(req);
    reqItem.status = body.decision;
    reqItem.reviewerId = auth.sub;
    reqItem.reviewedAt = new Date().toISOString();
    reqItem.reviewerRemarks = body.remarks || (body.decision === 'APPROVED' ? 'Approved and applied.' : 'Rejected.');

    if (body.decision === 'APPROVED' && reqItem.proposedPatchJson) {
      const p = reqItem.proposedPatchJson;
      if (
        reqItem.requestType === 'ACCESS_PERMISSION' &&
        typeof p.roleCode === 'string' &&
        Object.values(Role).includes(p.roleCode as Role) &&
        p.roleCode !== Role.PLATFORM_OWNER &&
        [Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL].includes(auth.role)
      ) {
        const u = store.users.find((x) => x.id === reqItem.requesterId && x.institutionId === auth.institutionId);
        if (u && !u.secondaryRoles.includes(p.roleCode as Role)) {
          u.secondaryRoles.push(p.roleCode as Role);
        }
      } else if (reqItem.targetEntity === 'Student' && reqItem.targetEntityId) {
        const stu = store.students.find((s) => s.id === reqItem.targetEntityId && s.institutionId === auth.institutionId);
        if (stu && typeof p.phone === 'string') stu.phone = p.phone;
      } else if (reqItem.targetEntity === 'AdmissionEnquiry' && reqItem.targetEntityId) {
        const enq = store.enquiries.find((e) => e.id === reqItem.targetEntityId && e.institutionId === auth.institutionId);
        if (enq && typeof p.city === 'string') enq.city = p.city;
      }
    }
    recordAudit(store, auth.sub, `CHANGE_REQUEST_${body.decision}`, 'ChangeRequest', id);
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
  if (method === 'GET' && route === '/crm/counsellors') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Counsellor list is restricted.');
    }
    return NextResponse.json(
      store.users
        .filter((u) => u.institutionId === auth.institutionId && [Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER].includes(u.role))
        .map((u) => ({ id: u.id, fullName: u.fullName, email: u.email, role: u.role })),
    );
  }
  if (method === 'GET' && route === '/crm/counsellor/queue') {
    if (![Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Counselling queue restricted.');
    }
    const mine = store.enquiries.filter(
      (e) =>
        e.institutionId === auth.institutionId &&
        (auth.role !== Role.ADMISSION_COUNSELLOR || e.assignedToUserId === auth.sub || !e.assignedToUserId),
    );
    return NextResponse.json({
      today: mine.slice(0, 2),
      overdue: [],
      upcoming: mine.slice(2),
      allAssigned: mine,
      summary: { total: mine.length, today: Math.min(2, mine.length), overdue: 0, handedOff: mine.filter((m) => m.handoffStatus === 'READY_FOR_VERIFICATION').length },
    });
  }
  if (method === 'POST' && /^\/crm\/enquiries\/[^/]+\/assign$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Only Admission Officer or Super Admin can assign leads.');
    }
    const body = await readJsonBody<{ assigneeUserId: string }>(req);
    const enq = store.enquiries.find((e) => e.id === segments[2] && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    enq.assignedToUserId = body.assigneeUserId;
    recordAudit(store, auth.sub, 'ENQUIRY_ASSIGNED', 'AdmissionEnquiry', enq.id);
    return NextResponse.json(enq);
  }
  if (method === 'POST' && /^\/crm\/enquiries\/[^/]+\/activities$/.test(route)) {
    if (![Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Activity logging restricted.');
    }
    const body = await readJsonBody<{ activityType: string; summary: string; followUpAt?: string; contactOptOut?: boolean }>(req);
    const enq = store.enquiries.find((e) => e.id === segments[2] && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    if (enq.contactOptOut && body.activityType === 'CALL') return jsonError(403, 'Lead opted out of contact.');
    if (body.contactOptOut !== undefined) enq.contactOptOut = body.contactOptOut;
    if (body.followUpAt) enq.followUpAt = body.followUpAt;
    enq.activities = enq.activities ?? [];
    enq.activities.unshift({ id: randomUUID(), activityType: body.activityType, summary: body.summary, createdAt: new Date().toISOString() });
    recordAudit(store, auth.sub, 'ENQUIRY_ACTIVITY_LOGGED', 'AdmissionEnquiry', enq.id);
    return NextResponse.json(enq);
  }
  if (method === 'POST' && /^\/crm\/enquiries\/[^/]+\/handoff$/.test(route)) {
    if (![Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Handoff restricted.');
    }
    const enq = store.enquiries.find((e) => e.id === segments[2] && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    enq.handoffStatus = 'READY_FOR_VERIFICATION';
    enq.stage = 'APPLIED';
    recordAudit(store, auth.sub, 'ENQUIRY_HANDED_OFF', 'AdmissionEnquiry', enq.id);
    return NextResponse.json(enq);
  }
  if (method === 'GET' && route === '/crm/enquiries') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.ADMISSION_COUNSELLOR, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Admissions CRM is restricted to Admission Officer, Counsellor, Principal, Management, and College Admin.');
    }
    const rows = store.enquiries.filter((e) => e.institutionId === auth.institutionId);
    return NextResponse.json(auth.role === Role.ADMISSION_COUNSELLOR ? rows.filter((e) => e.assignedToUserId === auth.sub || !e.assignedToUserId) : rows);
  }
  if (method === 'POST' && route === '/crm/enquiries') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Only Admission Officer or College Super Admin can create enquiries.');
    }
    const body = await readJsonBody<Partial<EnquiryRecord>>(req);
    const duplicate = store.enquiries.some((e) => e.institutionId === auth.institutionId && ((body.email && e.email === body.email) || (body.phone && e.phone === body.phone)));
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
    recordAudit(store, auth.sub, 'ENQUIRY_CREATED', 'AdmissionEnquiry', created.id);
    return NextResponse.json({ ...created, duplicateWarning: duplicate });
  }
  if (method === 'PATCH' && /^\/crm\/enquiries\/[^/]+$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Only Admission Officer or College Super Admin can edit enquiries.');
    }
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<Partial<EnquiryRecord>>(req);
    if (body.applicantName !== undefined) enq.applicantName = String(body.applicantName);
    if (body.email !== undefined) enq.email = String(body.email);
    if (body.phone !== undefined) enq.phone = String(body.phone);
    if (body.source !== undefined) enq.source = String(body.source);
    if (body.quota !== undefined) enq.quota = String(body.quota);
    if (body.courseInterest !== undefined) enq.courseInterest = String(body.courseInterest);
    if (body.cutoffScore !== undefined) enq.cutoffScore = body.cutoffScore;
    if (body.twelfthPct !== undefined) enq.twelfthPct = body.twelfthPct;
    if (body.tneaRegNo !== undefined) enq.tneaRegNo = body.tneaRegNo;
    if (body.city !== undefined) enq.city = body.city;
    if (body.notes !== undefined) enq.notes = body.notes;
    recordAudit(store, auth.sub, 'ENQUIRY_UPDATED', 'AdmissionEnquiry', id);
    return NextResponse.json(enq);
  }
  if (method === 'PATCH' && /^\/crm\/enquiries\/[^/]+\/stage$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Only Admission Officer or College Super Admin can update enquiry stage.');
    }
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<{ stage: EnquiryRecord['stage']; notes?: string; lostReason?: string }>(req);
    if (body.stage === 'LOST' && !body.lostReason?.trim()) {
      return jsonError(400, 'A reason is required when marking an enquiry as Lost.');
    }
    enq.stage = body.stage;
    if (body.notes !== undefined) enq.notes = body.notes;
    if (body.lostReason !== undefined) enq.lostReason = body.lostReason;
    recordAudit(store, auth.sub, 'ENQUIRY_STAGE_CHANGED', 'AdmissionEnquiry', id);
    return NextResponse.json(enq);
  }
  if (method === 'POST' && /^\/crm\/enquiries\/[^/]+\/convert$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to convert enquiries into students.');
    }
    const id = segments[2];
    const enq = store.enquiries.find((e) => e.id === id && e.institutionId === auth.institutionId);
    if (!enq) return jsonError(404, 'Enquiry not found.');
    const body = await readJsonBody<{ sectionId: string; registerNumber: string }>(req);
    if (!body.registerNumber?.trim()) return jsonError(400, 'Register number is required.');
    if (store.students.some((s) => s.institutionId === auth.institutionId && s.registerNumber === body.registerNumber)) {
      return jsonError(409, `Duplicate register number: ${body.registerNumber}`);
    }
    const stuId = randomUUID();
    store.students.push({
      id: stuId,
      institutionId: auth.institutionId,
      userId: null,
      registerNumber: body.registerNumber.trim(),
      fullName: enq.applicantName,
      email: enq.email,
      phone: enq.phone,
      sectionId: body.sectionId || SEC_CSE_A_ID,
      status: 'ACTIVE',
      section: store.sections.find((s) => s.id === body.sectionId) ?? store.sections[0],
    });
    enq.stage = 'ADMITTED';
    enq.convertedStudent = stuId;
    recordAudit(store, auth.sub, 'ENQUIRY_CONVERTED_TO_STUDENT', 'AdmissionEnquiry', id);
    return NextResponse.json({ enquiry: enq, studentId: stuId });
  }
  if (method === 'GET' && route === '/crm/reports/sources') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Admissions reports are restricted.');
    }
    const grouped: Record<string, number> = {};
    store.enquiries.filter((e) => e.institutionId === auth.institutionId).forEach((e) => {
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
    if (auth.role === Role.STUDENT || auth.role === Role.PARENT) {
      const allowedIds = resolveAllowedStudentIds(store, auth);
      return NextResponse.json(store.students.filter((s) => s.institutionId === auth.institutionId && allowedIds.has(s.id)));
    }
    if (auth.role === Role.MESS_MANAGER || auth.role === Role.PLATFORM_OWNER) {
      return jsonError(403, 'Not authorized to inspect student directory.');
    }
    return NextResponse.json(store.students.filter((s) => s.institutionId === auth.institutionId));
  }
  if (method === 'POST' && route === '/college/students') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.ADMISSION_OFFICER, Role.HOD].includes(auth.role)) {
      return jsonError(403, 'Not authorized to create students.');
    }
    const body = await readJsonBody<{ registerNumber: string; fullName: string; email: string; sectionId: string }>(req);
    if (store.students.some((s) => s.institutionId === auth.institutionId && s.registerNumber === body.registerNumber)) {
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
    recordAudit(store, auth.sub, 'STUDENT_CREATED', 'Student', created.id);
    return NextResponse.json(created);
  }
  if (method === 'PATCH' && /^\/college\/students\/[^/]+$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.HOD, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Not authorized to edit student profiles.');
    }
    const id = segments[2];
    const stu = store.students.find((s) => s.id === id && s.institutionId === auth.institutionId);
    if (!stu) return jsonError(404, 'Student not found.');
    const body = await readJsonBody<Record<string, string>>(req);
    if (body.fullName !== undefined) stu.fullName = body.fullName;
    if (body.email !== undefined) stu.email = body.email;
    if (body.phone !== undefined) stu.phone = body.phone;
    if (body.status !== undefined) stu.status = body.status;
    if (body.sectionId !== undefined) {
      stu.sectionId = body.sectionId;
      stu.section = store.sections.find((s) => s.id === body.sectionId) ?? stu.section;
    }
    recordAudit(store, auth.sub, 'STUDENT_UPDATED', 'Student', id);
    return NextResponse.json(stu);
  }
  if (method === 'POST' && route === '/college/students/import') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.ADMISSION_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Not authorized to bulk import students.');
    }
    const body = await readJsonBody<{ rows: Array<{ registerNumber: string; fullName: string; email: string; sectionId: string }> }>(req);
    const errors: Array<{ row: number; registerNumber: string; error: string }> = [];
    let imported = 0;
    (body.rows || []).forEach((row, i) => {
      if (store.students.some((s) => s.institutionId === auth.institutionId && s.registerNumber === row.registerNumber)) {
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
    recordAudit(store, auth.sub, 'STUDENTS_BULK_IMPORTED', 'Student', `${imported}`);
    return NextResponse.json({ imported, failed: errors.length, errors });
  }
  if (method === 'GET' && route === '/college/faculty') {
    return NextResponse.json(
      store.users
        .filter((u) => u.institutionId === auth.institutionId && [Role.FACULTY, Role.HOD, Role.CLASS_ADVISOR, Role.PROGRAMME_COORDINATOR].includes(u.role))
        .map(sanitizeUser),
    );
  }
  if (method === 'GET' && route === '/college/parent/children') {
    if (![Role.PARENT, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Restricted to Parent portal.');
    }
    const ids = auth.role === Role.INSTITUTION_SUPER_ADMIN
      ? store.students.map((s) => s.id)
      : store.parentLinks.filter((l) => l.parentUserId === auth.sub && l.verified).map((l) => l.studentId);
    return NextResponse.json(store.students.filter((s) => s.institutionId === auth.institutionId && ids.includes(s.id)));
  }
  if (method === 'GET' && route === '/college/parents') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.ADMISSION_OFFICER, Role.ADMIN_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Not authorized.');
    }
    return NextResponse.json([
      {
        id: 'par-1',
        fullName: 'Krishnan V',
        email: 'parent@prathyusha.edu',
        children: store.parentLinks.map((l) => ({
          id: `${l.parentUserId}-${l.studentId}`,
          relationship: l.relationship,
          verified: l.verified,
          student: store.students.find((s) => s.id === l.studentId),
        })),
      },
    ]);
  }
  if (method === 'POST' && route === '/college/parent/link') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR].includes(auth.role)) return jsonError(403, 'Not authorized.');
    const body = await readJsonBody<{ studentId: string; relationship: string; verified?: boolean }>(req);
    const parentU = store.users.find((u) => u.role === Role.PARENT && u.institutionId === auth.institutionId);
    if (parentU) {
      store.parentLinks.push({ parentUserId: parentU.id, studentId: body.studentId, relationship: body.relationship || 'GUARDIAN', verified: Boolean(body.verified) });
    }
    return NextResponse.json({ linked: true });
  }
  if (method === 'POST' && route === '/college/students/promote') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.PRINCIPAL, Role.HOD].includes(auth.role)) return jsonError(403, 'Not authorized.');
    const body = await readJsonBody<{ toSectionId: string; holdStudentIds?: string[] }>(req);
    const hold = new Set(body.holdStudentIds || []);
    let promoted = 0;
    let held = 0;
    for (const s of store.students) {
      if (hold.has(s.id)) { s.status = 'DETAINED_OR_HOLD'; held++; }
      else { s.sectionId = body.toSectionId || s.sectionId; promoted++; }
    }
    recordAudit(store, auth.sub, 'STUDENTS_PROMOTED', 'Section', body.toSectionId || SEC_CSE_A_ID);
    return NextResponse.json({ promoted, held });
  }

  // 8. ATTENDANCE & MARKS
  const attRoles = [Role.FACULTY, Role.HOD, Role.CLASS_ADVISOR, Role.PROGRAMME_COORDINATOR, Role.INSTITUTION_SUPER_ADMIN];
  if (method === 'GET' && route === '/attendance/sessions') {
    if (auth.role === Role.STUDENT || auth.role === Role.PARENT) {
      return NextResponse.json(store.sessions.map(({ qrToken: _q, ...s }) => s));
    }
    return NextResponse.json(store.sessions);
  }
  if (method === 'POST' && route === '/attendance/sessions') {
    if (!attRoles.includes(auth.role)) return jsonError(403, 'Only teaching staff or admin can open attendance sessions.');
    const body = await readJsonBody<{ sectionId?: string }>(req);
    const created = { id: randomUUID(), sectionId: body.sectionId || SEC_CSE_A_ID, state: 'ACTIVE', qrToken: `PEC-QR-${randomBytes(3).toString('hex').toUpperCase()}`, scheduledAt: new Date().toISOString() };
    store.sessions.unshift(created);
    recordAudit(store, auth.sub, 'ATTENDANCE_SESSION_OPENED', 'AttendanceSession', created.id);
    return NextResponse.json(created);
  }
  if (method === 'POST' && /^\/attendance\/sessions\/[^/]+\/mark-bulk$/.test(route)) {
    if (!attRoles.includes(auth.role)) return jsonError(403, 'Only teaching staff can mark class attendance.');
    const body = await readJsonBody<{ absentStudentIds?: string[] }>(req);
    const absent = body.absentStudentIds?.length ?? 0;
    recordAudit(store, auth.sub, 'ATTENDANCE_MARKED', 'AttendanceSession', segments[2]);
    return NextResponse.json({ present: store.students.length - absent, absent });
  }
  if (method === 'POST' && /^\/attendance\/sessions\/[^/]+\/rotate-qr$/.test(route)) {
    if (!attRoles.includes(auth.role)) return jsonError(403, 'Only teaching staff can rotate QR tokens.');
    const s = store.sessions.find((x) => x.id === segments[2]) ?? store.sessions[0];
    s.qrToken = `PEC-QR-${randomBytes(3).toString('hex').toUpperCase()}`;
    return NextResponse.json(s);
  }
  if (method === 'POST' && route === '/attendance/device/simulate') {
    if (![Role.ATTENDANCE_OPERATOR, Role.IT_ADMINISTRATOR, Role.INSTITUTION_SUPER_ADMIN, Role.FACULTY].includes(auth.role)) {
      return jsonError(403, 'Not authorized to push attendance device events.');
    }
    const body = await readJsonBody<Record<string, unknown>>(req);
    if (body.fingerprint || body.rawTemplate) return jsonError(400, 'Raw biometric templates/images are prohibited.');
    return NextResponse.json({ ok: true, recorded: true });
  }
  if (method === 'GET' && route === '/attendance/devices') {
    if (![Role.ATTENDANCE_OPERATOR, Role.IT_ADMINISTRATOR, Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Attendance devices restricted to operators and admins.');
    }
    return NextResponse.json(store.devices);
  }
  if (method === 'GET' && route === '/attendance/summary/me') {
    return NextResponse.json({ percentage: 91.5, total: 48, present: 44, shortage: false });
  }
  if (method === 'GET' && route === '/attendance/timetable') {
    return NextResponse.json([
      { id: 'tt-1', dayOfWeek: 1, period: 1, room: 'LH-201', subject: { code: 'CS3451', name: 'Operating Systems' }, section: { name: 'CSE-A' } },
      { id: 'tt-2', dayOfWeek: 2, period: 2, room: 'LH-202', subject: { code: 'CS3491', name: 'Artificial Intelligence' }, section: { name: 'CSE-A' } },
    ]);
  }
  if (method === 'POST' && route === '/attendance/timetable') {
    if (![Role.HOD, Role.INSTITUTION_SUPER_ADMIN, Role.PROGRAMME_COORDINATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to publish timetable entries.');
    }
    const body = await readJsonBody<{ sectionId: string; subjectId: string; facultyId: string; dayOfWeek: number; period: number; room: string }>(req);
    recordAudit(store, auth.sub, 'TIMETABLE_SLOT_CREATED', 'TimetableEntry', body.room || 'LH-201');
    return NextResponse.json({ id: randomUUID(), ...body });
  }
  if (method === 'POST' && route === '/attendance/qr/scan') {
    const body = await readJsonBody<{ sessionId?: string; qrToken?: string }>(req);
    if (!body.qrToken?.startsWith('PEC-QR-')) return jsonError(400, 'Invalid or expired classroom QR token.');
    return NextResponse.json({ ok: true, status: 'PRESENT' });
  }
  if (method === 'POST' && route === '/attendance/corrections') {
    const body = await readJsonBody<{ recordId: string; newStatus: string; reason: string }>(req);
    recordAudit(store, auth.sub, 'ATTENDANCE_CORRECTION_REQUESTED', 'AttendanceCorrection', body.recordId || 'rec-1');
    return NextResponse.json({ id: randomUUID(), ...body, status: 'PENDING' });
  }
  if (method === 'POST' && route === '/attendance/exemptions') {
    if (![Role.HOD, Role.CLASS_ADVISOR, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN].includes(auth.role)) {
      return jsonError(403, 'Not authorized to grant attendance exemptions.');
    }
    const body = await readJsonBody<{ studentId: string; category: string }>(req);
    recordAudit(store, auth.sub, 'ATTENDANCE_EXEMPTION_LOGGED', 'AttendanceExemption', body.studentId || 'stu-1');
    return NextResponse.json({ id: randomUUID(), ...body, effectivePctAdjustment: 10 });
  }

  const marksStaffRoles = [
    Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.FACULTY, Role.CLASS_ADVISOR, Role.PROGRAMME_COORDINATOR,
    Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.PRINCIPAL, Role.DEAN, Role.INTERNAL_AUDITOR,
  ];
  if (method === 'GET' && route === '/marks/assessments') {
    if (auth.role === Role.STUDENT || auth.role === Role.PARENT) {
      const allowedIds = resolveAllowedStudentIds(store, auth);
      return NextResponse.json(
        store.assessments.map((a) => ({
          ...a,
          marks: a.marks.filter((m) => m.state === 'PUBLISHED' && allowedIds.has(m.studentId)),
        })),
      );
    }
    if (!marksStaffRoles.includes(auth.role)) {
      return jsonError(403, 'You do not have permission to view assessment mark sheets.');
    }
    return NextResponse.json(store.assessments);
  }
  if (method === 'POST' && route === '/marks/entry') {
    if (![Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only faculty or exam staff can enter draft marks.');
    }
    const body = await readJsonBody<{ assessmentId: string; studentId: string; score: number }>(req);
    if (typeof body.score !== 'number' || body.score < 0 || body.score > 100) {
      return jsonError(400, 'Score must be between 0 and 100.');
    }
    const a = store.assessments.find((x) => x.id === body.assessmentId) ?? store.assessments[0];
    const mk = { id: randomUUID(), studentId: body.studentId, camScore: Math.round(body.score * 0.4), eseScore: Math.round(body.score * 0.6), score: body.score, state: 'DRAFT', version: 1 };
    a.marks.push(mk);
    recordAudit(store, auth.sub, 'MARK_DRAFT_ENTERED', 'AssessmentMark', mk.id);
    return NextResponse.json(mk);
  }
  if (method === 'POST' && /^\/marks\/[^/]+\/state$/.test(route)) {
    const body = await readJsonBody<{ state: string }>(req);
    const nextState = String(body.state || '').toUpperCase();
    if (nextState === 'PUBLISHED' && ![Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Only Controller of Examinations or Principal can publish marks.');
    }
    if (nextState === 'HOD_APPROVED' && ![Role.HOD, Role.DEAN, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only HOD, Dean, Principal, or Admin can approve marks.');
    }
    if (nextState === 'EXAM_CELL_VALIDATED' && ![Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only Exam Cell Staff or Controller of Examinations can verify marks.');
    }
    if (!marksStaffRoles.includes(auth.role) || auth.role === Role.INTERNAL_AUDITOR) {
      return jsonError(403, 'Not authorized to modify mark state.');
    }
    for (const a of store.assessments) {
      const m = a.marks.find((x) => x.id === segments[1]);
      if (m) {
        m.state = nextState;
        recordAudit(store, auth.sub, `MARK_STATE_${nextState}`, 'AssessmentMark', m.id);
        return NextResponse.json(m);
      }
    }
    return jsonError(404, 'Mark entry not found.');
  }
  if (method === 'GET' && route === '/marks/student/me') {
    const allowedIds = resolveAllowedStudentIds(store, auth);
    const out: Array<Record<string, unknown>> = [];
    for (const a of store.assessments) {
      for (const m of a.marks) {
        const permitted =
          m.state === 'PUBLISHED' &&
          (allowedIds.has(m.studentId) || [Role.INSTITUTION_SUPER_ADMIN, Role.EXAM_CONTROLLER, Role.PRINCIPAL].includes(auth.role));
        if (permitted) {
          out.push({
            ...m,
            assessmentName: a.name,
            maxMarks: a.maxMarks,
            grade: m.score >= 90 ? 'O' : m.score >= 80 ? 'A+' : m.score >= 70 ? 'A' : m.score >= 60 ? 'B+' : 'B',
            points: m.score >= 90 ? 10 : m.score >= 80 ? 9 : m.score >= 70 ? 8 : m.score >= 60 ? 7 : 6,
          });
        }
      }
    }
    return NextResponse.json(out);
  }
  if (method === 'GET' && route === '/marks/ai-scans') {
    if (!marksStaffRoles.includes(auth.role)) return jsonError(403, 'AI mark scans are restricted to faculty and exam staff.');
    return NextResponse.json(store.aiScans);
  }
  if (method === 'POST' && /^\/marks\/ai-scans\/[^/]+$/.test(route)) {
    if (![Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only teaching or exam staff can upload AI marksheets.');
    }
    const fd = await req.formData();
    const f = fd.get('file');
    if (!(f instanceof File) || f.size === 0 || f.size > MAX_FILE_BYTES) {
      return jsonError(400, 'Please select a valid scanned image or PDF (max 10 MB).');
    }
    const mimeType = (f.type || 'application/octet-stream').toLowerCase();
    const cleanName = path.basename(f.name || 'marksheet.png').replace(/[^a-zA-Z0-9._-]/g, '_');
    const ext = path.extname(cleanName).toLowerCase();
    const buf = Buffer.from(await f.arrayBuffer());
    if (!['.png', '.jpg', '.jpeg', '.webp', '.pdf'].includes(ext) || !validateFileMagicBytes(buf, mimeType, ext)) {
      return jsonError(400, 'Marksheet upload must be a valid PNG, JPG, WEBP, or PDF.');
    }
    const scan = {
      id: randomUUID(),
      fileName: cleanName,
      templateId: 'PEC-TMPL-2024-V1',
      status: 'EXTRACTED_PENDING_REVIEW',
      extractions: store.aiScans[0].extractions,
    };
    store.aiScans.unshift(scan);
    recordAudit(store, auth.sub, 'AI_MARKSHEET_UPLOADED', 'AiScan', scan.id);
    return NextResponse.json({ upload: scan });
  }
  if (method === 'POST' && /^\/marks\/ai-scans\/[^/]+\/approve$/.test(route)) {
    if (![Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only faculty or exam staff can approve AI extracted marks.');
    }
    const scan = store.aiScans.find((s) => s.id === segments[2]);
    if (!scan) return jsonError(404, 'AI scan not found.');
    scan.status = 'APPROVED';
    recordAudit(store, auth.sub, 'AI_SCAN_HUMAN_APPROVED', 'AiScan', scan.id);
    return NextResponse.json({ ok: true });
  }

  // 9. RBAC, POLICIES, SERVICES & OPS
  if (method === 'GET' && route === '/rbac/matrix') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'RBAC matrix is restricted to Admin, Principal, IT Admin, and Internal Auditor.');
    }
    return NextResponse.json({
      roles: Object.values(Role).map((code) => ({ id: code, code, name: ROLE_DISPLAY_NAMES[code], isPrivileged: false })),
      permissions: [
        { id: 'perm-stu-v', moduleKey: 'students', action: 'VIEW' },
        { id: 'perm-stu-e', moduleKey: 'students', action: 'EDIT' },
        { id: 'perm-att-c', moduleKey: 'attendance', action: 'CREATE' },
        { id: 'perm-att-a', moduleKey: 'attendance', action: 'APPROVE' },
        { id: 'perm-mk-e', moduleKey: 'marks', action: 'EDIT_DRAFT' },
        { id: 'perm-mk-p', moduleKey: 'marks', action: 'PUBLISH' },
        { id: 'perm-rb-c', moduleKey: 'rbac', action: 'CONFIGURE' },
      ],
      rolePermissions: [],
      userRoles: store.delegations,
      scopeAssignments: [],
      history: store.auditLogs.slice(0, 12).map((a) => ({ id: a.id, roleCode: auth.role, event: a.action, reason: a.entity, createdAt: a.createdAt })),
    });
  }
  if (method === 'POST' && route === '/rbac/role-permission') {
    if (auth.role !== Role.INSTITUTION_SUPER_ADMIN) return jsonError(403, 'Only College Super Admin can configure permissions.');
    const body = await readJsonBody<{ roleId: string; permissionId: string; scope: string }>(req);
    recordAudit(store, auth.sub, 'RBAC_PERMISSION_ASSIGNED', 'RolePermission', body.permissionId);
    return NextResponse.json({ id: randomUUID(), ...body });
  }
  if (method === 'DELETE' && /^\/rbac\/role-permission\/[^/]+$/.test(route)) {
    if (auth.role !== Role.INSTITUTION_SUPER_ADMIN) return jsonError(403, 'Only College Super Admin can revoke permissions.');
    recordAudit(store, auth.sub, 'RBAC_PERMISSION_REMOVED', 'RolePermission', segments[2]);
    return NextResponse.json({ removed: true });
  }
  if (method === 'POST' && /^\/rbac\/revoke\/[^/]+$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL].includes(auth.role)) return jsonError(403, 'Only Super Admin or Principal can revoke delegations.');
    const del = store.delegations.find((d) => d.id === segments[2]);
    if (del) del.revokedAt = new Date().toISOString();
    recordAudit(store, auth.sub, 'ROLE_REVOKED', 'UserRoleAssignment', segments[2]);
    return NextResponse.json({ ok: true });
  }
  if (method === 'POST' && route === '/rbac/delegate') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Only College Super Admin or Principal can delegate roles.');
    }
    const body = await readJsonBody<{ userId: string; roleCode: Role; reason: string }>(req);
    if (!Object.values(Role).includes(body.roleCode) || body.roleCode === Role.PLATFORM_OWNER) {
      return jsonError(403, 'Cannot delegate Platform Owner or invalid role.');
    }
    const u = store.users.find((x) => x.id === body.userId && x.institutionId === auth.institutionId);
    if (!u) return jsonError(404, 'User not found.');
    if (!u.secondaryRoles.includes(body.roleCode)) u.secondaryRoles.push(body.roleCode);
    store.delegations.unshift({ id: randomUUID(), isDelegated: true, expiresAt: null, revokedAt: null, user: { fullName: u.fullName, email: u.email }, role: { code: body.roleCode } });
    recordAudit(store, auth.sub, 'ROLE_DELEGATED', 'User', u.id);
    return NextResponse.json({ ok: true });
  }
  if (method === 'POST' && route === '/rbac/roles') {
    if (auth.role !== Role.INSTITUTION_SUPER_ADMIN) return jsonError(403, 'Only College Super Admin can configure role definitions.');
    const body = await readJsonBody<{ code: string; name: string; description: string }>(req);
    recordAudit(store, auth.sub, 'ROLE_DEFINITION_SAVED', 'RoleDefinition', body.code);
    return NextResponse.json({ id: randomUUID(), code: body.code, name: body.name, description: body.description });
  }
  if (method === 'POST' && route === '/rbac/scopes') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.HOD].includes(auth.role)) return jsonError(403, 'Not authorized to assign data scopes.');
    const body = await readJsonBody<{ userId: string; roleCode: Role; scope: string; targetId: string; label?: string }>(req);
    recordAudit(store, auth.sub, 'USER_SCOPE_ASSIGNED', 'UserScopeAssignment', body.targetId);
    return NextResponse.json({ id: randomUUID(), ...body });
  }
  if (method === 'GET' && route === '/marketing/campaigns') {
    if (![Role.DIGITAL_MARKETING, Role.INSTITUTION_SUPER_ADMIN, Role.MANAGEMENT_ADMIN, Role.PRINCIPAL, Role.ADMISSION_OFFICER, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Marketing workspace restricted.');
    }
    return NextResponse.json([
      {
        id: 'cmp-fallback-1',
        code: 'PEC-TNEA-WEB-26',
        name: 'TNEA Engineering Search 2026',
        channel: 'Search & Portal',
        sourceTag: 'PEC Website',
        intakeYear: '2026-27',
        budgetPaise: 5000000,
        status: 'ACTIVE',
        totalSpendPaise: 1500000,
        attributedLeads: 0,
        admittedCount: 0,
        conversionRatePct: null,
      },
    ]);
  }
  if (method === 'GET' && route === '/marketing/reports/funnel') {
    if (![Role.DIGITAL_MARKETING, Role.INSTITUTION_SUPER_ADMIN, Role.MANAGEMENT_ADMIN, Role.PRINCIPAL, Role.ADMISSION_OFFICER, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Marketing funnel restricted.');
    }
    const leads = store.enquiries.filter((e) => e.institutionId === auth.institutionId).length;
    const suppressed = auth.role === Role.DIGITAL_MARKETING && leads > 0 && leads < 5;
    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      cohort: '2026-27',
      attributionModel: 'UTM Source Aggregate',
      currency: 'INR',
      smallGroupThreshold: 5,
      totals: {
        totalCampaigns: 1,
        totalSpendPaise: 1500000,
        totalLeads: suppressed ? 0 : leads,
        totalAdmitted: 0,
        overallConversionRate: suppressed ? 'SUPPRESSED_K5' : '0.0%',
        costPerLeadPaise: suppressed || leads === 0 ? null : Math.round(1500000 / leads),
        costPerAdmissionPaise: null,
      },
      sourceBreakdown: [],
      campaignMetrics: [],
    });
  }
  if (method === 'GET' && route === '/grc/dashboard') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.INTERNAL_AUDITOR, Role.IT_ADMINISTRATOR, Role.PRINCIPAL, Role.REGISTRAR].includes(auth.role)) {
      return jsonError(403, 'GRC workspace restricted.');
    }
    return NextResponse.json({
      summary: { controlsTotal: 3, openRisks: 2, unassessedRisks: 0, openFindings: 1, activeExceptions: 0, expiredExceptions: 0, pendingReviewItems: 1, activeIncidents: 0, pendingPatches: 0 },
      operatingCalendar: [{ cadence: 'Monthly', focus: 'Access recertification & exception expiry check', status: 'ACTIVE' }],
      controls: [],
      risks: [],
      obligations: [],
      findings: [],
      exceptions: [],
      accessReviews: [],
      incidents: [],
      patches: [],
    });
  }
  if (method === 'GET' && route === '/rbac/dynamic/overview') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL, Role.INTERNAL_AUDITOR, Role.PLATFORM_OWNER].includes(auth.role)) {
      return jsonError(403, 'Dynamic Access overview restricted.');
    }
    return NextResponse.json({
      institution: { id: auth.institutionId, code: 'PEC01', name: 'Prathyusha Engineering College', policyRevision: 1 },
      modules: [],
      scopes: {},
      protectedModules: ['W01', 'W02', 'W03', 'W06', 'W07', 'W12', 'G07'],
      builtInTemplates: [],
      customRoles: [],
      changeRequests: [],
      users: store.users.filter((u) => u.institutionId === auth.institutionId).map((u) => ({ id: u.id, fullName: u.fullName, email: u.email, role: u.role, isActive: u.isActive })),
    });
  }
  if (method === 'GET' && route === '/rbac/audit/outbox') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.INTERNAL_AUDITOR, Role.IT_ADMINISTRATOR, Role.PLATFORM_OWNER].includes(auth.role)) {
      return jsonError(403, 'Audit outbox restricted.');
    }
    return NextResponse.json({ counts: { pending: 0, delivered: store.auditLogs.length, failed: 0 }, recent: [] });
  }
  if (method === 'DELETE' && /^\/rbac\/scopes\/[^/]+$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.HOD].includes(auth.role)) return jsonError(403, 'Not authorized to revoke scopes.');
    recordAudit(store, auth.sub, 'USER_SCOPE_REVOKED', 'UserScopeAssignment', segments[2]);
    return NextResponse.json({ removed: true });
  }
  if (method === 'GET' && route === '/policies') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN, Role.REGISTRAR, Role.HOD, Role.EXAM_CONTROLLER, Role.INTERNAL_AUDITOR, Role.FACULTY].includes(auth.role)) {
      return jsonError(403, 'Policies read restricted.');
    }
    return NextResponse.json(store.policies);
  }
  if (method === 'POST' && route === '/policies') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.DEAN, Role.EXAM_CONTROLLER].includes(auth.role)) {
      return jsonError(403, 'Only leadership or COE can create draft policies.');
    }
    const body = await readJsonBody<{ policyCode: string; category: string; title: string; officialSource: string; sourceVersion: string; rulesJson?: Record<string, unknown> }>(req);
    const code = (body.policyCode || 'POL-CUSTOM').toUpperCase();
    const existing = store.policies.find((p) => p.policyCode === code);
    const nextVer = {
      id: randomUUID(),
      versionNumber: (existing?.versions.length ?? 0) + 1,
      status: 'AWAITING_CONFIRMATION',
      rulesJson: body.rulesJson ?? {},
    };
    if (existing) {
      existing.versions.unshift(nextVer);
      existing.status = 'AWAITING_CONFIRMATION';
    } else {
      store.policies.unshift({
        id: randomUUID(),
        policyCode: code,
        category: body.category || 'ATTENDANCE',
        title: body.title || code,
        officialSource: body.officialSource || 'PEC Institutional Policy',
        status: 'AWAITING_CONFIRMATION',
        versions: [nextVer],
      });
    }
    recordAudit(store, auth.sub, 'POLICY_VERSION_CREATED', 'PolicyVersion', nextVer.id);
    return NextResponse.json({ policyCode: code, version: nextVer });
  }
  if (method === 'GET' && route === '/requests/workflows') {
    return NextResponse.json(store.workflows);
  }
  if (method === 'POST' && route === '/requests/workflows') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN, Role.HOD, Role.EXAM_CONTROLLER, Role.ACCOUNTS_MANAGER, Role.REGISTRAR, Role.PROGRAMME_COORDINATOR].includes(auth.role)) {
      return jsonError(403, 'Not authorized to initiate approval workflows.');
    }
    const body = await readJsonBody<{ entityType: string; entityId: string; approverRoles: string[] }>(req);
    const wf = {
      id: randomUUID(),
      entityType: body.entityType || 'GENERAL_APPROVAL',
      entityId: body.entityId || 'REF-1',
      status: 'PENDING',
      initiatedBy: auth.sub,
      createdAt: new Date().toISOString(),
      steps: (body.approverRoles?.length ? body.approverRoles : ['HOD', 'PRINCIPAL']).map((r, i) => ({
        id: randomUUID(),
        stepOrder: i + 1,
        approverRole: r,
        decision: 'PENDING',
        remarks: null,
      })),
    };
    store.workflows.unshift(wf);
    recordAudit(store, auth.sub, 'WORKFLOW_CREATED', 'ApprovalWorkflow', wf.id);
    return NextResponse.json(wf);
  }
  if (method === 'POST' && /^\/requests\/workflows\/[^/]+\/advance$/.test(route)) {
    const wf = store.workflows.find((w) => w.id === segments[2]);
    if (!wf) return jsonError(404, 'Approval workflow not found.');
    const body = await readJsonBody<{ decision?: 'APPROVED' | 'REJECTED' | 'ESCALATED'; remarks?: string; resubmit?: boolean }>(req);
    if (body.resubmit) {
      if (wf.status !== 'REJECTED') return jsonError(400, 'Only rejected workflows can be resubmitted.');
      wf.steps.forEach((s) => { s.decision = 'PENDING'; s.remarks = null; });
      wf.status = 'PENDING';
      return NextResponse.json(wf);
    }
    const activeStep = wf.steps.find((s) => s.decision === 'PENDING');
    if (!activeStep) return jsonError(400, 'No pending step remaining.');
    if (wf.initiatedBy === auth.sub) return jsonError(403, 'Initiator cannot approve their own workflow.');
    const override = wf.status === 'ESCALATED' && [Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role);
    if (activeStep.approverRole !== auth.role && !override) {
      return jsonError(403, `Step ${activeStep.stepOrder} requires role ${activeStep.approverRole}`);
    }
    const dec = body.decision || 'APPROVED';
    activeStep.decision = dec;
    activeStep.remarks = body.remarks ?? null;
    if (dec === 'REJECTED') {
      wf.status = 'REJECTED';
    } else if (dec === 'ESCALATED') {
      wf.status = 'ESCALATED';
      if (!wf.steps.some((s) => s.decision === 'PENDING' && s.approverRole === 'PRINCIPAL')) {
        wf.steps.push({ id: randomUUID(), stepOrder: wf.steps.length + 1, approverRole: 'PRINCIPAL', decision: 'PENDING', remarks: null });
      }
    } else {
      wf.status = wf.steps.some((s) => s.decision === 'PENDING') ? 'IN_PROGRESS' : 'APPROVED';
    }
    recordAudit(store, auth.sub, `WORKFLOW_STEP_${dec}`, 'ApprovalWorkflow', wf.id);
    return NextResponse.json(wf);
  }
  if (method === 'GET' && route === '/policies/compliance') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN, Role.HOD, Role.EXAM_CONTROLLER, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Policy engine restricted to academic leadership and auditors.');
    }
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
    if (![Role.DEAN, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only Dean Academics, Principal, or College Super Admin can approve policies.');
    }
    const verId = segments[2];
    const body = await readJsonBody<{ decision: string }>(req);
    for (const p of store.policies) {
      const v = p.versions.find((x) => x.id === verId);
      if (v) {
        p.status = body.decision === 'APPROVED' ? 'ACTIVE' : 'DRAFT';
        v.status = p.status;
      }
    }
    recordAudit(store, auth.sub, `POLICY_${body.decision}`, 'PolicyVersion', verId);
    return NextResponse.json({ ok: true });
  }

  if (method === 'GET' && route === '/services/dashboard') {
    const baseNotifs = store.notifications.slice(0, 5);
    if (auth.role === Role.PLATFORM_OWNER || auth.role === Role.IT_ADMINISTRATOR) {
      return NextResponse.json({
        role: auth.role,
        students: 0,
        enquiries: 0,
        openComplaints: 0,
        pendingFees: 0,
        devicesTotal: store.devices.length,
        devicesOnline: store.devices.filter((d) => d.status === 'ONLINE').length,
        modulesEnabled: store.modules.filter((m) => m.enabled).length,
        notifications: baseNotifs,
        recentActivity: store.auditLogs.slice(0, 5).map((a) => ({ time: a.createdAt, title: `${a.action} • ${a.entity}`, actor: 'System' })),
      });
    }
    const messAvgRating =
      store.messFeedback.length > 0
        ? Math.round((store.messFeedback.reduce((s, m) => s + m.rating, 0) / store.messFeedback.length) * 10) / 10
        : 0;
    const collectedPaise = store.invoices.reduce((s, i) => s + i.paidPaise, 0);
    const pendingFeePaise = store.invoices
      .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL' || i.status === 'OVERDUE')
      .reduce((s, i) => s + Math.max(0, i.amountPaise - i.paidPaise), 0);

    return NextResponse.json({
      role: auth.role,
      students: store.students.length,
      facultyCount: 12,
      departmentsCount: 3,
      enquiries: store.enquiries.length,
      openComplaints: store.complaints.filter((c) => c.status !== 'RESOLVED').length,
      pendingFees: store.invoices.filter((i) => i.status === 'PENDING').length,
      collectedPaise,
      pendingFeePaise,
      myAttendancePct: 91,
      publishedMarks: store.assessments[0]?.marks.filter((m) => m.state === 'PUBLISHED').length ?? 0,
      pendingApprovals: store.workflows.filter((w) => w.status !== 'APPROVED').length,
      assessmentsCount: store.assessments.length,
      pendingMarksApprovals: store.assessments.flatMap((a) => a.marks).filter((m) => m.state === 'FACULTY_VERIFIED' || m.state === 'HOD_APPROVED').length,
      publishedMarksCount: store.assessments.flatMap((a) => a.marks).filter((m) => m.state === 'PUBLISHED').length,
      libraryBooks: store.libraryBooks.length,
      libraryIssued: 1,
      hostelAllocated: store.hostelAllocations.length,
      transportRoutes: store.transportRoutes.length,
      drives: store.placementDrives.length,
      messFeedbackCount: store.messFeedback.length,
      messAvgRating,
      devicesOnline: store.devices.filter((d) => d.status === 'ONLINE').length,
      devicesTotal: store.devices.length,
      notifications: baseNotifs,
      recentActivity: store.auditLogs.slice(0, 5).map((a) => ({ time: a.createdAt, title: `${a.action} • ${a.entity}`, actor: 'Institutional Log' })),
    });
  }
  if (method === 'GET' && route === '/services/reports/summary') {
    const allowedReportRoles = [
      Role.INSTITUTION_SUPER_ADMIN,
      Role.MANAGEMENT_ADMIN,
      Role.PRINCIPAL,
      Role.VICE_PRINCIPAL,
      Role.DEAN,
      Role.REGISTRAR,
      Role.HOD,
      Role.PROGRAMME_COORDINATOR,
      Role.EXAM_CONTROLLER,
      Role.ADMISSION_OFFICER,
      Role.ACCOUNTS_MANAGER,
      Role.INTERNAL_AUDITOR,
    ];
    if (!allowedReportRoles.includes(auth.role)) {
      return jsonError(403, 'Reports export is restricted to authorized governance and leadership roles.');
    }
    const instStudents = store.students.filter((s) => s.institutionId === auth.institutionId);
    const depts = auth.role === Role.HOD ? ['CSE'] : ['CSE', 'ECE', 'AI&DS'];
    return NextResponse.json({
      scopeApplied: auth.role === Role.HOD ? 'DEPARTMENT' : 'INSTITUTION',
      studentsCount: auth.role === Role.HOD ? instStudents.filter((s) => s.section.name.startsWith('CSE')).length : instStudents.length,
      activeStudentsCount: auth.role === Role.HOD ? instStudents.filter((s) => s.section.name.startsWith('CSE')).length : instStudents.length,
      attendanceShortagePct: 12,
      totalSessions: 48,
      examSummary: { gradedRecords: 40, passCount: 37, arrearsCount: 3, passRatePct: 93 },
      financeSummary: [
        Role.INSTITUTION_SUPER_ADMIN,
        Role.MANAGEMENT_ADMIN,
        Role.PRINCIPAL,
        Role.ACCOUNTS_MANAGER,
        Role.INTERNAL_AUDITOR,
      ].includes(auth.role)
        ? {
            visible: true,
            billedPaise: store.invoices.filter((i) => i.status !== 'CANCELLED').reduce((s, i) => s + i.amountPaise, 0),
            collectedPaise: store.invoices.reduce((s, i) => s + i.paidPaise, 0),
            pendingPaise: store.invoices
              .filter((i) => i.status === 'PENDING' || i.status === 'PARTIAL' || i.status === 'OVERDUE')
              .reduce((s, i) => s + Math.max(0, i.amountPaise - i.paidPaise), 0),
          }
        : { visible: false },
      admissionsSummary: [
        Role.INSTITUTION_SUPER_ADMIN,
        Role.MANAGEMENT_ADMIN,
        Role.PRINCIPAL,
        Role.ADMISSION_OFFICER,
        Role.INTERNAL_AUDITOR,
      ].includes(auth.role)
        ? {
            visible: true,
            totalEnquiries: store.enquiries.length,
            admittedCount: store.enquiries.filter((e) => e.stage === 'ADMITTED').length,
          }
        : { visible: false },
      departments: depts.map((code, idx) => ({
        id: `dept-${idx + 1}`,
        code,
        name: code === 'CSE' ? 'Computer Science and Engineering' : code === 'ECE' ? 'Electronics and Communication' : 'AI and Data Science',
        studentCount: code === 'CSE' ? instStudents.length : 120,
        shortageCount: code === 'CSE' ? 1 : 0,
      })),
    });
  }
  if (method === 'GET' && route === '/services/notifications') {
    return NextResponse.json(store.notifications);
  }
  if (method === 'GET' && route === '/services/invoices') {
    if (auth.role === Role.STUDENT || auth.role === Role.PARENT) {
      const allowedIds = resolveAllowedStudentIds(store, auth);
      return NextResponse.json(store.invoices.filter((i) => allowedIds.has(i.studentId)));
    }
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Fee ledgers are restricted to Accounts, Principal, Management, or the student/parent.');
    }
    return NextResponse.json(store.invoices);
  }
  if (method === 'POST' && /^\/services\/invoices\/[^/]+\/pay-counter$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF].includes(auth.role)) {
      return jsonError(403, 'Only Accounts Staff/Manager can record counter payments.');
    }
    const inv = store.invoices.find((i) => i.id === segments[2]);
    if (!inv) return jsonError(404, 'Invoice not found.');
    inv.status = 'PAID';
    inv.paidPaise = inv.amountPaise;
    inv.receiptNo = `RCP-PEC01-${Math.floor(1000 + Math.random() * 9000)}`;
    recordAudit(store, auth.sub, 'COUNTER_FEE_PAID', 'FeeInvoice', inv.id);
    return NextResponse.json(inv);
  }
  if (method === 'POST' && /^\/services\/invoices\/[^/]+\/cancel$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Only Accounts Manager or Principal can approve receipt cancellation');
    }
    const inv = store.invoices.find((i) => i.id === segments[2]);
    if (!inv) return jsonError(404, 'Invoice not found.');
    const _reason = await readJsonBody<{ reason?: string }>(req);
    void _reason;
    inv.status = 'CANCELLED';
    inv.paidPaise = 0;
    recordAudit(store, auth.sub, 'FEE_RECEIPT_CANCELLED', 'FeeInvoice', inv.id);
    return NextResponse.json(inv);
  }
  if (method === 'GET' && route === '/services/complaints') {
    if (auth.role === Role.GRIEVANCE_OFFICER) {
      return NextResponse.json(store.complaints.filter((c) => c.reporterId === auth.sub || c.escalated));
    }
    const canViewAll = [Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.HOD, Role.HOSTEL_WARDEN, Role.MESS_MANAGER, Role.INTERNAL_AUDITOR].includes(auth.role);
    return NextResponse.json(canViewAll ? store.complaints : store.complaints.filter((c) => c.reporterId === auth.sub));
  }
  if (method === 'POST' && route === '/services/complaints') {
    const body = await readJsonBody<{ category: string; description: string }>(req);
    if (!body.description?.trim()) return jsonError(400, 'Complaint description is required.');
    const c = { id: randomUUID(), reporterId: auth.sub, category: body.category || 'General', description: body.description.trim(), status: 'OPEN', escalated: false, createdAt: new Date().toISOString() };
    store.complaints.unshift(c);
    recordAudit(store, auth.sub, 'COMPLAINT_CREATED', 'Complaint', c.id);
    return NextResponse.json(c);
  }
  if (method === 'POST' && /^\/services\/complaints\/[^/]+\/escalate$/.test(route)) {
    const c = store.complaints.find((x) => x.id === segments[2]);
    if (!c) return jsonError(404, 'Complaint not found.');
    const canEsc = [Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.HOD].includes(auth.role) || c.reporterId === auth.sub;
    if (!canEsc) return jsonError(403, 'Not authorized to escalate this complaint.');
    c.escalated = true;
    c.status = 'ESCALATED';
    return NextResponse.json(c);
  }
  if (method === 'POST' && /^\/services\/complaints\/[^/]+\/assign$/.test(route)) {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.HOD, Role.HOSTEL_WARDEN].includes(auth.role)) {
      return jsonError(403, 'Not authorized to assign complaints.');
    }
    const c = store.complaints.find((x) => x.id === segments[2]);
    if (c) c.status = 'ASSIGNED';
    return NextResponse.json(c ?? { ok: true });
  }
  if (method === 'POST' && /^\/services\/complaints\/[^/]+\/updates$/.test(route)) {
    const c = store.complaints.find((x) => x.id === segments[2]);
    const body = await readJsonBody<{ message: string; resolve?: boolean }>(req);
    if (c && body.resolve) c.status = 'RESOLVED';
    recordAudit(store, auth.sub, body.resolve ? 'COMPLAINT_RESOLVED' : 'COMPLAINT_UPDATED', 'Complaint', segments[2]);
    return NextResponse.json({ id: randomUUID(), message: body.message, status: c?.status || 'OPEN' });
  }
  if (method === 'GET' && route === '/services/mess-menus') {
    return NextResponse.json([
      { id: 'mm-1', dayOfWeek: 1, mealType: 'LUNCH', items: 'Sambar Rice, Poriyal, Curd & Fryums' },
    ]);
  }
  if (method === 'POST' && route === '/services/mess-menus') {
    if (![Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Mess Manager.');
    const body = await readJsonBody<{ dayOfWeek: number; mealType: string; items: string }>(req);
    recordAudit(store, auth.sub, 'MESS_MENU_UPDATED', 'MessMenu', body.mealType || 'LUNCH');
    return NextResponse.json({ id: randomUUID(), ...body });
  }
  if (method === 'GET' && route === '/services/mess-inspections') return NextResponse.json([]);
  if (method === 'POST' && route === '/services/mess-inspections') {
    if (![Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Mess/Hostel staff.');
    const body = await readJsonBody<{ hygieneScore: number; remarks?: string }>(req);
    return NextResponse.json({ id: randomUUID(), ...body, inspectedAt: new Date().toISOString() });
  }
  if (method === 'GET' && route === '/services/mess-feedback') return NextResponse.json(store.messFeedback);
  if (method === 'POST' && route === '/services/mess-feedback') {
    const body = await readJsonBody<{ mealType: string; rating: number; comment: string }>(req);
    const rating = Math.min(5, Math.max(1, Number(body.rating) || 5));
    const m = { id: randomUUID(), mealType: String(body.mealType || 'LUNCH'), rating, comment: String(body.comment || '').slice(0, 500), createdAt: new Date().toISOString() };
    store.messFeedback.unshift(m);
    return NextResponse.json(m);
  }
  if (method === 'GET' && route === '/services/audit-logs') {
    if (![Role.INSTITUTION_SUPER_ADMIN, Role.PLATFORM_OWNER, Role.INTERNAL_AUDITOR, Role.PRINCIPAL].includes(auth.role)) {
      return jsonError(403, 'Audit logs are restricted to Super Admin, Principal, and Internal Auditor.');
    }
    return NextResponse.json(store.auditLogs);
  }
  if (method === 'GET' && route === '/services/search') {
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const items: Array<{ category: string; id: string; title: string; subtitle: string; route: string }> = [];
    if (auth.role === Role.STUDENT || auth.role === Role.PARENT) {
      const allowedIds = resolveAllowedStudentIds(store, auth);
      for (const s of store.students.filter((st) => allowedIds.has(st.id))) {
        if (!q || s.fullName.toLowerCase().includes(q) || s.registerNumber.toLowerCase().includes(q)) {
          items.push({ category: auth.role === Role.PARENT ? 'Linked Child' : 'My Profile', id: s.id, title: s.fullName, subtitle: `${s.registerNumber} • ${s.section.name}`, route: auth.role === Role.PARENT ? '/parent' : '/student' });
        }
      }
      return NextResponse.json(items.slice(0, 25));
    }
    if (auth.role === Role.DIGITAL_MARKETING) {
      return NextResponse.json([]);
    }
    if (![Role.MESS_MANAGER, Role.PLATFORM_OWNER].includes(auth.role)) {
      for (const s of store.students.filter((st) => st.institutionId === auth.institutionId)) {
        if (!q || s.fullName.toLowerCase().includes(q) || s.registerNumber.toLowerCase().includes(q)) {
          items.push({ category: 'Student', id: s.id, title: s.fullName, subtitle: `${s.registerNumber} • ${s.section.name}`, route: '/college-admin/people' });
        }
      }
    }
    if ([Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL].includes(auth.role)) {
      for (const e of store.enquiries.filter((en) => en.institutionId === auth.institutionId)) {
        if (!q || e.applicantName.toLowerCase().includes(q) || e.courseInterest.toLowerCase().includes(q)) {
          items.push({ category: 'Admission Enquiry', id: e.id, title: e.applicantName, subtitle: `${e.courseInterest} • ${e.stage}`, route: '/admissions-crm' });
        }
      }
    }
    return NextResponse.json(items.slice(0, 25));
  }

  if (method === 'GET' && route === '/ops/library/books') return NextResponse.json(store.libraryBooks);
  if (method === 'POST' && route === '/ops/library/issue') {
    if (![Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Librarian.');
    const body = await readJsonBody<{ bookId: string; studentId: string }>(req);
    const bk = store.libraryBooks.find((b) => b.id === body.bookId);
    if (!bk || bk.availCopies <= 0) return jsonError(400, 'Book not available for issue.');
    bk.availCopies -= 1;
    recordAudit(store, auth.sub, 'LIBRARY_BOOK_ISSUED', 'LibraryIssue', body.bookId);
    return NextResponse.json({ id: randomUUID(), ...body, issued: true });
  }
  if (method === 'POST' && /^\/ops\/library\/return\/[^/]+$/.test(route)) {
    if (![Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Librarian.');
    const bk = store.libraryBooks.find((b) => b.availCopies < b.totalCopies);
    if (bk) bk.availCopies += 1;
    recordAudit(store, auth.sub, 'LIBRARY_BOOK_RETURNED', 'LibraryIssue', segments[3]);
    return NextResponse.json({ id: segments[3], returnedAt: new Date().toISOString(), finePaise: 0 });
  }
  if (method === 'GET' && route === '/ops/hostel') {
    if (![Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.INTERNAL_AUDITOR].includes(auth.role)) {
      return jsonError(403, 'Hostel allocations are restricted to Hostel Warden and Admins.');
    }
    return NextResponse.json(store.hostelAllocations);
  }
  if (method === 'POST' && route === '/ops/hostel/allocate') {
    if (![Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Hostel Warden.');
    const body = await readJsonBody<{ studentId: string; hostelBlock: string; roomNumber: string }>(req);
    const stu = store.students.find((s) => s.id === body.studentId);
    const rec = { id: randomUUID(), block: body.hostelBlock, roomNo: body.roomNumber, studentName: stu?.fullName || body.studentId, status: 'ALLOCATED' };
    store.hostelAllocations.unshift(rec);
    recordAudit(store, auth.sub, 'HOSTEL_ALLOCATED', 'HostelAllocation', rec.id);
    return NextResponse.json(rec);
  }
  if (method === 'GET' && route === '/ops/transport') return NextResponse.json(store.transportRoutes);
  if (method === 'POST' && route === '/ops/transport/routes') {
    if (![Role.TRANSPORT_MANAGER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only Transport Manager or Admin can create routes.');
    }
    const body = await readJsonBody<{ routeCode: string; origin: string; vehicleNo: string }>(req);
    const r = { id: randomUUID(), routeCode: body.routeCode, origin: body.origin, vehicleNo: body.vehicleNo, capacity: 55 };
    store.transportRoutes.push(r);
    return NextResponse.json(r);
  }
  if (method === 'GET' && route === '/ops/placement/drives') return NextResponse.json(store.placementDrives);
  if (method === 'POST' && route === '/ops/placement/drives') {
    if (![Role.PLACEMENT_OFFICER, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) {
      return jsonError(403, 'Only Placement Officer or Admin can publish drives.');
    }
    const body = await readJsonBody<{ companyName: string; roleTitle: string; minCgpa: number; maxArrears: number }>(req);
    const d = { id: randomUUID(), companyName: body.companyName, roleTitle: body.roleTitle, minCgpa: body.minCgpa, maxArrears: body.maxArrears, driveDate: new Date().toISOString() };
    store.placementDrives.push(d);
    return NextResponse.json(d);
  }
  if (method === 'GET' && route === '/ops/certificates') {
    if (![Role.REGISTRAR, Role.ADMIN_OFFICER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.STUDENT].includes(auth.role)) {
      return jsonError(403, 'Certificates are restricted.');
    }
    return NextResponse.json(store.certificates);
  }
  if (method === 'POST' && route === '/ops/certificates') {
    if (![Role.STUDENT, Role.REGISTRAR, Role.ADMIN_OFFICER].includes(auth.role)) {
      return jsonError(403, 'Not authorized to request certificates.');
    }
    const body = await readJsonBody<{ studentId?: string; certType: string; purpose: string }>(req);
    const ownStudent = auth.role === Role.STUDENT ? store.students.find((s) => s.email === auth.email) : undefined;
    if (auth.role === Role.STUDENT && body.studentId && ownStudent && body.studentId !== ownStudent.id && body.studentId !== ownStudent.registerNumber) {
      return jsonError(403, 'Students can only request certificates for themselves.');
    }
    const rec = {
      id: randomUUID(),
      type: body.certType || 'Bonafide Certificate',
      studentName: ownStudent?.fullName ?? auth.fullName,
      registerNumber: ownStudent?.registerNumber ?? body.studentId ?? '111423104001',
      status: 'PENDING',
    };
    store.certificates.unshift(rec);
    recordAudit(store, auth.sub, 'CERTIFICATE_REQUESTED', 'CertificateRequest', rec.id);
    return NextResponse.json(rec);
  }
  if (method === 'POST' && /^\/ops\/certificates\/[^/]+\/decide$/.test(route)) {
    if (![Role.REGISTRAR, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN].includes(auth.role)) return jsonError(403, 'Restricted to Registrar/Admin.');
    const body = await readJsonBody<{ status: string }>(req);
    const rec = store.certificates.find((c) => c.id === segments[2]);
    if (rec) rec.status = body.status || 'ISSUED';
    recordAudit(store, auth.sub, 'CERTIFICATE_DECIDED', 'CertificateRequest', segments[2]);
    return NextResponse.json(rec ?? { ok: true });
  }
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
