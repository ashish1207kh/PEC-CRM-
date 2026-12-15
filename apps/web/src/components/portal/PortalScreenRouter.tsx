'use client';

import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Radio,
  ScanLine,
  Upload,
  UserPlus,
  Users,
  Utensils,
} from 'lucide-react';
import {
  AcademicCalendarWidget,
  ApprovalBar,
  Button,
  ChartWithTable,
  DataTable,
  MarksEntryGrid,
  PrintReceiptLayout,
  ScanViewer,
  StatCard,
  StatusBadge,
  Stepper,
  TextInput,
  Timeline,
} from '../DesignSystemComponents';
import { ImportWizardInteractive, InteractiveKanbanCrm, RotatingQrPanel, TimetableClashBuilder } from '../preview/InteractiveWidgets';
import { FoundationView } from '../modules/FoundationView';
import { CrmView } from '../modules/CrmView';
import { AttendanceView } from '../modules/AttendanceView';
import { MarksView } from '../modules/MarksView';
import { ServicesView } from '../modules/ServicesView';
import { apiFetch } from '../../lib/api';
import { CollegeRepo, FacultyRepo, FeesRepo, StudentRepo, TimetableRepo } from '../../data/repos';
import { en, formatInr } from '../../lib/i18n/en';
import { PortalContext } from './PortalShell';
import { ChangeRequestsPanel } from './ChangeRequestsPanel';
import { InstitutionBrandingPanel } from './InstitutionBrandingPanel';
import { StorageHubPanel } from './StorageHubPanel';
import { StudentPeoplePanel } from './StudentPeoplePanel';
import {
  AdmissionsSourceReportPanel,
  CoePublishPanel,
  GlobalSearchPanel,
  MyAccessInspectorPanel,
  OpsWorkspacePanel,
  PolicyCompliancePanel,
  RbacMatrixPanel,
  UploadAiMarksheetTrigger,
} from './EnterpriseModules';

function ActionCard({
  href,
  icon: Icon,
  title,
  description,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <Link
      href={href}
      className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition hover:border-primary"
    >
      <div>
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-selected text-primary">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-text group-hover:text-primary">{title}</h2>
        <p className="mt-1 text-sm text-muted">{description}</p>
      </div>
      <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
        Open page <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
      </div>
    </Link>
  );
}

const AI_ROWS = [
  { regNo: '111423104001', student: 'Aarav Krishnan', extracted: 88, confidence: 0.97 },
  { regNo: '111423104002', student: 'Divya Ramesh', extracted: 64, confidence: 0.68 },
  { regNo: '111423104003', student: 'Karthik Subramanian', extracted: 91, confidence: 0.95 },
  { regNo: '111423104004', student: 'Sneha Murugan', extracted: 52, confidence: 0.72 },
];

