// Auto-generated from Master Prompt Section 2C & policy.json (30 roles x 80 modules x 6 actions = 14400 decisions)
import { Role } from './index';

export type CatalogAction = 'View' | 'Add' | 'Edit' | 'Delete' | 'Approve' | 'Export';
export type CatalogScopeCode = 'P' | 'T' | 'S' | 'B' | 'D' | 'G' | 'C' | 'L' | 'F' | 'K' | 'Q';

export interface CatalogModuleDef {
  code: string;
  group: string;
  name: string;
}

export interface CatalogRoleTemplate {
  index: number;
  roleCode: Role;
  name: string;
  path: string;
  grants: Record<string, string>;
}

export interface PolicyOracleRow {
  roleCode: Role;
  resource: string;
  action: CatalogAction;
  decision: 'ALLOW' | 'DENY';
  scopeCode: CatalogScopeCode | null;
  scopeValidator: string;
  testId: string;
}

export const LOCKED_PROTECTED_MODULES = ['W01', 'W02', 'W03', 'W06', 'W07', 'W12', 'G07'] as const;

export const CATALOG_SCOPES: Record<CatalogScopeCode, { label: string; enumValue: string }> = {
  P: { label: 'Platform', enumValue: 'PLATFORM' },
  T: { label: 'Institution', enumValue: 'INSTITUTION' },
  S: { label: 'Self', enumValue: 'INDIVIDUAL' },
  B: { label: 'Delegated unit', enumValue: 'DELEGATED_UNIT' },
  D: { label: 'Department', enumValue: 'DEPARTMENT' },
  G: { label: 'Programme', enumValue: 'PROGRAMME' },
  C: { label: 'Class', enumValue: 'SECTION' },
  L: { label: 'Linked student', enumValue: 'LINKED_INDIVIDUAL' },
  F: { label: 'Assigned lead', enumValue: 'ASSIGNED_LEAD' },
  K: { label: 'Assigned case', enumValue: 'ASSIGNED_CASES' },
  Q: { label: 'Audit mandate', enumValue: 'AUDIT_MANDATE' },
};

export const CATALOG_ACTIONS: CatalogAction[] = ['View', 'Add', 'Edit', 'Delete', 'Approve', 'Export'];
export const CATALOG_ACTION_CHAR: Record<CatalogAction, string> = {
  View: 'v',
  Add: 'a',
  Edit: 'e',
  Delete: 'd',
  Approve: 'p',
  Export: 'x',
};

