'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Columns,
  CreditCard,
  FileText,
  GraduationCap,
  HardDrive,
  MessageSquareWarning,
  ScanLine,
  ShieldCheck,
  TrendingUp,
  Users,
  Utensils,
} from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/i18n/en';
import { ChartWithTable, SkeletonLoader, StatCard, Timeline } from '../DesignSystemComponents';

export interface LiveDashboardPayload {
  role: string;
  students: number;
  facultyCount?: number;
  departmentsCount?: number;
  enquiries: number;
  openComplaints: number;
  pendingFees: number;
  collectedPaise?: number;
  pendingApprovals?: number;
  assessmentsCount?: number;
  pendingMarksApprovals?: number;
  publishedMarksCount?: number;
  libraryBooks?: number;
  libraryIssued?: number;
  hostelAllocated?: number;
  transportRoutes?: number;
  drives?: number;
  messFeedbackCount?: number;
  messAvgRating?: number;
  devicesOnline?: number;
  devicesTotal?: number;
  modulesEnabled?: number;
  campaignsCount?: number;
  marketingSpendPaise?: number;
  admittedCount?: number;
  dueTodayCount?: number;
  overdueCount?: number;
  handedOffCount?: number;
  myAttendancePct?: number;
  publishedMarks?: number;
  pendingFeePaise?: number;
  departmentAttendance?: Array<{ label: string; value: number }>;
  notifications?: Array<{ id: string; title: string; body: string; createdAt?: string }>;
  recentActivity?: Array<{ time: string; title: string; actor: string }>;
}

function QuickActionTile({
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
      className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-4 shadow-sm transition-all duration-150 hover:border-primary/70 hover:shadow-md"
    >
      <div>
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-selected text-primary transition-colors group-hover:bg-primary group-hover:text-white">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="mt-3 text-sm font-semibold text-text group-hover:text-primary">{title}</div>
        <p className="campus-tip mt-1 text-sm text-muted">{description}</p>
      </div>
      <div className="mt-3.5 inline-flex items-center gap-1 text-xs font-semibold text-primary">
        Open workspace <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </div>
    </Link>
  );
}

