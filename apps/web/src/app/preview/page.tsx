import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BarChart2,
  Building2,
  ClipboardCheck,
  CreditCard,
  GraduationCap,
  Lock,
  Shield,
  UserCheck,
  Users,
  Utensils,
} from 'lucide-react';
import { COLLEGE_SETTINGS } from '../../data/repos';

const PORTAL_GROUPS = [
  {
    group: 'Students & Parents',
    items: [
      { title: 'Student Portal', href: '/student', icon: GraduationCap, desc: 'Personal attendance (75% rule), published marks, fees & services.' },
      { title: 'Parent Portal', href: '/parent', icon: Users, desc: 'Verified linked child attendance, published results & fee status.' },
    ],
  },
  {
    group: 'Teaching & Department',
    items: [
      { title: 'Faculty Portal', href: '/faculty', icon: ClipboardCheck, desc: 'Mark 60 students in <1m, enter marks & review AI scans.' },
      { title: 'Class Advisor Portal', href: '/class-advisor', icon: Users, desc: 'Monitor assigned section, attendance shortages & DCC exemptions.' },
      { title: 'HOD Portal', href: '/hod', icon: Award, desc: 'Build clash-free timetables, approve marks & manage department.' },
      { title: 'Programme Coordinator', href: '/programme-coordinator', icon: ClipboardCheck, desc: 'Manage curriculum subjects & faculty allocations.' },
    ],
  },
  {
    group: 'Examinations & Autonomous Regulations',
    items: [
      { title: 'Controller of Examinations', href: '/exam-controller', icon: Award, desc: 'Execute Box-Cox / Fixed R2024 grading & publish official results.' },
      { title: 'Exam Cell Staff', href: '/exam-cell', icon: BarChart2, desc: 'Verify mark uploads and validation queues.' },
      { title: 'Dean Academics', href: '/dean', icon: Shield, desc: 'Review & approve autonomous academic policies and R2024 rules.' },
      { title: 'Registrar', href: '/registrar', icon: Building2, desc: 'Verify student records & approve bonafide/TC certificates.' },
    ],
  },
  {
    group: 'Admissions & Finance',
    items: [
      { title: 'Admission Officer (CRM)', href: '/admissions-crm', icon: UserCheck, desc: 'Enquiry pipeline, follow-ups & 1-click convert to student.' },
      { title: 'Accounts Manager', href: '/accounts-manager', icon: CreditCard, desc: 'Fee structures, refund approvals & financial reconciliation.' },
      { title: 'Accounts Staff', href: '/accounts', icon: CreditCard, desc: 'Counter payments, student ledgers & printed receipts.' },
    ],
  },
  {
    group: 'Campus Operations',
    items: [
      { title: 'Librarian', href: '/librarian', icon: ClipboardCheck, desc: 'Catalogue books, issue/return tracking & overdue fines.' },
      { title: 'Hostel Warden', href: '/hostel-warden', icon: Building2, desc: 'Hostel rooms, resident allocations & complaints.' },
      { title: 'Transport Manager', href: '/transport-manager', icon: Building2, desc: 'Campus buses, routes & capacity management.' },
      { title: 'Mess Manager', href: '/mess', icon: Utensils, desc: 'Daily menus, meal ratings & kitchen hygiene inspections.' },
      { title: 'Placement Officer', href: '/placement-officer', icon: GraduationCap, desc: 'Recruitment drives, CGPA/arrear eligibility & offers.' },
      { title: 'Grievance Officer', href: '/grievance-officer', icon: Shield, desc: 'Investigate, escalate & close campus grievance tickets.' },
      { title: 'Attendance Operator', href: '/attendance-operator', icon: UserCheck, desc: 'Monitor RFID & biometric devices (no raw biometric storage).' },
    ],
  },
  {
    group: 'Leadership, Audit & Platform',
    items: [
      { title: 'College Super Admin', href: '/college-admin', icon: Building2, desc: '28-role RBAC matrix, Policy Engine, setup & bulk imports.' },
      { title: 'Principal', href: '/principal', icon: Shield, desc: 'Institutional oversight, policy approvals & escalations.' },
      { title: 'Vice Principal', href: '/vice-principal', icon: Shield, desc: 'Academic administration & escalated welfare.' },
      { title: 'Admin Officer', href: '/admin-officer', icon: Building2, desc: 'General campus circulars & office approvals.' },
      { title: 'Management (View-Only)', href: '/management', icon: BarChart2, desc: 'Read-only institutional analytics & finance summaries.' },
      { title: 'Internal Auditor (Read-Only)', href: '/internal-auditor', icon: Lock, desc: 'Immutable audit trails & compliance verification.' },
      { title: 'IT Administrator', href: '/it-admin', icon: Lock, desc: 'Device status, server telemetry & password reset desk.' },
      { title: 'Platform Owner', href: '/super-admin', icon: Shield, desc: 'SaaS infrastructure & tenant health (zero college PII).' },
    ],
  },
];

export default function PortalDirectoryPage() {
  return (
    <main className="min-h-screen bg-bg text-text">
      <header className="border-b border-border bg-surface px-6 py-5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img src={COLLEGE_SETTINGS.logoPath} alt={COLLEGE_SETTINGS.name} className="h-11 w-auto rounded bg-white object-contain" />
            <div>
              <h1 className="text-xl font-semibold text-text">CampusOne Portal Directory</h1>
              <p className="text-xs text-muted">{COLLEGE_SETTINGS.subtitle} • {COLLEGE_SETTINGS.affiliation}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/flows" className="rounded-lg border border-border bg-bg px-3.5 py-2 text-xs font-medium text-text hover:border-primary">
              Workflows
            </Link>
            <Link href="/design-system" className="rounded-lg border border-border bg-bg px-3.5 py-2 text-xs font-medium text-text hover:border-primary">
              Design System
            </Link>
            <Link href="/login" className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
              Main Sign In
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-8 p-6 md:p-8">
        <div className="rounded-xl border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>Role-Based Access Control (RBAC) Enforced</span>
          </div>
          <p className="mt-1 text-sm text-muted">
            Each portal has its own dedicated login. Users can only sign in to portals matching their assigned role, and cannot open or view another role&apos;s pages or data.
          </p>
        </div>

        {PORTAL_GROUPS.map((grp) => (
          <section key={grp.group} className="space-y-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted">{grp.group}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {grp.items.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="group flex flex-col justify-between rounded-xl border border-border bg-surface p-5 transition hover:border-primary"
                  >
                    <div>
                      <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-selected text-primary">
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <h3 className="mt-3 text-base font-semibold text-text group-hover:text-primary">{item.title}</h3>
                      <p className="mt-1 text-sm text-muted">{item.desc}</p>
                    </div>
                    <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      Open {item.title} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