export const CATALOG_MODULES: CatalogModuleDef[] = [
  {
    "code": "W01",
    "group": "Workspace and administration",
    "name": "Dashboard and authorized search"
  },
  {
    "code": "W02",
    "group": "Workspace and administration",
    "name": "Own profile, MFA and preferences"
  },
  {
    "code": "W03",
    "group": "Workspace and administration",
    "name": "Tenant registry and provisioning"
  },
  {
    "code": "W04",
    "group": "Workspace and administration",
    "name": "Institution setup"
  },
  {
    "code": "W05",
    "group": "Workspace and administration",
    "name": "Users and lifecycle requests"
  },
  {
    "code": "W06",
    "group": "Workspace and administration",
    "name": "Role directory and policy drafts"
  },
  {
    "code": "W07",
    "group": "Workspace and administration",
    "name": "Scoped grant requests"
  },
  {
    "code": "W08",
    "group": "Workspace and administration",
    "name": "Departments and programmes"
  },
  {
    "code": "W09",
    "group": "Workspace and administration",
    "name": "Staff and teaching assignments"
  },
  {
    "code": "W10",
    "group": "Workspace and administration",
    "name": "Website pages and downloads"
  },
  {
    "code": "W11",
    "group": "Workspace and administration",
    "name": "Events and announcements"
  },
  {
    "code": "W12",
    "group": "Workspace and administration",
    "name": "Workspace membership selector"
  },
  {
    "code": "A01",
    "group": "Academics and examinations",
    "name": "Student academic records"
  },
  {
    "code": "A02",
    "group": "Academics and examinations",
    "name": "Guardian links and verification"
  },
  {
    "code": "A03",
    "group": "Academics and examinations",
    "name": "Registrations and certificates"
  },
  {
    "code": "A04",
    "group": "Academics and examinations",
    "name": "Calendar and regulations"
  },
  {
    "code": "A05",
    "group": "Academics and examinations",
    "name": "Curriculum and courses"
  },
  {
    "code": "A06",
    "group": "Academics and examinations",
    "name": "Class schedules"
  },
  {
    "code": "A07",
    "group": "Academics and examinations",
    "name": "Learning resources and assignments"
  },
  {
    "code": "A08",
    "group": "Academics and examinations",
    "name": "Student submissions"
  },
  {
    "code": "A09",
    "group": "Academics and examinations",
    "name": "Advising and mentoring notes"
  },
  {
    "code": "A10",
    "group": "Academics and examinations",
    "name": "Attendance sessions and roll call"
  },
  {
    "code": "A11",
    "group": "Academics and examinations",
    "name": "QR and RFID session operations"
  },
  {
    "code": "A12",
    "group": "Academics and examinations",
    "name": "Attendance corrections"
  },
  {
    "code": "A13",
    "group": "Academics and examinations",
    "name": "Exam schedules and registration"
  },
  {
    "code": "A14",
    "group": "Academics and examinations",
    "name": "AI scan and human review"
  },
  {
    "code": "A15",
    "group": "Academics and examinations",
    "name": "Draft marks and submission"
  },
  {
    "code": "A16",
    "group": "Academics and examinations",
    "name": "Submitted marks review"
  },
  {
    "code": "A17",
    "group": "Academics and examinations",
    "name": "Grading configuration and runs"
  },
  {
    "code": "A18",
    "group": "Academics and examinations",
    "name": "Publication and versioned reopen"
  },
  {
    "code": "A19",
    "group": "Academics and examinations",
    "name": "Published results and statements"
  },
  {
    "code": "A20",
    "group": "Academics and examinations",
    "name": "Academic outcome summaries"
  },
  {
    "code": "C01",
    "group": "Admissions and marketing",
    "name": "Campaigns and source catalogue"
  },
  {
    "code": "C02",
    "group": "Admissions and marketing",
    "name": "Attribution and spend entries"
  },
  {
    "code": "C03",
    "group": "Admissions and marketing",
    "name": "Campaign import batches"
  },
  {
    "code": "C04",
    "group": "Admissions and marketing",
    "name": "Aggregate funnel and campaign reports"
  },
  {
    "code": "C05",
    "group": "Admissions and marketing",
    "name": "Enquiry inbox and lead details"
  },
  {
    "code": "C06",
    "group": "Admissions and marketing",
    "name": "Assignment and reassignment"
  },
  {
    "code": "C07",
    "group": "Admissions and marketing",
    "name": "Six-stage pipeline"
  },
  {
    "code": "C08",
    "group": "Admissions and marketing",
    "name": "Counselling notes and call history"
  },
  {
    "code": "C09",
    "group": "Admissions and marketing",
    "name": "Follow-ups and campus visits"
  },
  {
    "code": "C10",
    "group": "Admissions and marketing",
    "name": "Contact preferences and suppression"
  },
  {
    "code": "C11",
    "group": "Admissions and marketing",
    "name": "Applications and applicant documents"
  },
  {
    "code": "C12",
    "group": "Admissions and marketing",
    "name": "Verification and handoff"
  },
  {
    "code": "C13",
    "group": "Admissions and marketing",
    "name": "Admission decision and conversion"
  },
  {
    "code": "C14",
    "group": "Admissions and marketing",
    "name": "Admissions imports and exports"
  },
  {
    "code": "F01",
    "group": "Finance and campus services",
    "name": "Fee structures and assessment"
  },
  {
    "code": "F02",
    "group": "Finance and campus services",
    "name": "Fee balances"
  },
  {
    "code": "F03",
    "group": "Finance and campus services",
    "name": "Counter collections"
  },
  {
    "code": "F04",
    "group": "Finance and campus services",
    "name": "Issued receipts and reprints"
  },
  {
    "code": "F05",
    "group": "Finance and campus services",
    "name": "Refund and adjustment requests"
  },
  {
    "code": "F06",
    "group": "Finance and campus services",
    "name": "Reconciliation and financial reports"
  },
  {
    "code": "S01",
    "group": "Finance and campus services",
    "name": "Service-specific student lookup"
  },
  {
    "code": "S02",
    "group": "Finance and campus services",
    "name": "Library catalogue"
  },
  {
    "code": "S03",
    "group": "Finance and campus services",
    "name": "Loans and returns"
  },
  {
    "code": "S04",
    "group": "Finance and campus services",
    "name": "Hostel rooms and allocations"
  },
  {
    "code": "S05",
    "group": "Finance and campus services",
    "name": "Transport routes and allocations"
  },
  {
    "code": "S06",
    "group": "Finance and campus services",
    "name": "Mess menus and participation"
  },
  {
    "code": "S07",
    "group": "Finance and campus services",
    "name": "Campus service requests"
  },
  {
    "code": "S08",
    "group": "Finance and campus services",
    "name": "Placement companies and drives"
  },
  {
    "code": "S09",
    "group": "Finance and campus services",
    "name": "Placement applications and outcomes"
  },
  {
    "code": "S10",
    "group": "Finance and campus services",
    "name": "Grievance submission and own case status"
  },
  {
    "code": "S11",
    "group": "Finance and campus services",
    "name": "Confidential casework and resolution"
  },
  {
    "code": "S12",
    "group": "Finance and campus services",
    "name": "Campus files and authorized downloads"
  },
  {
    "code": "S13",
    "group": "Finance and campus services",
    "name": "Own support tickets"
  },
  {
    "code": "S14",
    "group": "Finance and campus services",
    "name": "IT service desk and setup"
  },
  {
    "code": "S15",
    "group": "Finance and campus services",
    "name": "Campus operations summaries"
  },
  {
    "code": "G01",
    "group": "Governance, security and operations",
    "name": "Controls and obligations"
  },
  {
    "code": "G02",
    "group": "Governance, security and operations",
    "name": "Control tests and evidence"
  },
  {
    "code": "G03",
    "group": "Governance, security and operations",
    "name": "Risk and treatment register"
  },
  {
    "code": "G04",
    "group": "Governance, security and operations",
    "name": "Review campaigns and attestations"
  },
  {
    "code": "G05",
    "group": "Governance, security and operations",
    "name": "Findings and remediation"
  },
  {
    "code": "G06",
    "group": "Governance, security and operations",
    "name": "Exceptions and expiry"
  },
  {
    "code": "G07",
    "group": "Governance, security and operations",
    "name": "Audit event search and evidence export"
  },
  {
    "code": "G08",
    "group": "Governance, security and operations",
    "name": "Security incidents and response"
  },
  {
    "code": "G09",
    "group": "Governance, security and operations",
    "name": "Patch and change records"
  },
  {
    "code": "G10",
    "group": "Governance, security and operations",
    "name": "Backup and restore evidence"
  },
  {
    "code": "G11",
    "group": "Governance, security and operations",
    "name": "Privacy and retention requests"
  },
  {
    "code": "G12",
    "group": "Governance, security and operations",
    "name": "Monitoring and alert triage"
  },
  {
    "code": "G13",
    "group": "Governance, security and operations",
    "name": "Governance summaries"
  }
];

