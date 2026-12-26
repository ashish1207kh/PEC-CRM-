import { apiFetch } from '../lib/api';

export type Viewer = { role: string; sub: string; institutionId: string };
export type PickChild = { id: string; name: string };
export const labels = {
  attendance: 'Attendance',
  marks: 'Published marks',
  fees: 'Pending fees',
  alerts: 'Unread alerts',
  requests: 'Pending requests',
  programmes: 'My programmes',
  library: 'Library availability',
  transport: 'Bus routes',
  menu: 'Today’s menu',
  placement: 'Upcoming drives',
  certificates: 'Certificate requests',
  hostel: 'Hostel rooms',
  devices: 'Online devices',
  complaints: 'Assigned cases',
  campaigns: 'Campaigns',
  leads: 'Enquiries',
  followups: 'Follow-ups due',
  files: 'My file storage',
  roles: 'Custom roles',
  permissions: 'My permissions',
  students: 'Student count',
  departments: 'Departments',
  policies: 'Policies',
  risks: 'Risk register',
  incidents: 'Incidents',
  audit: 'Audit events',
  modules: 'Enabled modules',
  timetable: 'Today’s classes',
  calendar: 'Academic years',
  reviews: 'Access reviews',
  payments: 'Paid invoices',
  exams: 'Assessments',
  users: 'Active accounts',
  sessions: 'My sign-ins',
  patches: 'Patches',
  findings: 'Audit findings',
  controls: 'Controls',
  obligations: 'Obligations',
  exceptions: 'Exceptions',
  reports: 'Report exports',
};
export type Topic = keyof typeof labels;
const focus: Record<string, Topic[]> = {
  PLATFORM_OWNER: ['modules', 'audit'],
  INSTITUTION_SUPER_ADMIN: [
    'users',
    'roles',
    'departments',
    'students',
    'reviews',
    'risks',
    'policies',
    'calendar',
    'leads',
    'audit',
    'incidents',
    'patches',
    'obligations',
    'controls',
    'findings',
    'exceptions',
    'certificates',
  ],
  MANAGEMENT_ADMIN: [
    'fees',
    'leads',
    'campaigns',
    'risks',
    'controls',
    'incidents',
    'audit',
    'findings',
    'obligations',
    'exceptions',
    'patches',
  ],
  PRINCIPAL: [
    'attendance',
    'marks',
    'fees',
    'students',
    'policies',
    'leads',
    'campaigns',
    'risks',
    'audit',
    'reviews',
    'certificates',
    'roles',
    'controls',
    'incidents',
    'findings',
    'obligations',
    'exceptions',
    'patches',
  ],
  VICE_PRINCIPAL: ['marks'],
  DEAN: ['programmes'],
  REGISTRAR: ['students', 'certificates'],
  ADMIN_OFFICER: ['departments', 'certificates', 'students', 'calendar'],
  HOD: ['attendance', 'marks'],
  PROGRAMME_COORDINATOR: ['programmes'],
  FACULTY: ['timetable', 'attendance', 'marks'],
  CLASS_ADVISOR: ['attendance', 'marks'],
  EXAM_CONTROLLER: ['exams', 'marks'],
  EXAM_CELL_STAFF: ['exams'],
  ADMISSION_OFFICER: ['leads', 'followups', 'campaigns'],
  ACCOUNTS_MANAGER: ['fees', 'payments'],
  ACCOUNTS_STAFF: ['payments'],
  LIBRARIAN: ['library'],
  HOSTEL_WARDEN: ['hostel'],
  TRANSPORT_MANAGER: ['transport'],
  MESS_MANAGER: ['menu'],
  PLACEMENT_OFFICER: ['placement'],
  IT_ADMINISTRATOR: ['devices', 'incidents', 'risks'],
  GRIEVANCE_OFFICER: ['complaints'],
  INTERNAL_AUDITOR: ['audit', 'policies', 'roles', 'reviews'],
  ATTENDANCE_OPERATOR: ['devices'],
  STUDENT: ['attendance', 'marks', 'fees', 'timetable', 'certificates', 'hostel'],
  PARENT: ['attendance', 'marks', 'fees'],
  DIGITAL_MARKETING: ['campaigns'],
  ADMISSION_COUNSELLOR: ['followups', 'leads'],
};
export function topicsFor(role: string): Topic[] {
  const shared: Topic[] = [
    'alerts',
    'requests',
    'permissions',
    'files',
    'menu',
    'transport',
    'library',
    'placement',
    'reports',
    'sessions',
  ];
  return [...new Set([...(focus[role] || []), ...shared])];
}
const phrases: Record<Topic, RegExp> = {
  attendance:
    /\b(attendance|attendence|classes attended|absences?|present percentage|attendance evlo)\b/,
  marks: /\b(marks|results?|scores?|grades?)\b/,
  fees: /\b(fees?|dues?|outstanding|balance|owe|tuition|unpaid)\b/,
  alerts: /\b(alerts?|notifications?|unread)\b/,
  requests: /\b(requests?|tickets?)\b/,
  programmes: /programmes?|programs?/,
  library: /library|book availability|books available|books left/,
  transport: /\bbus(es)?\b|transport/,
  menu: /breakfast|lunch|dinner|menu|food|mess hall|to eat/,
  placement: /placement|recruit|drives?\b/,
  certificates: /certificate/,
  hostel: /hostel|room allocation/,
  devices: /devices?|rfid/,
  complaints: /grievance|complaint|assigned cases/,
  campaigns: /campaign/,
  leads: /leads?|enquir|inquir/,
  followups: /follow[ -]?up|calls due|who should i call/,
  files: /storage|files?|uploads?/,
  roles: /custom roles?/,
  permissions: /permissions?|can i access|my access|my role/,
  students: /student count|how many students|total students/,
  departments: /departments?/,
  policies: /polic(y|ies)/,
  risks: /risks?/,
  incidents: /incidents?/,
  audit: /audit (log|event)/,
  modules: /enabled modules|module count/,
  timetable: /time ?table|classes|schedule|next class/,
  calendar: /academic year/,
  reviews: /access reviews?/,
  payments: /paid invoices|payments received/,
  exams: /assessments?|exam count/,
  users: /active accounts|users/,
  sessions: /sign[ -]?ins|login sessions|active sessions/,
  patches: /patch(es)?/,
  findings: /findings?/,
  controls: /controls?/,
  obligations: /obligations?/,
  exceptions: /exceptions?/,
  reports: /exports?|reports?/,
};
export function intent(value: string): Topic[] {
  const q = value.toLowerCase();
  if (
    /\b(how (do|can|to)|where|enter|submit|pay|print|download|approve|edit|change|add|upload|wrong|scan|record|apply|reset|explain|help|delete|send|publish|create)\b/.test(
      q,
    )
  )
    return [];
  return (Object.keys(phrases) as Topic[]).filter(
    (k) =>
      phrases[k].test(q) &&
      !(k === 'requests' && /certificate/.test(q)) &&
      !(k === 'campaigns' && /access review/.test(q)) &&
      !(k === 'timetable' && /classes attended/.test(q)),
  );
}
export async function interpret(question: string, signal: AbortSignal): Promise<Topic[]> {
  const res = await apiFetch<{ topics: unknown }>('/campchamp/interpret', {
    method: 'POST',
    body: JSON.stringify({ question }),
    signal,
    cache: 'no-store',
  });
  return Array.isArray(res?.topics)
    ? res.topics
        .filter((x): x is Topic => typeof x === 'string' && Object.hasOwn(labels, x))
        .slice(0, 3)
    : [];
}
export async function readLive(
  topic: Topic,
  viewer: Viewer,
  signal: AbortSignal,
  child?: string,
  code?: string,
) {
  const res = await apiFetch<Viewer & { source: string; text: string; choices?: PickChild[] }>(
    '/campchamp/' + (code || topic),
    {
      cache: 'no-store',
      signal,
      headers: child ? { 'X-Campus-Subject': child } : {},
    },
  );
  if (
    !res ||
    res.source !== 'campchamp-v1' ||
    !res.sub ||
    res.sub !== viewer.sub ||
    res.institutionId !== viewer.institutionId ||
    res.role !== viewer.role ||
    !res.text
  )
    throw Error('Unavailable');
  return res;
}