export function RoleDashboardHome({
  role,
  fullName,
  fallback,
}: {
  role: Role;
  fullName?: string;
  fallback?: React.ReactNode;
}) {
  const [dash, setDash] = useState<LiveDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiFetch<LiveDashboardPayload>('/services/dashboard')
      .then((d) => {
        if (active) setDash(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [role]);

  if (loading) {
    return <SkeletonLoader rows={5} />;
  }

  if (!dash) {
    return fallback ? <>{fallback}</> : null;
  }

  function formatGreetingName(name?: string): string {
    if (!name) return ROLE_DISPLAY_NAMES[role];
    const clean = name.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length === 0) return ROLE_DISPLAY_NAMES[role];
    if (/^(dr|prof|mr|mrs|ms)\.?$/i.test(parts[0]) && parts.length > 1) {
      return `${parts[0]} ${parts[1]}`;
    }
    return parts[0];
  }

  const firstName = formatGreetingName(fullName);
  const notifs = dash.notifications ?? [];
  const activity = (dash.recentActivity ?? []).map((a) => ({
    time: new Date(a.time).toLocaleString(),
    title: a.title,
    actor: a.actor,
  }));

  function renderMetricsAndActions(d: LiveDashboardPayload) {
    switch (role) {
      case Role.STUDENT:
        return {
          subtitle: 'View your attendance, published results, fees, and campus requests.',
          stats: [
            { label: 'Attendance', value: `${d.myAttendancePct ?? 100}%`, hint: 'Required min 75% (R2024)' },
            { label: 'Published Marks', value: d.publishedMarks ?? 0, hint: 'Verified results only' },
            { label: 'Pending Fees', value: formatInr(Math.round((d.pendingFeePaise ?? 0) / 100)), hint: `${d.pendingFees} invoice(s) open` },
            { label: 'Open Requests', value: d.openComplaints, hint: 'Grievances & campus help' },
          ],
          actions: [
            { href: '/student/attendance', icon: CalendarCheck, title: 'Attendance & QR', description: 'Check percentage or scan a live session QR code.' },
            { href: '/student/results', icon: Award, title: 'Published Results', description: 'See approved internal marks, GPA/CGPA & arrears.' },
            { href: '/student/fees', icon: CreditCard, title: 'Fees & Receipts', description: 'Review fee invoices and print counter receipts.' },
          ],
        };

      case Role.PARENT:
        return {
          subtitle: 'Check attendance, results and fees for your child.',
          stats: [
            { label: 'Linked Children', value: d.students, hint: 'Institution verified only' },
            { label: 'Attendance', value: `${d.myAttendancePct ?? 100}%`, hint: 'R2024 attendance status' },
            { label: 'Published Results', value: d.publishedMarks ?? 0, hint: 'Draft faculty marks hidden' },
            { label: 'Pending Fees', value: formatInr(Math.round((d.pendingFeePaise ?? 0) / 100)), hint: 'Counter payable' },
          ],
          actions: [
            { href: '/parent/attendance', icon: CalendarCheck, title: 'Child Attendance', description: 'Check attendance progress and shortage alerts.' },
            { href: '/parent/results', icon: Award, title: 'Published Results', description: 'View official published semester marks.' },
            { href: '/parent/fees', icon: CreditCard, title: 'Fee Receipts', description: 'Check what you owe or print a receipt.' },
          ],
        };

      case Role.FACULTY:
      case Role.CLASS_ADVISOR:
        return {
          subtitle: 'Mark attendance for assigned sections, enter draft marks, and review AI scans.',
          stats: [
            { label: 'Assigned Students', value: d.students, hint: 'Scoped to your allocation' },
            { label: 'Active Assessments', value: d.assessmentsCount ?? 0, hint: 'Ready for draft marks' },
            { label: 'Pending Verification', value: d.pendingMarksApprovals ?? 0, hint: 'In review pipeline' },
            { label: 'Open Grievances', value: d.openComplaints, hint: 'Department/section items' },
          ],
          actions: [
            { href: '/faculty/attendance', icon: CalendarCheck, title: 'Take attendance', description: 'Pick class & subject, tap absentees, and submit.' },
            { href: '/faculty/marks', icon: ClipboardCheck, title: 'Enter marks', description: 'Save draft internal marks for HOD approval.' },
            { href: '/faculty/ai-review', icon: ScanLine, title: 'Check scanned marks', description: 'Verify scanned marks side by side before approval.' },
          ],
        };

      case Role.HOD:
      case Role.PROGRAMME_COORDINATOR:
        return {
          subtitle: 'Monitor your department attendance, approve faculty marks, and manage timetables.',
          stats: [
            { label: 'Department Students', value: d.students, hint: 'Department scope enforced' },
            { label: 'Faculty Members', value: d.facultyCount ?? 0, hint: 'Active teaching staff' },
            { label: 'Pending Approvals', value: (d.pendingMarksApprovals ?? 0) + (d.pendingApprovals ?? 0), hint: 'Marks, corrections & workflows' },
            { label: 'Open Grievances', value: d.openComplaints, hint: 'Department cases' },
          ],
          actions: [
            { href: '/hod/marks', icon: CheckCircle2, title: 'Review marks', description: 'Review submitted scores and forward to Exam Cell.' },
            { href: '/hod/attendance', icon: CalendarCheck, title: 'Attendance & Shortages', description: 'Approve corrections and review <75% alerts.' },
            { href: '/hod/timetable', icon: ClipboardCheck, title: 'Build Timetable', description: 'Schedule periods with automatic clash checks.' },
          ],
        };

      case Role.EXAM_CONTROLLER:
      case Role.EXAM_CELL_STAFF:
        return {
          subtitle: 'Validate HOD-approved internal marks, run grading rules, and publish results.',
          stats: [
            { label: 'Assessments', value: d.assessmentsCount ?? 0, hint: 'Configured subjects' },
            { label: 'Awaiting Publish / Verify', value: d.pendingMarksApprovals ?? 0, hint: 'Verified queue' },
            { label: 'Published Marks', value: d.publishedMarksCount ?? 0, hint: 'Visible to students/parents' },
            { label: 'Pending Approvals', value: d.pendingApprovals ?? 0, hint: 'Reopen & moderation requests' },
          ],
          actions: [
            { href: role === Role.EXAM_CONTROLLER ? '/exam-controller' : '/exam-cell', icon: Award, title: 'Review results', description: 'Validate or publish cohort marks.' },
            { href: '/reports', icon: FileText, title: 'Examination Reports', description: 'Export pass rates and arrears summaries.' },
            { href: '/tickets', icon: ClipboardCheck, title: 'Reopen Requests', description: 'Review authorized marks reopening tickets.' },
          ],
        };

      case Role.ADMISSION_OFFICER:
        return {
          subtitle: 'Track incoming college enquiries, follow-ups, and convert admitted applicants.',
          stats: [
            { label: 'Total Enquiries', value: d.enquiries, hint: 'Current admission cycle' },
            { label: 'Enrolled Students', value: d.students, hint: 'Institutional student roster' },
            { label: 'Pending Requests', value: d.pendingApprovals ?? 0, hint: 'Verification / corrections' },
            { label: 'Open Tickets', value: d.openComplaints, hint: 'Applicant support' },
          ],
          actions: [
            { href: '/admissions-crm', icon: Columns, title: 'Admissions Pipeline', description: 'Move leads from New to Admitted or capture walk-ins.' },
            { href: '/admissions-crm/reports', icon: TrendingUp, title: 'Source & Quota Reports', description: 'Review conversion rate by TNEA, walk-in, and portal.' },
            { href: '/storage', icon: FileText, title: 'Applicant Documents', description: 'Inspect uploaded marksheets and TC files.' },
          ],
        };

      case Role.DIGITAL_MARKETING:
        return {
          subtitle: 'See campaign costs and how many leads became students.',
          stats: [
            { label: 'Campaigns', value: d.campaignsCount ?? 0, hint: 'Active intake outreach' },
            { label: 'Marketing Spend', value: formatInr(Math.round((d.marketingSpendPaise ?? 0) / 100)), hint: 'Off fee ledger (operational)' },
            { label: 'Attributed Leads', value: d.enquiries, hint: 'Aggregate count only' },
            { label: 'Admitted Cohort', value: d.admittedCount ?? 0, hint: 'Confirmed conversions' },
          ],
          actions: [
            { href: '/digital-marketing/funnel', icon: TrendingUp, title: 'Lead conversion', description: 'Review conversion %, CPL & suppressed source groups.' },
            { href: '/digital-marketing/campaigns', icon: Columns, title: 'Campaigns & Spend', description: 'Create campaigns & log promotional spend.' },
            { href: '/digital-marketing/imports', icon: FileText, title: 'Campaign CSV Import', description: 'Validate & import offline campaign spreadsheets.' },
          ],
        };

      case Role.ADMISSION_COUNSELLOR:
        return {
          subtitle: 'Follow up with your assigned applicants, schedule campus visits, and hand off verified leads.',
          stats: [
            { label: 'My Assigned Leads', value: d.enquiries, hint: 'Scoped to active assignments' },
            { label: 'Due Today', value: d.dueTodayCount ?? 0, hint: 'Scheduled calls / visits' },
            { label: 'Overdue Follow-ups', value: d.overdueCount ?? 0, hint: 'Needs immediate follow-up' },
            { label: 'Handed Off', value: d.handedOffCount ?? 0, hint: 'In Admission Officer queue' },
          ],
          actions: [
            { href: '/admission-counsellor', icon: Users, title: 'My follow-ups', description: 'Work Today, Overdue & Assigned leads.' },
            { href: '/admission-counsellor/leads', icon: CheckCircle2, title: 'Send for review', description: 'Submit counselled leads to Admission Officer.' },
          ],
        };

      case Role.ACCOUNTS_MANAGER:
      case Role.ACCOUNTS_STAFF:
        return {
          subtitle: 'Record campus counter fee payments, print official receipts, and reconcile pending dues.',
          stats: [
            { label: 'Total Collected', value: formatInr(Math.round((d.collectedPaise ?? 0) / 100)), hint: 'Verified counter receipts' },
            { label: 'Pending Invoices', value: d.pendingFees, hint: 'Awaiting counter collection' },
            { label: 'Enrolled Students', value: d.students, hint: 'Fee ledger scope' },
            { label: 'Open Tickets', value: d.pendingApprovals ?? 0, hint: 'Adjustments & cancellations' },
          ],
          actions: [
            { href: role === Role.ACCOUNTS_MANAGER ? '/accounts-manager' : '/accounts', icon: CreditCard, title: 'Counter Payments & Receipts', description: 'Collect cash/cheque/DD fees and print receipts.' },
            ...(role === Role.ACCOUNTS_MANAGER
              ? [{ href: '/reports', icon: FileText, title: 'Financial Reports', description: 'Export department & fee collection summaries.' }]
              : []),
            { href: '/tickets', icon: ClipboardCheck, title: 'Fee Adjustment Requests', description: 'Process scholarship and cancellation requests.' },
          ],
        };

      case Role.PLATFORM_OWNER:
      case Role.IT_ADMINISTRATOR:
        return {
          subtitle: 'Monitor campus server availability, registered attendance hardware, and integrations.',
          stats: [
            { label: 'Devices Online', value: `${d.devicesOnline ?? 0} / ${d.devicesTotal ?? 0}`, hint: 'RFID & biometric terminals' },
            { label: 'Enabled Modules', value: d.modulesEnabled ?? 0, hint: 'Active institutional switches' },
            { label: 'Privacy Boundary', value: 'Zero PII', hint: 'Academic & fee data isolated' },
            { label: 'Recent System Events', value: activity.length, hint: 'Audited configuration logs' },
          ],
          actions: [
            { href: '/admin/integrations', icon: HardDrive, title: 'System Integrations', description: 'Review device sync and module configuration.' },
            { href: '/admin/security', icon: ShieldCheck, title: 'Security & MFA', description: 'Manage two-factor setup and sessions.' },
            { href: '/tickets', icon: ClipboardCheck, title: 'IT Support Queue', description: 'Respond to campus Wi-Fi and hardware tickets.' },
          ],
        };

      case Role.MESS_MANAGER:
        return {
          subtitle: 'Manage daily hostel/campus menus, review live student meal ratings, and log hygiene checks.',
          stats: [
            { label: 'Average Meal Rating', value: d.messFeedbackCount ? `${d.messAvgRating ?? 0} / 5` : 'No ratings', hint: `${d.messFeedbackCount ?? 0} submitted ratings` },
            { label: 'Open Complaints', value: d.openComplaints, hint: 'Dining & facility issues' },
            { label: 'Pending Tasks', value: d.pendingApprovals ?? 0, hint: 'Menu & inspection tasks' },
            { label: 'Feedback Entries', value: d.messFeedbackCount ?? 0, hint: 'Live student submissions' },
          ],
          actions: [
            { href: '/mess', icon: Utensils, title: 'Menus & Hygiene Logs', description: 'Update weekly meal schedules and log daily inspections.' },
            { href: '/tickets', icon: MessageSquareWarning, title: 'Mess Complaints', description: 'Respond to student dining hall feedback.' },
          ],
        };

      case Role.LIBRARIAN:
      case Role.HOSTEL_WARDEN:
      case Role.TRANSPORT_MANAGER:
      case Role.PLACEMENT_OFFICER:
      case Role.GRIEVANCE_OFFICER:
      case Role.INTERNAL_AUDITOR:
      case Role.ATTENDANCE_OPERATOR:
        return {
          subtitle: 'Manage your daily campus service operations and pending assignments.',
          stats: [
            { label: 'Books Catalogued', value: d.libraryBooks ?? 0, hint: `${d.libraryIssued ?? 0} active issues` },
            { label: 'Hostel & Transport', value: `${d.hostelAllocated ?? 0} / ${d.transportRoutes ?? 0}`, hint: 'Room allocations / routes' },
            { label: 'Placement & Complaints', value: `${d.drives ?? 0} / ${d.openComplaints}`, hint: 'Drives / open cases' },
            { label: 'Online Devices', value: d.devicesOnline ?? 0, hint: 'RFID & biometric terminals' },
          ],
          actions: [
            { href: `/search`, icon: Users, title: 'Find a record', description: 'Find permitted campus records.' },
            { href: `/tickets`, icon: ClipboardCheck, title: 'My tickets', description: 'Handle tickets assigned to your office.' },
          ],
        };

      default:
        // PRINCIPAL, VICE_PRINCIPAL, DEAN, MANAGEMENT_ADMIN, REGISTRAR, ADMIN_OFFICER, INSTITUTION_SUPER_ADMIN
        return {
          subtitle: 'Clear institutional overview of students, approvals, finance, and campus compliance.',
          stats: [
            { label: 'Enrolled Students', value: d.students, hint: `${d.departmentsCount ?? 0} departments active` },
            { label: 'Pending Approvals', value: d.pendingApprovals ?? 0, hint: 'Workflows & tickets waiting' },
            { label: 'Fee Collected', value: formatInr(Math.round((d.collectedPaise ?? 0) / 100)), hint: `${d.pendingFees} pending invoices` },
            { label: 'Open Grievances', value: d.openComplaints, hint: 'Escalated & active complaints' },
          ],
          actions: [
            { href: '/admin/approvals', icon: CheckCircle2, title: 'Review requests', description: 'Review pending policy, marks, and ticket approvals.' },
            { href: '/reports', icon: FileText, title: 'Reports', description: 'View department attendance, pass rates & exports.' },
            { href: '/admin/roles', icon: Building2, title: 'Manage roles', description: 'Choose who can see and change records.' },
          ],
        };
    }
  }

  const view = renderMetricsAndActions(dash);
  const primaryAction = view.actions[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="min-w-0 flex-1">
          <span className="inline-flex items-center rounded-md bg-selected px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-primary">
            {ROLE_DISPLAY_NAMES[role]}
          </span>
          <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-text">Welcome, {firstName}</h2>
          <p className="campus-tip mt-1 text-sm text-muted">{view.subtitle}</p>
        </div>
        {primaryAction && (
          <Link
            href={primaryAction.href}
            className="inline-flex min-h-[42px] shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
          >
            <span>{primaryAction.title}</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        )}
      </div>

      <div>
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">Quick actions</h3>
        <div className="campus-quick grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {view.actions.map((a) => (
            <QuickActionTile key={a.href + a.title} {...a} />
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {view.stats.map((s) => (
          <StatCard key={s.label} label={s.label} value={s.value} hint={s.hint} />
        ))}
      </div>

      {dash.departmentAttendance && dash.departmentAttendance.length > 0 && (
        <ChartWithTable title="Live Department Attendance (%)" series={dash.departmentAttendance} />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-text">Notifications</h3>
            <Link href="/notifications" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          {notifs.length === 0 ? (
            <p className="text-xs text-muted">No new notifications.</p>
          ) : (
            <ul className="divide-y divide-border">
              {notifs.slice(0, 4).map((n) => (
                <li key={n.id} className="py-2.5">
                  <div className="text-xs font-semibold text-text">{n.title}</div>
                  <div className="mt-0.5 text-xs text-muted">{n.body}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <h3 className="text-sm font-semibold text-text">Recent Activity</h3>
          {activity.length === 0 ? (
            <p className="text-xs text-muted">No recent activity.</p>
          ) : (
            <Timeline events={activity.slice(0, 4)} />
          )}
        </div>
      </div>
    </div>
  );
}
