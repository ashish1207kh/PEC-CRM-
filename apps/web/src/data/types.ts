import { Role } from '@campusone/shared-types';

export type ScreenStateKind =
  | 'normal'
  | 'loading'
  | 'empty'
  | 'error'
  | 'success'
  | 'no-permission'
  | 'not-on-campus'
  | 'server-unreachable'
  | 'session-expired'
  | 'unsaved-changes'
  | 'record-locked'
  | 'changed-by-someone-else'
  | 'partial-import-failure';

export interface StudentRecord {
  id: string;
  registerNumber: string;
  name: string;
  department: string;
  semester: number;
  section: string;
  email: string;
  parentName: string;
  parentId: string;
  attendancePct: number;
  cgpa: number;
  arrears: number;
  feeDueInr: number;
  cia1: number;
  cia2: number;
}

export interface FacultyRecord {
  id: string;
  empCode: string;
  name: string;
  department: string;
  designation: string;
  workloadHours: number;
  subjects: string[];
  hasDualRole?: boolean;
}

export interface SubjectRecord {
  id: string;
  code: string;
  title: string;
  department: string;
  semester: number;
  credits: number;
  facultyId: string;
}

export interface EnquiryRecord {
  id: string;
  applicantName: string;
  phone: string;
  email: string;
  department: string;
  source: string;
  stage: 'New' | 'Contacted' | 'Visit' | 'Applied' | 'Admitted' | 'Lost';
  counsellor: string;
  followUpDate: string;
  followUpStatus: 'Today' | 'Overdue' | 'Upcoming';
  lostReason?: string;
  notes: string[];
}

export interface TimetableSlot {
  id: string;
  day: 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri';
  period: number;
  subjectCode: string;
  facultyId: string;
  room: string;
  section: string;
}

export interface FeeInvoiceRecord {
  id: string;
  studentId: string;
  studentName: string;
  registerNumber: string;
  head: string;
  amountInr: number;
  status: 'Paid' | 'Pending';
  receiptNo?: string;
  paidDate?: string;
  mode?: 'Cash' | 'Cheque' | 'DD' | 'External Ref';
}

export interface ScreenDef {
  id: string;
  role: Role | 'ALL';
  route: string;
  title: string;
  purpose: string;
  navGroup: string;
  phase: string;
  bottomNav?: boolean;
}
