export const DESIGN_TOKENS = {
  radiusDefault: '10px',
  corporatePrimary: '#981A1E',
  corporateSecondary: '#555555',
  corporateAccent: '#EB8240',
  surface: '#FFFFFF',
  background: '#F8FAFC',
  text: '#0F172A',
} as const;

export const CORPORATE_PRIMARY_NAV = [
  { href: '/products', label: 'Products' },
  { href: '/solutions', label: 'Solutions' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/customers', label: 'Customers' },
  { href: '/resources', label: 'Resources' },
  { href: '/about', label: 'Company' },
] as const;

export interface NavItemDef {
  id: string;
  label: string;
  href: string;
  group: string;
}

export const ERP_NAVIGATION_BLUEPRINT: NavItemDef[] = [
  { id: 'erp-dashboard', label: 'Dashboard', href: '/erp', group: 'Workspace' },
  { id: 'erp-academics', label: 'Academics', href: '/erp/academics', group: 'Academics' },
  { id: 'erp-students', label: 'Students', href: '/erp/students', group: 'People' },
  { id: 'erp-parents', label: 'Parents', href: '/erp/parents', group: 'People' },
  { id: 'erp-faculty', label: 'Faculty', href: '/erp/faculty', group: 'People' },
  { id: 'erp-departments', label: 'Departments', href: '/erp/departments', group: 'Setup' },
  { id: 'erp-timetable', label: 'Timetable', href: '/erp/timetable', group: 'Academics' },
  { id: 'erp-attendance', label: 'Attendance', href: '/erp/attendance', group: 'Academics' },
  { id: 'erp-exams', label: 'Examinations', href: '/erp/examinations', group: 'Exams' },
  { id: 'erp-results', label: 'Results', href: '/erp/results', group: 'Exams' },
  { id: 'erp-finance', label: 'Finance', href: '/erp/finance', group: 'Operations' },
  { id: 'erp-library', label: 'Library', href: '/erp/library', group: 'Campus' },
  { id: 'erp-hostel', label: 'Hostel', href: '/erp/hostel', group: 'Campus' },
  { id: 'erp-transport', label: 'Transport', href: '/erp/transport', group: 'Campus' },
  { id: 'erp-mess', label: 'Mess', href: '/erp/mess', group: 'Campus' },
  { id: 'erp-placement', label: 'Placement', href: '/erp/placement', group: 'Campus' },
  { id: 'erp-grievances', label: 'Grievances', href: '/erp/grievances', group: 'Support' },
  { id: 'erp-documents', label: 'Documents', href: '/erp/documents', group: 'Files' },
  { id: 'erp-reports', label: 'Reports', href: '/erp/reports', group: 'Insights' },
  { id: 'erp-notifications', label: 'Notifications', href: '/notifications', group: 'Account' },
  { id: 'erp-settings', label: 'Settings', href: '/erp/settings', group: 'Setup' },
];

export const CRM_NAVIGATION_BLUEPRINT: NavItemDef[] = [
  { id: 'crm-overview', label: 'Overview', href: '/crm', group: 'Pipeline' },
  { id: 'crm-leads', label: 'Leads', href: '/crm/leads', group: 'Pipeline' },
  { id: 'crm-pipeline', label: 'Pipeline', href: '/crm/pipeline', group: 'Pipeline' },
  { id: 'crm-followups', label: 'Follow-ups', href: '/crm/follow-ups', group: 'Engagement' },
  { id: 'crm-calls', label: 'Calls', href: '/crm/calls', group: 'Engagement' },
  { id: 'crm-visits', label: 'Campus Visits', href: '/crm/campus-visits', group: 'Engagement' },
  { id: 'crm-applications', label: 'Applications', href: '/crm/applications', group: 'Admissions' },
  { id: 'crm-documents', label: 'Documents', href: '/crm/documents', group: 'Admissions' },
  { id: 'crm-admissions', label: 'Admissions', href: '/crm/admissions', group: 'Admissions' },
  { id: 'crm-counsellors', label: 'Counsellors', href: '/crm/counsellors', group: 'Team' },
  { id: 'crm-campaigns', label: 'Campaigns', href: '/crm/campaigns', group: 'Growth' },
  { id: 'crm-marketing', label: 'Digital Marketing', href: '/crm/digital-marketing', group: 'Growth' },
  { id: 'crm-comms', label: 'Communication', href: '/crm/communication', group: 'Engagement' },
  { id: 'crm-reports', label: 'Reports', href: '/crm/reports', group: 'Insights' },
  { id: 'crm-automation', label: 'Automation', href: '/crm/automation', group: 'Setup' },
  { id: 'crm-settings', label: 'Settings', href: '/crm/settings', group: 'Setup' },
];
