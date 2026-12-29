'use client';

import { Colleges } from './Colleges';
import { TenantSubscriptionPanel } from './TenantSubscriptionPanel';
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
import { AcademicsPanel } from './AcademicsPanel';
import { WebsiteContentPanel } from './WebsiteContentPanel';
import { ChangeRequestsPanel } from './ChangeRequestsPanel';
import { AdmissionCounsellorPanel } from './AdmissionCounsellorPanel';
import { DigitalMarketingPanel } from './DigitalMarketingPanel';
import { GrcWorkspacePanel } from './GrcWorkspacePanel';
import { InstitutionBrandingPanel } from './InstitutionBrandingPanel';
import { GlobalImageCropper } from '../media/GlobalImageCropper';
import { NotificationsInboxPanel } from './NotificationsInboxPanel';
import { StorageHubPanel } from './StorageHubPanel';
import { StudentPeoplePanel } from './StudentPeoplePanel';
import { ReportsWorkspace } from './ReportsWorkspace';
import { RoleDashboardHome } from './RoleDashboards';
import { Role } from '@campusone/shared-types';
import {
  AdmissionsSourceReportPanel,
  CoePublishPanel,
  GlobalSearchPanel,
  MyAccessInspectorPanel,
  OpsWorkspacePanel,
  PolicyCompliancePanel,
  RbacMatrixPanel,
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
  const [liveNotifs, setLiveNotifs] = useState<Array<{ id: string; title: string; body: string; createdAt?: string }>>([]);
  const [liveStudentCount, setLiveStudentCount] = useState<number | null>(null);
  const [liveDashStats, setLiveDashStats] = useState<{ students: number; enquiries: number; openComplaints: number; pendingFees: number } | null>(null);
  const [liveTimetable, setLiveTimetable] = useState<Array<{ id: string; dayOfWeek: number; period: number; room: string; subject?: { code?: string }; section?: { name?: string } }>>([]);
  const [liveFacultyStudents, setLiveFacultyStudents] = useState<Array<{ id: string; registerNumber: string; fullName: string; section?: { name?: string }; status?: string }>>([]);
  const [leaveNote, setLeaveNote] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [qrSessionId, setQrSessionId] = useState('');
  const [messItemText, setMessItemText] = useState('');
  const [certType, setCertType] = useState('Bonafide Certificate');
  const [certPurpose, setCertPurpose] = useState('');
  const [liveCertificates, setLiveCertificates] = useState<Array<{ id: string; type?: string; certType?: string; purpose?: string; status: string }>>([]);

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
      apiFetch<Array<{ id: string; type?: string; certType?: string; purpose?: string; status: string }>>('/ops/certificates')
        .then(setLiveCertificates)
        .catch(() => {});
    } else if (roleSlug === 'parent') {
      apiFetch<Array<{ id: string; registerNumber: string; fullName: string; section?: { name: string } }>>('/college/parent/children')
        .then(setLiveChildren)
        .catch(() => {});
      apiFetch<Array<Record<string, unknown>>>('/marks/student/me')
        .then(setLiveMarks)
        .catch(() => {});
      apiFetch<Array<Record<string, unknown>>>('/services/invoices')
        .then(setLiveInvoices)
        .catch(() => {});
      apiFetch<Array<{ id: string; type?: string; certType?: string; purpose?: string; status: string }>>('/ops/certificates')
        .then(setLiveCertificates)
        .catch(() => {});
      apiFetch<Array<{ id: string; title: string; body: string; createdAt?: string }>>('/services/notifications')
        .then(setLiveNotifs)
        .catch(() => {});
    } else if (roleSlug === 'notifications') {
      apiFetch<Array<{ id: string; title: string; body: string; createdAt?: string }>>('/services/notifications')
        .then(setLiveNotifs)
        .catch(() => {});
    } else if (roleSlug === 'college-admin') {
      apiFetch<Array<Record<string, unknown>>>('/college/students')
        .then((list) => setLiveStudentCount(list.length))
        .catch(() => {});
    } else if (roleSlug === 'faculty') {
      apiFetch<typeof liveTimetable>('/attendance/timetable').then(setLiveTimetable).catch(() => {});
      apiFetch<typeof liveFacultyStudents>('/college/students').then(setLiveFacultyStudents).catch(() => {});
    } else if (roleSlug === 'principal' || roleSlug === 'management') {
      apiFetch<{ students: number; enquiries: number; openComplaints: number; pendingFees: number }>('/services/dashboard')
        .then(setLiveDashStats)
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
        <GlobalImageCropper entityType="PROFILE_PICTURE" entityId={user?.sub || 'self'} defaultAspect="1:1" />
        <FoundationView mode="profile" onToast={toast} />
      </div>
    );
  }
  if (roleSlug === 'notifications') {
    return <NotificationsInboxPanel onToast={toast} />;
  }
  if (roleSlug === 'search') {
    return <GlobalSearchPanel />;
  }
  if (roleSlug === 'reports') {
    return <ReportsWorkspace />;
  }
  if (roleSlug === 'privacy') {
    return (
      <div className="space-y-4 rounded-xl border border-border bg-surface p-6">
        <h2 className="text-lg font-semibold">Your Privacy on Campusone</h2>
        <p className="text-sm text-muted">
          Contact your institution for its data storage and privacy policy.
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
        <h2 className="text-lg font-semibold">Getting started</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-text">
          <li>Connect to <strong>your campus Wi-Fi</strong> or authorized web portal.</li>
          <li>Check the college web address before you sign in.</li>
          <li>Need help with a password or device? Contact IT below.</li>
        </ol>
        <div className="flex flex-wrap gap-3">
          <Button
            onClick={() => {
              const guide = [
                'Campusone Quick Guide',
                '1. Sign in at / with your campus username and password.',
                '2. Change your temporary password under Profile -> Security.',
                '3. Contact IT Admin or raise a ticket at /tickets if locked out.',
              ].join('\n');
              const blob = new Blob([guide], { type: 'text/plain;charset=utf-8' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'Campusone-Setup-Guide.txt';
              a.click();
              URL.revokeObjectURL(url);
              toast('Downloaded Campusone-Setup-Guide.txt');
            }}
          >
            Download Setup Checklist
          </Button>
          <Link
            href="/tickets?reqType=IT_SUPPORT"
            className="inline-flex min-h-[40px] items-center rounded-md border border-border bg-bg px-4 py-2 text-sm font-medium text-text hover:border-primary"
          >
            Contact IT
          </Link>
        </div>
      </div>
    );
  }

  // FACULTY PAGES
  if (roleSlug === 'faculty') {
    if (!section) {
      return <RoleDashboardHome role={user?.role ?? Role.FACULTY} fullName={user?.fullName} />;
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
          <a className="text-sm font-medium text-primary underline" href="#marks-assessment">Choose an assessment to take a photo or upload a sheet</a>
          <MarksView role={user?.role ?? 'FACULTY'} onToast={toast} />
        </div>
      );
    }
    if (section === 'timetable') {
      const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const rows = liveTimetable.length > 0
        ? liveTimetable.map((t) => ({
            id: t.id,
            day: DAY_NAMES[t.dayOfWeek] ?? `Day ${t.dayOfWeek}`,
            period: t.period,
            subjectCode: t.subject?.code ?? 'Subject',
            section: t.section?.name ?? 'Section',
            room: t.room,
          }))
        : (TimetableRepo.list() as unknown as Record<string, unknown>[]);
      return (
        <DataTable
          rows={rows}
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
      const classRows = liveFacultyStudents.length > 0
        ? liveFacultyStudents.map((s) => ({
            id: s.id,
            registerNumber: s.registerNumber,
            name: s.fullName,
            section: s.section?.name ?? 'CSE-A',
            status: s.status ?? 'ACTIVE',
          }))
        : roster.slice(0, 40).map((s) => ({
            id: s.id,
            registerNumber: s.registerNumber,
            name: s.name,
            section: s.section,
            status: `${s.attendancePct}%`,
          }));
      return (
        <div className="space-y-6">
          <DataTable
            rows={classRows}
            exportFile="my_students.csv"
            columns={[
              { key: 'registerNumber', label: 'Register No', numeric: true },
              { key: 'name', label: 'Student Name' },
              { key: 'section', label: 'Class' },
              {
                key: 'status',
                label: 'Status',
                render: (r) => <StatusBadge label={String(r.status)} tone="success" />,
              },
            ]}
          />
          <AcademicsPanel role={user?.role ?? Role.FACULTY} onToast={toast} />
        </div>
      );
    }
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await apiFetch('/requests', {
              method: 'POST',
              body: JSON.stringify({
                requestType: 'ATTENDANCE_FIX',
                targetEntity: 'User',
                title: 'Faculty Casual Leave Request',
                description: leaveNote.trim() || 'Requesting Casual Leave approval from HOD',
                priority: 'NORMAL',
              }),
            });
            setLeaveNote('');
            toast('Leave request ticket submitted to HOD');
          } catch (err) {
            toast(err instanceof Error ? err.message : 'Leave request failed');
          }
        }}
        className="space-y-4 rounded-xl border border-border bg-surface p-6"
      >
        <h2 className="text-base font-semibold">Apply for Leave</h2>
        <p className="text-sm text-muted">Available Casual Leave: 8 days (Example, to be confirmed).</p>
        <TextInput
          id="fac-leave-note"
          label="Dates & Substitution Plan"
          placeholder="e.g. 18 Dec 2026 - 1 day CL, Period 2 swapped with Prof. Arvind"
          value={leaveNote}
          onChange={(e) => setLeaveNote(e.target.value)}
        />
        <Button type="submit">Submit Leave Request</Button>
      </form>
    );
  }

  // STUDENT PAGES
  if (roleSlug === 'student') {
    const me = StudentRepo.getById('stu-1');
    const attPct = liveAtt ? liveAtt.percentage : me.attendancePct;
    const dueTotal = liveInvoices.filter((i) => i.status === 'PENDING').reduce((s, i) => s + Number(i.amountPaise) / 100, 0);

    if (!section) {
      return <RoleDashboardHome role={user?.role ?? Role.STUDENT} fullName={user?.fullName} />;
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
          <AcademicsPanel role={user?.role ?? Role.STUDENT} onToast={toast} />
          <AcademicCalendarWidget />
        </div>
      );
    }
    if (section === 'attendance') {
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4">
            <TextInput
              id="stu-qr-session"
              label="Session ID (optional)"
              placeholder="Session ID (optional)"
              value={qrSessionId}
              onChange={(e) => setQrSessionId(e.target.value)}
            />
            <TextInput
              id="stu-qr-token"
              label="Classroom QR Token"
              placeholder="Paste live class QR token"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
            />
            <Button
              onClick={async () => {
                if (!qrInput.trim()) {
                  toast('Enter the rotating QR token shown in class');
                  return;
                }
                try {
                  await apiFetch('/attendance/qr/scan', {
                    method: 'POST',
                    body: JSON.stringify({
                      sessionId: qrSessionId.trim() || 'active-session',
                      qrToken: qrInput.trim(),
                    }),
                  });
                  const updated = await apiFetch<{ percentage: number; total: number; present: number; shortage?: boolean }>('/attendance/summary/me').catch(() => null);
                  if (updated) setLiveAtt(updated);
                  toast('Attendance marked Present via live QR check-in');
                  setQrInput('');
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'QR token expired or rejected');
                }
              }}
            >
              Verify Classroom QR
            </Button>
            <Link
              href="/tickets?reqType=ATTENDANCE_FIX"
              className="inline-flex min-h-[40px] items-center rounded-md border border-border bg-bg px-4 py-2 text-sm font-medium text-text hover:border-primary"
            >
              Request Leave / Correction
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Attendance %" value={`${attPct}%`} hint={`R2024 Min ${CollegeRepo.settings.rules.attendanceMinPct}`} />
            <StatCard label="Sessions Attended" value={liveAtt?.present ?? 0} hint={`Out of ${liveAtt?.total ?? 0} classes`} />
            <StatCard label="Standing" value={attPct < 75 ? 'Below 75% (SA Alert)' : 'Eligible'} hint={liveAtt?.shortage ? 'Contact Class Advisor / HOD' : 'Meets eligibility'} />
          </div>
        </div>
      );
    }
    if (section === 'results') {
      if (liveMarks.length === 0) {
        return (
          <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
            No published results yet. Draft and unapproved internal marks stay hidden until the Controller of Examinations publishes them.
          </div>
        );
      }
      return (
        <DataTable
          rows={liveMarks.map((m, idx) => ({
            id: String(m.id ?? idx),
            assessment: String(m.assessmentName ?? (m.assessment as { name?: string })?.name ?? 'Published Assessment'),
            score: Number(m.score ?? 0),
            grade: String(m.grade ?? '-'),
            points: Number(m.points ?? 0),
            state: String(m.state ?? 'PUBLISHED'),
          }))}
          exportFile="my_published_marks.csv"
          columns={[
            { key: 'assessment', label: 'Assessment' },
            { key: 'score', label: 'Marks', numeric: true },
            { key: 'grade', label: 'Grade' },
            { key: 'points', label: 'Grade Points', numeric: true },
            { key: 'state', label: 'Status', render: (r) => <StatusBadge label={String(r.state)} tone="success" /> },
          ]}
        />
      );
    }
    if (section === 'fees') {
      return <ServicesView section="fees" role={user?.role ?? 'STUDENT'} onToast={toast} />;
    }
    if (section === 'mess') {
      return <ServicesView section="mess" role={user?.role ?? 'STUDENT'} onToast={toast} />;
    }
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
          <div className="text-sm font-semibold text-text">Request Bonafide / Academic Certificate</div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1">
              <label htmlFor="stu-cert-type" className="text-xs font-medium text-muted">Certificate Type</label>
              <select
                id="stu-cert-type"
                value={certType}
                onChange={(e) => setCertType(e.target.value)}
                className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
              >
                <option value="Bonafide Certificate">Bonafide Certificate</option>
                <option value="Fee Structure Letter">Fee Structure Letter (Bank Loan)</option>
                <option value="Transfer Certificate Request">Transfer Certificate (TC)</option>
              </select>
            </div>
            <TextInput
              id="stu-cert-purpose"
              label="Purpose"
              placeholder="Education loan / Scholarship / Internship"
              value={certPurpose}
              onChange={(e) => setCertPurpose(e.target.value)}
            />
            <Button
              onClick={async () => {
                if (!certPurpose.trim()) return toast('Enter the certificate purpose');
                try {
                  const created = await apiFetch<{ id: string; certType?: string; type?: string; status: string }>('/ops/certificates', {
                    method: 'POST',
                    body: JSON.stringify({ certType, purpose: certPurpose.trim() }),
                  });
                  setLiveCertificates((prev) => [{ ...created, type: created.certType ?? certType, purpose: certPurpose.trim(), status: created.status ?? 'PENDING' }, ...prev]);
                  setCertPurpose('');
                  toast(`${certType} request sent to Registrar office`);
                } catch (err) {
                  toast(err instanceof Error ? err.message : 'Certificate request failed');
                }
              }}
            >
              Submit Request
            </Button>
          </div>
          {liveCertificates.length > 0 && (
            <div className="divide-y divide-border rounded border border-border bg-bg">
              {liveCertificates.map((c) => (
                <div key={c.id} className="flex items-center justify-between px-3 py-2 text-xs">
                  <span>{c.certType ?? c.type ?? 'Certificate'} {c.purpose ? `• ${c.purpose}` : ''}</span>
                  <StatusBadge label={c.status} tone={c.status === 'ISSUED' || c.status === 'APPROVED' ? 'success' : 'warning'} />
                </div>
              ))}
            </div>
          )}
        </div>
        <ServicesView section="complaints" role={user?.role ?? 'STUDENT'} onToast={toast} />
      </div>
    );
  }

  // PARENT PAGES
  if (roleSlug === 'parent') {
    if (!section) {
      return <RoleDashboardHome role={user?.role ?? Role.PARENT} fullName={user?.fullName} />;
    }
    const children = liveChildren.map((c) => ({
      id: c.id,
      name: c.fullName,
      registerNumber: c.registerNumber,
      section: c.section?.name ?? 'CSE-A',
      attendancePct: liveAtt?.percentage ?? 0,
      arrears: 0,
      feeDueInr: liveInvoices.filter((i) => i.status === 'PENDING').reduce((s, i) => s + Number(i.amountPaise) / 100, 0),
    }));
    const child = children[childIdx] ?? children[0];
    if (!child) {
      return (
        <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
          No verified student link found on your account. Submit a Parent Link verification ticket if needed.
        </div>
      );
    }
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

        {section === 'results' ? (
          liveMarks.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-muted">
              No published marks available for {child.name}.
            </div>
          ) : (
            <DataTable
              rows={liveMarks.map((m, idx) => ({
                id: String(m.id ?? idx),
                assessment: String(m.assessmentName ?? 'Published Result'),
                score: Number(m.score ?? 0),
                grade: String(m.grade ?? '-'),
              }))}
              columns={[
                { key: 'assessment', label: 'Assessment' },
                { key: 'score', label: 'Marks', numeric: true },
                { key: 'grade', label: 'Grade' },
              ]}
            />
          )
        ) : section === 'fees' ? (
          <ServicesView section="fees" role={user?.role ?? 'PARENT'} onToast={toast} />
        ) : section === 'complaints' ? (
          <ServicesView section="complaints" role={user?.role ?? 'PARENT'} onToast={toast} />
        ) : section === 'notices' ? (
          <div className="space-y-3">
            {liveNotifs.map((n) => (
              <div key={n.id} className="rounded-xl border border-border bg-surface p-4">
                <div className="font-semibold text-text">{n.title}</div>
                <div className="mt-1 text-sm text-muted">{n.body}</div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Attendance" value={`${child.attendancePct}%`} hint={`Minimum required: ${CollegeRepo.settings.rules.attendanceMinPct}`} />
            <StatCard label="Published Exams" value={liveMarks.length} hint={`${child.arrears} arrears`} />
            <StatCard label="Pending Fees" value={formatInr(child.feeDueInr)} hint="Payable at campus counter" />
          </div>
        )}
      </div>
    );
  }

  // HOD PAGES
  if (roleSlug === 'hod') {
    if (!section) {
      return <RoleDashboardHome role={user?.role ?? Role.HOD} fullName={user?.fullName} />;
    }
    if (section === 'timetable') return <TimetableClashBuilder onToast={toast} />;
    if (section === 'marks') {
      return <MarksView role={user?.role ?? Role.HOD} onToast={toast} />;
    }
    if (section === 'attendance') {
      return <AttendanceView role={user?.role ?? Role.HOD} onToast={toast} />;
    }
    return (
      <ChangeRequestsPanel
        activeRole={user?.role ?? Role.HOD}
        onToast={toast}
      />
    );
  }

  // ADMISSION STAFF PAGES (100% Live PostgreSQL CRM)
  if (roleSlug === 'admissions-crm') {
    if (section === 'reports') {
      return <AdmissionsSourceReportPanel />;
    }
    return <CrmView onToast={toast} />;
  }

  // DIGITAL MARKETING (#29)
  if (roleSlug === 'digital-marketing') {
    const initialTab = section === 'campaigns' ? 'campaigns' : section === 'imports' ? 'imports' : 'funnel';
    return (
      <div className="space-y-6">
        {!section && <RoleDashboardHome role={user?.role ?? Role.DIGITAL_MARKETING} fullName={user?.fullName} />}
        <DigitalMarketingPanel initialTab={initialTab} onToast={toast} />
      </div>
    );
  }

  // ADMISSION COUNSELLOR (#30)
  if (roleSlug === 'admission-counsellor') {
    return (
      <div className="space-y-6">
        {!section && <RoleDashboardHome role={user?.role ?? Role.ADMISSION_COUNSELLOR} fullName={user?.fullName} />}
        <AdmissionCounsellorPanel onToast={toast} />
      </div>
    );
  }

  // COLLEGE ADMIN PAGES
  if (roleSlug === 'college-admin') {
    if (!section) {
      return <RoleDashboardHome role={user?.role ?? Role.INSTITUTION_SUPER_ADMIN} fullName={user?.fullName} />;
    }
    if (section === 'branding') {
      return <InstitutionBrandingPanel onToast={toast} />;
    }
    if (section === 'subscription') {
      return <TenantSubscriptionPanel onToast={toast} />;
    }
    if (section === 'permissions') return <RbacMatrixPanel onToast={toast} />;
    if (section === 'policies') return <PolicyCompliancePanel onToast={toast} canApprove />;
    if (section === 'import') return <ImportWizardInteractive onToast={toast} />;
    if (section === 'users') return <FoundationView mode="accounts" onToast={toast} />;
    if (section === 'calendar') {
      return (
        <div className="space-y-6">
          <WebsiteContentPanel onToast={toast} />
          <AcademicCalendarWidget />
        </div>
      );
    }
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
      <>
        {user?.role === Role.PLATFORM_OWNER && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-4">
            <div>
              <div className="text-sm font-bold text-text">Campusone SaaS &amp; Profitability Console</div>
              <div className="text-xs text-muted">Open onboarding wizard, subscription plans, billing, custom domains &amp; financial forecasting.</div>
            </div>
            <Link href="/platform/dashboard" className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
              Open /platform/dashboard →
            </Link>
          </div>
        )}
        {user?.role === Role.PLATFORM_OWNER && <Colleges />}
        <RoleDashboardHome role={user?.role ?? Role.PLATFORM_OWNER} fullName={user?.fullName} />
      </>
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

  if (roleSlug === 'internal-auditor') {
    return (
      <div className="space-y-6">
        <RoleDashboardHome role={user?.role ?? Role.INTERNAL_AUDITOR} fullName={user?.fullName} />
        <GrcWorkspacePanel readOnly onToast={toast} />
        <OpsWorkspacePanel roleSlug={roleSlug} onToast={toast} />
      </div>
    );
  }

  if (
    [
      'librarian', 'hostel-warden', 'transport-manager', 'placement-officer',
      'registrar', 'admin-officer', 'it-admin', 'grievance-officer',
      'attendance-operator', 'vice-principal',
      'programme-coordinator', 'class-advisor',
    ].includes(roleSlug)
  ) {
    return (
      <div className="space-y-6">
        <RoleDashboardHome role={user?.role ?? Role.ADMIN_OFFICER} fullName={user?.fullName} />
        {['programme-coordinator', 'class-advisor'].includes(roleSlug) && (
          <AcademicsPanel role={user?.role ?? Role.CLASS_ADVISOR} onToast={toast} />
        )}
        {(roleSlug === 'admin-officer' || roleSlug === 'registrar') && (
          <WebsiteContentPanel onToast={toast} />
        )}
        <OpsWorkspacePanel roleSlug={roleSlug} onToast={toast} />
      </div>
    );
  }

  if (roleSlug === 'accounts' || roleSlug === 'accounts-manager') {
    return (
      <div className="space-y-6">
        <RoleDashboardHome role={user?.role ?? Role.ACCOUNTS_STAFF} fullName={user?.fullName} />
        <ServicesView section="fees" role={user?.role ?? 'ACCOUNTS_STAFF'} onToast={toast} />
      </div>
    );
  }

  if (roleSlug === 'mess') {
    return (
      <div className="space-y-6">
        <RoleDashboardHome role={user?.role ?? Role.MESS_MANAGER} fullName={user?.fullName} />
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap gap-3 items-end">
          <TextInput id="mess-items" label="Update Lunch Menu Items" placeholder="Sambar Rice, Rasam, Poriyal, Curd" value={messItemText} onChange={(e) => setMessItemText(e.target.value)} />
          <Button
            onClick={async () => {
              try {
                await apiFetch('/services/mess-menus', {
                  method: 'POST',
                  body: JSON.stringify({ dayOfWeek: 1, mealType: 'LUNCH', items: messItemText || 'Sambar Rice, Poriyal & Curd' }),
                });
                toast('Mess menu published');
                setMessItemText('');
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Menu save failed');
              }
            }}
          >
            Save Weekly Menu
          </Button>
          <Button
            variant="secondary"
            onClick={async () => {
              try {
                await apiFetch('/services/mess-inspections', {
                  method: 'POST',
                  body: JSON.stringify({ hygieneScore: 5, checklistJson: { kitchenClean: true, waterFiltered: true }, remarks: 'Daily inspection logged' }),
                });
                toast('Kitchen hygiene inspection logged');
              } catch (err) {
                toast(err instanceof Error ? err.message : 'Inspection log failed');
              }
            }}
          >
            Log Hygiene Inspection
          </Button>
        </div>
        <ServicesView section="mess" role={user?.role ?? 'MESS_MANAGER'} onToast={toast} />
      </div>
    );
  }

  // PRINCIPAL & MANAGEMENT
  return <RoleDashboardHome role={user?.role ?? Role.PRINCIPAL} fullName={user?.fullName} />;
}