export const CATALOG_ROLES: CatalogRoleTemplate[] = [
  {
    "index": 1,
    "roleCode": Role.PLATFORM_OWNER,
    "name": "Platform Owner",
    "path": "/super-admin",
    "grants": {
      "W01": "Pv",
      "W02": "Sve",
      "W03": "Pvae",
      "W12": "Sv",
      "G07": "Pv",
      "G12": "Pv"
    }
  },
  {
    "index": 2,
    "roleCode": Role.INSTITUTION_SUPER_ADMIN,
    "name": "College Super Admin",
    "path": "/college-admin",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W03": "Tv",
      "W04": "Tvae",
      "W05": "Tvae",
      "W06": "Tvae",
      "W07": "Tvae",
      "W08": "Tvae",
      "W09": "Tvae",
      "W10": "Tv",
      "W11": "Tvaed",
      "W12": "Sv",
      "S12": "Svaedx",
      "S13": "Svae",
      "S14": "Tv",
      "G01": "Tvae",
      "G02": "Bva",
      "G03": "Bvae",
      "G04": "Tvae",
      "G05": "Bvae",
      "G06": "Bva",
      "G07": "Tv",
      "G08": "Bvp",
      "G09": "Bvp",
      "G10": "Bvp",
      "G12": "Tv",
      "G13": "Tv"
    }
  },
  {
    "index": 3,
    "roleCode": Role.MANAGEMENT_ADMIN,
    "name": "Management",
    "path": "/management",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A20": "Tvx",
      "C04": "Tvx",
      "F06": "Tvx",
      "S12": "Svaedx",
      "S13": "Svae",
      "S15": "Tvx",
      "G03": "Bvp",
      "G13": "Tvx"
    }
  },
  {
    "index": 4,
    "roleCode": Role.PRINCIPAL,
    "name": "Principal",
    "path": "/principal",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W04": "Tv",
      "W06": "Tvp",
      "W07": "Tvp",
      "W08": "Tvp",
      "W09": "Tv",
      "W10": "Bvp",
      "W11": "Tvp",
      "W12": "Sv",
      "A02": "Bvp",
      "A04": "Tvp",
      "A05": "Tv",
      "A20": "Tvx",
      "C04": "Tvx",
      "F06": "Tvx",
      "S12": "Svaedx",
      "S13": "Svae",
      "S15": "Tvx",
      "G01": "Tvp",
      "G02": "Bvp",
      "G03": "Bvp",
      "G04": "Tvp",
      "G05": "Bvp",
      "G06": "Bvp",
      "G11": "Bvp",
      "G13": "Tvx"
    }
  },
  {
    "index": 5,
    "roleCode": Role.VICE_PRINCIPAL,
    "name": "Vice Principal",
    "path": "/vice-principal",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W09": "Tv",
      "W12": "Sv",
      "A06": "Tvp",
      "A20": "Tvx",
      "S12": "Svaedx",
      "S13": "Svae",
      "S15": "Tvx"
    }
  },
  {
    "index": 6,
    "roleCode": Role.DEAN,
    "name": "Dean",
    "path": "/dean",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W08": "Gv",
      "W09": "Gv",
      "W12": "Sv",
      "A04": "Gvae",
      "A05": "Gvp",
      "A20": "Gvx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 7,
    "roleCode": Role.REGISTRAR,
    "name": "Registrar",
    "path": "/registrar",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W05": "Bva",
      "W08": "Tvae",
      "W09": "Tvae",
      "W12": "Sv",
      "A01": "Tvaex",
      "A02": "Tvae",
      "A03": "Tvaepx",
      "A04": "Tvae",
      "A19": "Bvx",
      "C13": "Bv",
      "S12": "Svaedx",
      "S13": "Svae",
      "G11": "Bvae"
    }
  },
  {
    "index": 8,
    "roleCode": Role.ADMIN_OFFICER,
    "name": "Admin Officer",
    "path": "/admin-officer",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W05": "Bva",
      "W10": "Bvaed",
      "W11": "Tvaed",
      "W12": "Sv",
      "A01": "Bvae",
      "A02": "Bva",
      "A03": "Bvae",
      "S12": "Svaedx",
      "S13": "Svae",
      "S15": "Bv"
    }
  },
  {
    "index": 9,
    "roleCode": Role.HOD,
    "name": "HOD",
    "path": "/hod",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W07": "Dva",
      "W08": "Dv",
      "W09": "Dvae",
      "W11": "Dvae",
      "W12": "Sv",
      "A01": "Dv",
      "A03": "Dvp",
      "A04": "Dv",
      "A05": "Dvae",
      "A06": "Dvae",
      "A07": "Dv",
      "A09": "Bv",
      "A10": "Dvx",
      "A12": "Dvp",
      "A13": "Dv",
      "A16": "Dvp",
      "A19": "Dv",
      "A20": "Dvx",
      "S12": "Svaedx",
      "S13": "Svae",
      "G04": "Dvp"
    }
  },
  {
    "index": 10,
    "roleCode": Role.PROGRAMME_COORDINATOR,
    "name": "Programme Coordinator",
    "path": "/programme-coordinator",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W08": "Gv",
      "W09": "Gv",
      "W12": "Sv",
      "A01": "Gv",
      "A04": "Gv",
      "A05": "Gvae",
      "A06": "Gvae",
      "A07": "Gv",
      "A10": "Gv",
      "A19": "Gv",
      "A20": "Gvx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 11,
    "roleCode": Role.FACULTY,
    "name": "Faculty",
    "path": "/faculty",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W09": "Sv",
      "W12": "Sv",
      "A01": "Cv",
      "A05": "Cv",
      "A06": "Cv",
      "A07": "Cvaed",
      "A08": "Cve",
      "A10": "Cvae",
      "A11": "Cvae",
      "A12": "Cva",
      "A13": "Cv",
      "A14": "Cvae",
      "A15": "Cvae",
      "A16": "Cv",
      "A19": "Cv",
      "A20": "Cv",
      "S02": "Tv",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 12,
    "roleCode": Role.CLASS_ADVISOR,
    "name": "Class Advisor",
    "path": "/class-advisor",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W09": "Sv",
      "W12": "Sv",
      "A01": "Cv",
      "A06": "Cv",
      "A07": "Cv",
      "A09": "Cvae",
      "A10": "Cv",
      "A12": "Cva",
      "A19": "Cv",
      "A20": "Cv",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 13,
    "roleCode": Role.EXAM_CONTROLLER,
    "name": "Controller of Examinations",
    "path": "/exam-controller",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A13": "Tvp",
      "A16": "Tvp",
      "A17": "Tvaep",
      "A18": "Tvp",
      "A19": "Tvx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 14,
    "roleCode": Role.EXAM_CELL_STAFF,
    "name": "Exam Cell Staff",
    "path": "/exam-cell",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A13": "Bvaex",
      "A14": "Bv",
      "A16": "Bvp",
      "A17": "Bv",
      "A18": "Bva",
      "A19": "Bvx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 15,
    "roleCode": Role.ADMISSION_OFFICER,
    "name": "Admission Officer",
    "path": "/admissions-crm",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "C01": "Bv",
      "C02": "Bv",
      "C04": "Bvx",
      "C05": "Bvae",
      "C06": "Bvae",
      "C07": "Bve",
      "C08": "Bva",
      "C09": "Bvae",
      "C10": "Bvae",
      "C11": "Bvae",
      "C12": "Bvp",
      "C13": "Bvp",
      "C14": "Bvax",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 16,
    "roleCode": Role.ACCOUNTS_MANAGER,
    "name": "Accounts Manager",
    "path": "/accounts-manager",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "F01": "Tvaep",
      "F02": "Tvx",
      "F03": "Tv",
      "F04": "Tvx",
      "F05": "Tvp",
      "F06": "Tvaex",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 17,
    "roleCode": Role.ACCOUNTS_STAFF,
    "name": "Accounts Staff",
    "path": "/accounts",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "F01": "Bv",
      "F02": "Bv",
      "F03": "Bva",
      "F04": "Bvx",
      "F05": "Bva",
      "S01": "Bv",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 18,
    "roleCode": Role.LIBRARIAN,
    "name": "Librarian",
    "path": "/librarian",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "S01": "Bv",
      "S02": "Bvaed",
      "S03": "Bvaex",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 19,
    "roleCode": Role.HOSTEL_WARDEN,
    "name": "Hostel Warden",
    "path": "/hostel-warden",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "S01": "Bv",
      "S04": "Bvaex",
      "S07": "Bvep",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 20,
    "roleCode": Role.TRANSPORT_MANAGER,
    "name": "Transport Manager",
    "path": "/transport-manager",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "S01": "Bv",
      "S05": "Bvaex",
      "S07": "Bvep",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 21,
    "roleCode": Role.MESS_MANAGER,
    "name": "Mess Manager",
    "path": "/mess",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "S01": "Bv",
      "S06": "Bvaex",
      "S07": "Bvep",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 22,
    "roleCode": Role.PLACEMENT_OFFICER,
    "name": "Placement Officer",
    "path": "/placement-officer",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W11": "Bvae",
      "W12": "Sv",
      "S01": "Bv",
      "S08": "Bvaed",
      "S09": "Bvaepx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 23,
    "roleCode": Role.IT_ADMINISTRATOR,
    "name": "IT Administrator",
    "path": "/it-admin",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W05": "Bv",
      "W12": "Sv",
      "S12": "Svaedx",
      "S13": "Svae",
      "S14": "Bvae",
      "G02": "Bva",
      "G05": "Bvae",
      "G06": "Bva",
      "G08": "Bvae",
      "G09": "Bvae",
      "G10": "Bva",
      "G12": "Bve"
    }
  },
  {
    "index": 24,
    "roleCode": Role.GRIEVANCE_OFFICER,
    "name": "Grievance Officer",
    "path": "/grievance-officer",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "S10": "Kv",
      "S11": "Kvae",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 25,
    "roleCode": Role.INTERNAL_AUDITOR,
    "name": "Internal Auditor",
    "path": "/internal-auditor",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W04": "Qv",
      "W05": "Qv",
      "W06": "Qv",
      "W07": "Qv",
      "W08": "Qv",
      "W12": "Sv",
      "A17": "Qv",
      "A18": "Qv",
      "C02": "Qv",
      "C03": "Qv",
      "C14": "Qv",
      "F03": "Qv",
      "F04": "Qv",
      "F05": "Qv",
      "F06": "Qvx",
      "S12": "Svaedx",
      "S13": "Svae",
      "G01": "Qv",
      "G02": "Qv",
      "G03": "Qv",
      "G04": "Qv",
      "G05": "Qv",
      "G06": "Qv",
      "G07": "Qvx",
      "G08": "Qv",
      "G09": "Qv",
      "G10": "Qv",
      "G11": "Qv",
      "G13": "Qv"
    }
  },
  {
    "index": 26,
    "roleCode": Role.ATTENDANCE_OPERATOR,
    "name": "Attendance Operator",
    "path": "/attendance-operator",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A10": "Bvae",
      "A11": "Bvae",
      "A12": "Bva",
      "S01": "Bv",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 27,
    "roleCode": Role.STUDENT,
    "name": "Student",
    "path": "/student",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A01": "Sv",
      "A02": "Sv",
      "A03": "Svax",
      "A05": "Sv",
      "A06": "Sv",
      "A07": "Svx",
      "A08": "Svaed",
      "A10": "Sv",
      "A11": "Sva",
      "A12": "Sva",
      "A13": "Svax",
      "A19": "Svx",
      "F01": "Sv",
      "F02": "Sv",
      "F04": "Svx",
      "S02": "Tv",
      "S03": "Sv",
      "S04": "Sv",
      "S05": "Sv",
      "S06": "Sv",
      "S07": "Svae",
      "S08": "Sv",
      "S09": "Svae",
      "S10": "Sva",
      "S12": "Svaedx",
      "S13": "Svae",
      "G11": "Sva"
    }
  },
  {
    "index": 28,
    "roleCode": Role.PARENT,
    "name": "Parent",
    "path": "/parent",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "A01": "Lv",
      "A02": "Sv",
      "A03": "Lv",
      "A06": "Lv",
      "A10": "Lv",
      "A13": "Lv",
      "A19": "Lv",
      "F01": "Lv",
      "F02": "Lv",
      "F04": "Lvx",
      "S10": "Sva",
      "S12": "Svaedx",
      "S13": "Svae",
      "G11": "Sva"
    }
  },
  {
    "index": 29,
    "roleCode": Role.DIGITAL_MARKETING,
    "name": "Digital Marketing",
    "path": "/digital-marketing",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W10": "Bv",
      "W12": "Sv",
      "C01": "Bvaed",
      "C02": "Bvae",
      "C03": "Bva",
      "C04": "Bvx",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  },
  {
    "index": 30,
    "roleCode": Role.ADMISSION_COUNSELLOR,
    "name": "Admission Counsellor",
    "path": "/admission-counsellor",
    "grants": {
      "W01": "Sv",
      "W02": "Sve",
      "W12": "Sv",
      "C05": "Fve",
      "C06": "Fv",
      "C07": "Fve",
      "C08": "Fvae",
      "C09": "Fvae",
      "C10": "Fva",
      "C11": "Fva",
      "C12": "Fva",
      "S12": "Svaedx",
      "S13": "Svae"
    }
  }
];