export function PortalScreenRouter({ roleSlug, section }: { roleSlug: string; section?: string }) {
  const { user, toast, institutionProfile } = useContext(PortalContext);
  const roster = StudentRepo.list();
  const [absent, setAbsent] = useState<Set<string>>(new Set(['stu-3', 'stu-11']));
  const [attMin, setAttMin] = useState('75');
  const [childIdx, setChildIdx] = useState(0);

  const [liveAtt, setLiveAtt] = useState<{ percentage: number; total: number; present: number; shortage?: boolean } | null>(null);
  const [liveMarks, setLiveMarks] = useState<Array<Record<string, unknown>>>([]);
  const [liveInvoices, setLiveInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [liveChildren, setLiveChildren] = useState<Array<{ id: string; registerNumber: string; fullName: string; section?: { name: string } }>>([]);

  useEffect(() => {
    if (roleSlug === 'student') {
      apiFetch<{ percentage: number; total: number; present: number; shortage?: boolean }>('/attendance/summary/me')
        .then(setLiveAtt)
        .catch(() => {});
      apiFetch<Array<Record<string, unknown>>>('/marks/student/me')
        .then(setLiveMarks)
        .catch(() => {});
      apiFetch<Array<Record<string, unknown>>>('/services/invoices')
        .then(setLiveInvoices)
        .catch(() => {});
    } else if (roleSlug === 'parent') {
      apiFetch<Array<{ id: string; registerNumber: string; fullName: string; section?: { name: string } }>>('/college/parent/children')
        .then(setLiveChildren)
        .catch(() => {});
      apiFetch<Array<Record<string, unknown>>>('/services/invoices')
        .then(setLiveInvoices)
        .catch(() => {});
    }
  }, [roleSlug]);

  // SHARED STANDALONE ROUTES
  if (roleSlug === 'storage') {
    return (
      <StorageHubPanel
        activeRole={user?.role ?? 'STUDENT' as unknown as import('@campusone/shared-types').Role}
        institutionId={user?.institutionId}
        onToast={toast}
      />
    );
  }
  if (roleSlug === 'requests' || roleSlug === 'tickets') {
    return (
      <ChangeRequestsPanel
        activeRole={user?.role ?? ('STUDENT' as import('@campusone/shared-types').Role)}
        onToast={toast}
      />
    );
  }
  if (roleSlug === 'profile') {
    return (
      <div className="space-y-6">
        <MyAccessInspectorPanel />
        <FoundationView mode="profile" onToast={toast} />
      </div>
    );
  }
  if (roleSlug === 'notifications') {
    return (
      <div className="space-y-3">
        {[
          { title: 'CS3451 Marks Published for CSE-A', desc: 'Students and parents can now view their scores.', time: 'Today, 11:20 AM' },
          { title: 'Class Substitution Approved', desc: 'Period 3 in Room LH-201 assigned to Prof. Arvind Kumar.', time: 'Today, 09:05 AM' },
        ].map((n) => (
          <div key={n.title} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-5">
            <div>
              <div className="font-semibold text-text">{n.title}</div>
              <div className="mt-0.5 text-sm text-muted">{n.desc}</div>
              <div className="mt-1 text-xs text-muted">{n.time}</div>
            </div>
            <StatusBadge label="New" tone="primary" />
          </div>
        ))}
      </div>
    );
  }
  if (roleSlug === 'search') {
    return <GlobalSearchPanel />;
  }
  if (roleSlug === 'privacy') {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Your Privacy on CampusOne</h2>
        <p className="text-sm text-muted">
          All student, parent, and staff records stay inside Prathyusha Engineering College servers. Nothing is shared with outside cloud services or advertisers.
        </p>
        <div className="rounded-lg border border-border bg-bg p-4 text-sm">
          <strong>Students Under 18:</strong> Parent or guardian permission is recorded at admission before activating accounts (per India DPDP Rules — Example, to be confirmed with Legal Counsel).
        </div>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/tickets?reqType=DATA_CORRECTION"
            className="inline-flex min-h-[40px] items-center rounded-md border border-border bg-bg px-4 py-2 text-sm font-medium text-text hover:border-primary"
          >
            Ask to Correct My Information
          </Link>
        </div>
      </div>
    );
  }
  if (roleSlug === 'help') {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Easy Setup Guide & Android App</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-text">
          <li>Connect your phone or laptop to the <strong>Prathyusha Campus Wi-Fi</strong>.</li>
          <li>Install the campus security certificate once so your browser shows a safe lock icon.</li>
          <li>On Android phones, tap the button below to install the official CampusOne app.</li>
        </ol>
        <Button onClick={() => toast('Downloaded CampusOne-PEC-signed.apk (Preview)')}>Download CampusOne Android App</Button>
      </div>
    );
  }

  // FACULTY PAGES
  if (roleSlug === 'faculty') {
    if (!section) {
      return (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Classes Today" value={4} hint="CSE-A & CSE-B" />
            <StatCard label="Students in My Class" value={60} hint="Ready for roll call" />
            <StatCard label="Scanned Papers to Check" value={2} hint="Waiting for review" />
          </div>
          <div>
            <h2 className="mb-3 text-base font-semibold text-text">What would you like to do today?</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <ActionCard href="/faculty/attendance" icon={CalendarCheck} title="Mark Attendance" description="Everyone starts Present — just tap students who are absent." />
              <ActionCard href="/faculty/marks" icon={ClipboardCheck} title="Enter Test Marks" description="Type scores or paste straight from Excel." />
              <ActionCard href="/faculty/ai-review" icon={ScanLine} title="Check Scanned Papers" description="Look at scanned mark sheets side by side and approve." />
            </div>
          </div>
        </div>
      );
    }
    if (section === 'attendance') {
      return <AttendanceView role={user?.role ?? 'FACULTY'} onToast={toast} />;
    }
    if (section === 'marks') {
      return <MarksView role={user?.role ?? 'FACULTY'} onToast={toast} />;
    }
    if (section === 'ai-review') {
      return (
        <div className="space-y-4">
          <UploadAiMarksheetTrigger onToast={toast} />
          <MarksView role={user?.role ?? 'FACULTY'} onToast={toast} />
        </div>
      );
    }
    if (section === 'timetable') {
      return (
        <DataTable
          rows={TimetableRepo.list() as unknown as Record<string, unknown>[]}
          columns={[
            { key: 'day', label: 'Day' },
            { key: 'period', label: 'Period', numeric: true },
            { key: 'subjectCode', label: 'Subject' },
            { key: 'section', label: 'Class' },
            { key: 'room', label: 'Classroom' },
          ]}
        />
      );
    }
    if (section === 'classes') {
      return (
        <DataTable
          rows={roster.slice(0, 40) as unknown as Record<string, unknown>[]}
          exportFile="my_students.csv"
          columns={[
            { key: 'registerNumber', label: 'Register No', numeric: true },
            { key: 'name', label: 'Student Name' },
            { key: 'section', label: 'Class' },
            {
              key: 'attendancePct',
              label: 'Attendance %',
              numeric: true,
              render: (r) => <StatusBadge label={`${r.attendancePct}%`} tone={Number(r.attendancePct) < 75 ? 'danger' : 'success'} />,
            },
          ]}
        />
      );
    }
    return (
      <div className="rounded-xl border border-border bg-surface p-6">
        <h2 className="text-base font-semibold">Apply for Leave</h2>
        <p className="mt-1 text-sm text-muted">Available Casual Leave: 8 days (Example, to be confirmed).</p>
        <Button className="mt-4" onClick={() => toast('Leave request sent to HOD')}>Submit Leave Request</Button>
      </div>
    );
  }

  // STUDENT PAGES
  if (roleSlug === 'student') {
    const me = StudentRepo.getById('stu-1');
    const attPct = liveAtt ? liveAtt.percentage : me.attendancePct;
    const dueTotal = liveInvoices.length > 0
      ? liveInvoices.filter((i) => i.status === 'PENDING').reduce((s, i) => s + Number(i.amountPaise) / 100, 0)
      : me.feeDueInr;

    if (!section) {
      return (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="My Attendance" value={`${attPct}%`} hint={`Need ${CollegeRepo.settings.rules.attendanceMinPct}`} />
            <StatCard label="Published Exams" value={liveMarks.length || 2} hint="Official published results" />
            <StatCard label="Fee Balance" value={formatInr(dueTotal)} hint="Pay at college counter" />
          </div>
          <div>
            <h2 className="mb-3 text-base font-semibold text-text">Quick Shortcuts</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <ActionCard href="/student/attendance" icon={CalendarCheck} title="Scan Class QR & Attendance" description="Mark yourself present in class or check your attendance %." />
              <ActionCard href="/student/results" icon={Award} title="See My Marks & Grades" description="View published test marks and semester CGPA." />
              <ActionCard href="/student/fees" icon={CreditCard} title="Fees & Receipts" description="Check pending fees or print paid receipts." />
            </div>
          </div>
        </div>
      );
    }
    if (section === 'timetable') {
      return (
        <div className="space-y-6">
          <DataTable
            rows={TimetableRepo.list().filter((t) => t.section === 'CSE-A') as unknown as Record<string, unknown>[]}
            columns={[
              { key: 'day', label: 'Day' },
              { key: 'period', label: 'Period', numeric: true },
              { key: 'subjectCode', label: 'Subject' },
              { key: 'room', label: 'Room' },
            ]}
          />
          <AcademicCalendarWidget />
        </div>
      );
    }
    if (section === 'attendance') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => toast('QR camera opened — scan classroom screen')}>Scan Class QR Code</Button>
            <Button variant="secondary" onClick={() => toast('Leave request sent')}>Apply for Leave</Button>
          </div>
          <DataTable
            rows={[
              { id: '1', code: 'CS3451', subject: 'Operating Systems', pct: me.attendancePct, status: me.attendancePct < 75 ? 'Low (Below 75%)' : 'Good' },
              { id: '2', code: 'CS3491', subject: 'Artificial Intelligence', pct: 71, status: 'Low (Below 75%)' },
            ]}
            columns={[
              { key: 'code', label: 'Subject Code' },
              { key: 'subject', label: 'Subject Name' },
              { key: 'pct', label: 'Attendance %', numeric: true },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={Number(r.pct) < 75 ? 'danger' : 'success'} /> },
            ]}
          />
        </div>
      );
    }
    if (section === 'results') {
      return (
        <DataTable
          rows={[
            { id: '1', code: 'CS3451', subject: 'Operating Systems', score: me.cia1, grade: 'A+', points: 9 },
            { id: '2', code: 'CS3491', subject: 'Artificial Intelligence', score: me.cia2, grade: 'O', points: 10 },
          ]}
          exportFile="my_marks.csv"
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'subject', label: 'Subject' },
            { key: 'score', label: 'Marks', numeric: true },
            { key: 'grade', label: 'Grade' },
            { key: 'points', label: 'Points', numeric: true },
          ]}
        />
      );
    }
    if (section === 'fees') {
      return (
        <PrintReceiptLayout title="My Fee Bills & Receipts">
          <div className="tabular-nums space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span>Semester IV Tuition Fee: {formatInr(45000)}</span>
              <StatusBadge label="Paid (Receipt PEC-2026-0041)" tone="success" />
            </div>
            <div className="flex items-center justify-between">
              <span>Exam & Lab Fee: {formatInr(3500)}</span>
              <StatusBadge label="Pay at College Counter" tone="warning" />
            </div>
          </div>
        </PrintReceiptLayout>
      );
    }
    return (
      <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
        <h2 className="text-base font-semibold">Help Desk & Mess Feedback</h2>
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => toast('Help ticket #CMP-204 created')}>Report an Issue</Button>
          <Button variant="secondary" onClick={() => toast('Rated lunch 5 out of 5 stars')}>Rate Today&apos;s Lunch (5★)</Button>
        </div>
      </div>
    );
  }

  // PARENT PAGES
  if (roleSlug === 'parent') {
    const children = liveChildren.length > 0
      ? liveChildren.map((c) => ({ id: c.id, name: c.fullName, registerNumber: c.registerNumber, section: c.section?.name ?? 'CSE-A', attendancePct: 88, cgpa: 8.62, arrears: 0, feeDueInr: 3500 }))
      : StudentRepo.getByParent();
    const child = children[childIdx] ?? children[0];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
          <span className="text-sm font-medium text-text">Linked Child (Strict Parent Scope):</span>
          <select
            aria-label="Choose child"
            value={childIdx}
            onChange={(e) => setChildIdx(Number(e.target.value))}
            className="rounded-lg border border-border bg-bg px-3 py-1.5 text-sm font-medium"
          >
            {children.map((c, idx) => (
              <option key={c.id} value={idx}>{c.name} ({c.registerNumber} • {c.section})</option>
            ))}
          </select>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Attendance" value={`${child.attendancePct}%`} hint={`Minimum required: ${CollegeRepo.settings.rules.attendanceMinPct}`} />
          <StatCard label="Published CGPA" value={child.cgpa} hint={`${child.arrears} arrears`} />
          <StatCard label="Pending Fees" value={formatInr(child.feeDueInr)} hint="Payable at campus counter" />
        </div>
      </div>
    );
  }

  // HOD PAGES
  if (roleSlug === 'hod') {
    const cse = StudentRepo.list('CSE');
    if (!section) {
      return (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Department Students" value={cse.length} hint="Computer Science & Engineering" />
            <StatCard label="Teachers" value={FacultyRepo.list('CSE').length} hint="Avg 16 hrs/week" />
            <StatCard label="Waiting for Your Approval" value={5} hint="Marks & leave requests" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <ActionCard href="/hod/timetable" icon={CalendarDays} title="Build Timetable" description="Assign subjects to periods with automatic clash checks." />
            <ActionCard href="/hod/marks" icon={CheckCircle2} title="Approve Marks" description="Check faculty marks and forward to Exam Cell." />
            <ActionCard href="/hod/attendance" icon={CalendarCheck} title="Low Attendance & Fixes" description="Review attendance shortages and correction requests." />
          </div>
        </div>
      );
    }
    if (section === 'timetable') return <TimetableClashBuilder onToast={toast} />;
    if (section === 'marks') {
      return (
        <div className="space-y-4">
          <ApprovalBar label="CS3451 Operating Systems — Ready for HOD Approval" onApprove={() => toast('Approved and sent to Exam Cell')} onReturn={() => toast('Returned to teacher')} />
          <MarksEntryGrid rows={cse} locked />
        </div>
      );
    }
    if (section === 'attendance' || section === 'leave') {
      return (
        <div className="space-y-4">
          <ApprovalBar label="3 Attendance Edits & 2 Leave Requests Waiting" onApprove={() => toast('All approved')} onReturn={() => toast('Returned')} />
          <DataTable
            rows={cse.filter((s) => s.attendancePct < 75) as unknown as Record<string, unknown>[]}
            exportFile="low_attendance.csv"
            columns={[
              { key: 'registerNumber', label: 'Register No', numeric: true },
              { key: 'name', label: 'Student' },
              { key: 'attendancePct', label: 'Attendance %', numeric: true },
            ]}
          />
        </div>
      );
    }
    return (
      <Timeline
        events={[
          { time: 'Today, 11:00 AM', title: 'CS3451 CIA-1 marks sent by Prof. Arvind Kumar', actor: 'Faculty' },
          { time: 'Today, 09:30 AM', title: 'Low attendance alert (<75% Example threshold)', actor: 'System' },
        ]}
      />
    );
  }

  // ADMISSION STAFF PAGES (100% Live PostgreSQL CRM)
  if (roleSlug === 'admissions') {
    if (section === 'reports') {
      return <AdmissionsSourceReportPanel />;
    }
    return <CrmView onToast={toast} />;
  }

  // COLLEGE ADMIN PAGES
  if (roleSlug === 'college-admin') {
    if (!section) {
      const deptCount = institutionProfile?.departments?.length ?? CollegeRepo.settings.departments.length;
      return (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Departments" value={deptCount} hint="UG & PG programmes" />
            <StatCard label="Students Enrolled" value={roster.length} hint={`Academic Year ${CollegeRepo.settings.academicYear}`} />
            <StatCard label="Tickets & Requests" value="Active" hint="Track fixes, access & support" />
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <ActionCard href="/college-admin/branding" icon={Building2} title="College Details & Rules" description="View and edit college name, TNEA code, address & helpline." />
            <ActionCard href="/college-admin/people" icon={Users} title="Students & Files" description="Open student cards, edit profiles & manage uploaded documents." />
            <ActionCard href="/tickets" icon={ClipboardCheck} title="Tickets & Setup Rules" description="Approve requests or configure ticket routing and SLA hours." />
          </div>
        </div>
      );
    }
    if (section === 'branding') {
      return <InstitutionBrandingPanel onToast={toast} />;
    }
    if (section === 'permissions') return <RbacMatrixPanel onToast={toast} />;
    if (section === 'policies') return <PolicyCompliancePanel onToast={toast} canApprove />;
    if (section === 'import') return <ImportWizardInteractive onToast={toast} />;
    if (section === 'users') return <FoundationView mode="accounts" onToast={toast} />;
    if (section === 'calendar') return <AcademicCalendarWidget />;
    return (
      <StudentPeoplePanel
        activeRole={user?.role ?? ('INSTITUTION_SUPER_ADMIN' as import('@campusone/shared-types').Role)}
        onToast={toast}
      />
    );
  }

  // SUPER ADMIN PAGES
  if (roleSlug === 'super-admin') {
    if (section === 'modules') {
      return <FoundationView mode="super-admin" onToast={toast} />;
    }
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-4">
          <StatCard label="Campus Server" value="Healthy" hint="All services online" />
          <StatCard label="Storage Used" value="42 GB / 2 TB" hint="Local college storage" />
          <StatCard label="Last Daily Backup" value="02:00 AM" hint="Saved to Building 2" />
          <StatCard label="Failed Jobs" value={0} hint="Everything up to date" />
        </div>
        <DataTable
          rows={[{ id: '1', code: 'PEC01', college: CollegeRepo.settings.name, status: 'Active', users: 1840 }]}
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'college', label: 'College' },
            { key: 'users', label: 'Users', numeric: true },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone="success" /> },
          ]}
        />
      </div>
    );
  }

  // EXAM CONTROLLER & EXAM CELL
  if (roleSlug === 'exam-controller') {
    return <CoePublishPanel onToast={toast} canPublish />;
  }
  if (roleSlug === 'exam-cell') {
    return <CoePublishPanel onToast={toast} canPublish={false} />;
  }

  // POLICY & GOVERNANCE PORTALS
  if (roleSlug === 'dean' || (roleSlug === 'principal' && section === 'policies')) {
    return <PolicyCompliancePanel onToast={toast} canApprove />;
  }

  if (
    [
      'librarian', 'hostel-warden', 'transport-manager', 'placement-officer',
      'registrar', 'admin-officer', 'it-admin', 'grievance-officer',
      'internal-auditor', 'attendance-operator', 'vice-principal',
      'programme-coordinator', 'class-advisor',
    ].includes(roleSlug)
  ) {
    return <OpsWorkspacePanel roleSlug={roleSlug} onToast={toast} />;
  }

  if (roleSlug === 'accounts' || roleSlug === 'accounts-manager') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Fee Counter Mode" value="On-Campus Live" hint="Cash, Cheque, DD & Reference" />
          <StatCard label="Receipt Auditing" value="Active" hint="Every transaction writes AuditLog" />
          <StatCard label="Cash Register" value="Open" hint="Counter reconciliation enabled" />
        </div>
        <ServicesView section="fees" role={user?.role ?? 'ACCOUNTS_STAFF'} onToast={toast} />
      </div>
    );
  }

  if (roleSlug === 'mess') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Today's Meal Score" value="4.3 / 5" hint="186 student ratings" />
          <StatCard label="Open Mess Issues" value={2} hint="Dining hall & water cooler" />
          <StatCard label="Today's Lunch" value="Sambar Rice & Poriyal" hint="12:30 PM – 02:00 PM" />
        </div>
        <Button onClick={() => toast('Weekly menu saved')}>
          <Utensils className="h-4 w-4" aria-hidden="true" /> Update Weekly Menu
        </Button>
      </div>
    );
  }

  // PRINCIPAL & MANAGEMENT
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="College Attendance" value="86.2%" hint="All departments" />
        <StatCard label="Last Sem Pass Rate" value="91.4%" hint="Example, to be confirmed" />
        <StatCard label="Fees Collected YTD" value={formatInr(6450000)} hint="Counter receipts" />
        <StatCard label="Urgent Tickets" value={2} hint="Waiting for Principal review" />
      </div>
      <ChartWithTable
        title="Department Attendance Comparison (%)"
        series={[
          { label: 'CSE', value: 92 },
          { label: 'AI & DS', value: 90 },
          { label: 'ECE', value: 87 },
          { label: 'Mechanical', value: 81 },
        ]}
      />
    </div>
  );
}