export function evaluateBaselineCatalogDecision(
  roleCode: Role,
  moduleCode: string,
  action: CatalogAction,
): { allowed: boolean; scopeCode: CatalogScopeCode | null; scopeValidator: string } {
  const tpl = CATALOG_ROLES.find((r) => r.roleCode === roleCode);
  if (!tpl) return { allowed: false, scopeCode: null, scopeValidator: 'DENY_ALL' };
  const grantStr = tpl.grants[moduleCode];
  if (!grantStr) return { allowed: false, scopeCode: null, scopeValidator: 'DENY_ALL' };
  const scopeCode = grantStr[0] as CatalogScopeCode;
  const char = CATALOG_ACTION_CHAR[action];
  if (!grantStr.slice(1).includes(char)) {
    return { allowed: false, scopeCode: null, scopeValidator: 'DENY_ALL' };
  }
  return {
    allowed: true,
    scopeCode,
    scopeValidator: CATALOG_SCOPES[scopeCode]?.enumValue ?? 'INSTITUTION',
  };
}

export function buildNormalizedPolicyOracle(): PolicyOracleRow[] {
  const out: PolicyOracleRow[] = [];
  for (const r of CATALOG_ROLES) {
    for (const m of CATALOG_MODULES) {
      for (const act of CATALOG_ACTIONS) {
        const res = evaluateBaselineCatalogDecision(r.roleCode, m.code, act);
        out.push({
          roleCode: r.roleCode,
          resource: m.code,
          action: act,
          decision: res.allowed ? 'ALLOW' : 'DENY',
          scopeCode: res.scopeCode,
          scopeValidator: res.scopeValidator,
          testId: `POL-${r.roleCode}-${m.code}-${act.toUpperCase()}`,
        });
      }
    }
  }
  return out;
}
