'use client';

import React, { useState } from 'react';
import { Radio } from 'lucide-react';
import {
  AcademicCalendarWidget,
  ApprovalBar,
  Banner,
  Button,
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
import { RotatingQrPanel, TimetableClashBuilder } from './InteractiveWidgets';
import { CollegeRepo, StudentRepo, TimetableRepo } from '../../data/repos';
import { en, formatDateIN, formatInr } from '../../lib/i18n/en';

const AI_ROWS = [
  { regNo: '111423104001', student: 'Aarav Krishnan', extracted: 88, confidence: 0.97 },
  { regNo: '111423104002', student: 'Divya Ramesh', extracted: 64, confidence: 0.68 },
  { regNo: '111423104003', student: 'Karthik Subramanian', extracted: 91, confidence: 0.95 },
  { regNo: '111423104004', student: 'Sneha Murugan', extracted: 52, confidence: 0.72 },
];

export function SharedScreens({ screen, onToast }: { screen: string; onToast: (m: string) => void }) {
  if (screen === 'profile') {
    return (
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold">My Profile & Password</h2>
          <TextInput id="prof-name" label="Full Name" defaultValue="Dr. Meenakshi S" />
          <TextInput id="prof-email" label="Campus Email" defaultValue="hod.cse@pec.edu.example" disabled />
          <Button onClick={() => onToast('Password updated & logged')}>Change password</Button>
        </div>
        <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold">TOTP MFA & Recovery Codes</h2>
          <StatusBadge label="TOTP Enabled (Privileged Role)" tone="success" />
          <div className="rounded border border-border bg-bg p-3 font-mono text-xs">
            Recovery codes: PEC-9182, PEC-4410, PEC-7731, PEC-0294
          </div>
          <h3 className="pt-2 text-sm font-semibold">Active Sessions & Login History</h3>
          <div className="text-xs text-muted">10.14.22.108 (Campus Wi-Fi) • {formatDateIN(new Date())} • Chrome Desktop</div>
        </div>
      </div>
    );
  }
  if (screen === 'notifications') {
    return (
      <div className="space-y-2">
        {[
          { title: 'CIA-1 Marks Submitted for CSE-A', time: '14 Dec 2026, 11:20 AM' },
          { title: 'Substitution Approved: Period 3 (LH-201)', time: '14 Dec 2026, 09:05 AM' },
        ].map((n) => (
          <div key={n.title} className="flex items-center justify-between rounded-lg border border-border bg-surface p-4">
            <div>
              <div className="font-medium">{n.title}</div>
              <div className="text-xs text-muted">{n.time}</div>
            </div>
            <StatusBadge label="Unread" tone="primary" />
          </div>
        ))}
      </div>
    );
  }
  if (screen === 'search') {
    return (
      <DataTable
        rows={StudentRepo.list() as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'registerNumber', label: 'Register No', numeric: true },
          { key: 'name', label: 'Student' },
          { key: 'department', label: 'Dept' },
          { key: 'attendancePct', label: 'Attendance %', numeric: true },
        ]}
      />
    );
  }
  if (screen === 'privacy') {
    return (
      <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">DPDP Act Privacy Notice & Consent Records</h2>
        <p className="text-sm text-muted">
          Personal data is processed strictly for academic administration, attendance, examinations, and statutory Anna University reporting on campus servers only.
        </p>
        <div className="rounded border border-border bg-bg p-3 text-xs">
          <strong>Under-18 Parental Consent (Rule 10):</strong> Verifiable guardian ID & consent logged at admission (Example, to be confirmed with Legal Counsel).
        </div>
        <Button variant="secondary" onClick={() => onToast('Data correction request logged')}>Request data correction</Button>
      </div>
    );
  }
  if (screen === 'help') {
    return (
      <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Campus CA Certificate & Android APK Distribution</h2>
        <p className="text-sm text-muted">Install the campus root CA certificate before accessing CampusOne over HTTPS on campus Wi-Fi:</p>
        <ul className="list-disc space-y-1 pl-5 text-sm text-muted">
          <li><strong>Windows / macOS:</strong> Download <code>campusone-ca.crt</code> and add to Trusted Root Certification Authorities.</li>
          <li><strong>Android:</strong> Download APK from local server (pre-configured with <code>network_security_config.xml</code>).</li>
          <li><strong>iPhone (Safari):</strong> Open <code>ca.mobileconfig</code> → Settings → Certificate Trust Settings.</li>
        </ul>
        <Button onClick={() => onToast('Downloaded CampusOne-PEC-signed.apk (Preview)')}>Download Android APK</Button>
      </div>
    );
  }
  return (
    <Banner
      tone="info"
      title={`Shared Screen: ${screen}`}
      message="Login, first-time activation, forgot password, and system error pages (403, 404, 500, maintenance, offline) are all supported via the state switcher and standalone routes."
    />
  );
}

export function FacultyPreview({ screen, onToast }: { screen: string; onToast: (m: string) => void }) {
  const roster = StudentRepo.list();
  const [absent, setAbsent] = useState<Set<string>>(new Set(['stu-3', 'stu-11']));

  if (screen === 'today' || screen === 'classes') {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Today's Classes" value={4} hint="CSE-A & CSE-B" />
          <StatCard label="Pending Attendance" value={1} hint="Period 3 CS3451" />
          <StatCard label="AI Review Queue" value={2} hint="Low-confidence cells sorted first" />
        </div>
        <DataTable
          rows={roster.slice(0, 40) as unknown as Record<string, unknown>[]}
          exportFile="my_class_students.csv"
          columns={[
            { key: 'registerNumber', label: 'Register No', numeric: true },
            { key: 'name', label: 'Student Name' },
            { key: 'section', label: 'Section' },
            {
              key: 'attendancePct',
              label: 'Attendance %',
              numeric: true,
              render: (r) => (
                <StatusBadge label={`${r.attendancePct}%`} tone={Number(r.attendancePct) < 75 ? 'danger' : 'success'} />
              ),
            },
          ]}
        />
      </div>
    );
  }

  if (screen === 'attendance') {
    return (
      <div className="space-y-4">
        <RotatingQrPanel totalStudents={60} />
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3">
          <div>
            <div className="text-sm font-semibold">Fast Roll Call — CS3451 (60 Students)</div>
            <div className="text-xs text-muted">All 60 present by default. Tap absentees only (<span className="tabular-nums font-semibold">{60 - absent.size}/60</span> present).</div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => onToast('RFID/Biometric simulator synced')}>
              <Radio className="h-4 w-4" /> RFID Simulator
            </Button>
            <Button variant="accent" onClick={() => onToast(`Saved attendance: ${60 - absent.size} present, ${absent.size} absent`)}>
              {en.actions.saveAttendance}
            </Button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {roster.map((s) => {
            const isAb = absent.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  const next = new Set(absent);
                  if (isAb) next.delete(s.id);
                  else next.add(s.id);
                  setAbsent(next);
                }}
                className={`flex items-center justify-between rounded-md border px-3 py-2 text-left text-xs ${
                  isAb ? 'border-danger bg-danger/10 text-danger' : 'border-border bg-surface text-text'
                }`}
              >
                <span className="truncate font-medium">{s.registerNumber.slice(-3)} • {s.name.split(' ')[0]}</span>
                <span className="font-semibold">{isAb ? 'ABS' : 'P'}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (screen === 'marks') {
    return (
      <div className="space-y-4">
        <Stepper steps={['Draft', 'Faculty Verified', 'HOD Approved', 'Exam Cell Validated', 'Published']} active={1} />
        <MarksEntryGrid rows={roster} onNotify={onToast} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onToast('Draft marks saved')}>Save draft</Button>
          <Button onClick={() => onToast('Marks verified & sent to HOD')}>Verify & submit to HOD</Button>
        </div>
      </div>
    );
  }

  if (screen === 'ai-review') {
    return <ScanViewer rows={AI_ROWS} onApprove={() => onToast('Approved AI values into Draft marks')} />;
  }

  if (screen === 'timetable') {
    return (
      <DataTable
        rows={TimetableRepo.list() as unknown as Record<string, unknown>[]}
        columns={[
          { key: 'day', label: 'Day' },
          { key: 'period', label: 'Period', numeric: true },
          { key: 'subjectCode', label: 'Subject' },
          { key: 'section', label: 'Section' },
          { key: 'room', label: 'Room' },
        ]}
      />
    );
  }

  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <h2 className="text-base font-semibold">Faculty Leave & Substitution Requests</h2>
      <p className="mt-1 text-sm text-muted">Available CL: 8 days (Example, to be confirmed).</p>
      <Button className="mt-4" onClick={() => onToast('Leave request submitted to HOD')}>Request leave</Button>
    </div>
  );
}

export function StudentPreview({ screen, onToast }: { screen: string; onToast: (m: string) => void }) {
  const me = StudentRepo.getById('stu-1');
  if (screen === 'home') {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Overall Attendance" value={`${me.attendancePct}%`} hint={`Min ${CollegeRepo.settings.rules.attendanceMinPct}`} />
          <StatCard label="Current CGPA" value={me.cgpa} hint={CollegeRepo.settings.regulation} />
          <StatCard label="Fee Dues" value={formatInr(me.feeDueInr)} hint="Payable at campus counter" />
        </div>
        <Banner tone="info" title={`Welcome, ${me.name} (${me.registerNumber})`} message="Semester IV CIA-2 begins 05 Jan 2027 (Example, to be confirmed)." />
      </div>
    );
  }
  if (screen === 'timetable') {
    return (
      <div className="space-y-4">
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
  if (screen === 'attendance') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => onToast('Offline QR Scanner ready (Capacitor/WebRTC)')}>Scan Class QR</Button>
          <Button variant="secondary" onClick={() => onToast('Leave request submitted')}>Apply Leave</Button>
        </div>
        <DataTable
          rows={[
            { id: '1', code: 'CS3451', subject: 'Operating Systems', pct: me.attendancePct, status: 'Safe' },
            { id: '2', code: 'CS3491', subject: 'Artificial Intelligence', pct: 71, status: 'Shortage <75%' },
          ]}
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'subject', label: 'Subject' },
            { key: 'pct', label: 'Attendance %', numeric: true },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge label={String(r.status)} tone={Number(r.pct) < 75 ? 'danger' : 'success'} />,
            },
          ]}
        />
      </div>
    );
  }
  if (screen === 'results') {
    return (
      <DataTable
        rows={[
          { id: '1', code: 'CS3451', subject: 'Operating Systems', score: me.cia1, grade: 'A+', points: 9, status: 'Published' },
          { id: '2', code: 'CS3491', subject: 'Artificial Intelligence', score: me.cia2, grade: 'O', points: 10, status: 'Published' },
        ]}
        exportFile="my_results.csv"
        columns={[
          { key: 'code', label: 'Code' },
          { key: 'subject', label: 'Subject' },
          { key: 'score', label: 'Score', numeric: true },
          { key: 'grade', label: 'Grade' },
          { key: 'points', label: 'Points', numeric: true },
        ]}
      />
    );
  }
  if (screen === 'fees') {
    return (
      <PrintReceiptLayout title="Student Fee Ledger & Receipt">
        <div className="tabular-nums space-y-2 text-sm">
          <div>Tuition Fee Sem IV: {formatInr(45000)} — <StatusBadge label="Paid (Receipt PEC-2026-0041)" tone="success" /></div>
          <div>Exam & Lab Fee: {formatInr(3500)} — <StatusBadge label="Pending at Counter" tone="warning" /></div>
        </div>
      </PrintReceiptLayout>
    );
  }
  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
      <h2 className="text-base font-semibold">Complaints & Mess Rating</h2>
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => onToast('Complaint ticket #CMP-204 created')}>Raise Complaint</Button>
        <Button variant="secondary" onClick={() => onToast('Lunch rated 5/5')}>Rate Today&apos;s Lunch</Button>
      </div>
    </div>
  );
}

export function HodPreview({ screen, onToast }: { screen: string; onToast: (m: string) => void }) {
  const cseStudents = StudentRepo.list('CSE');
  if (screen === 'timetable') {
    return <TimetableClashBuilder onToast={onToast} />;
  }
  if (screen === 'marks') {
    return (
      <div className="space-y-4">
        <ApprovalBar
          label="CS3451 Operating Systems — Pending HOD Approval"
          onApprove={() => onToast('Approved & forwarded to Exam Cell')}
          onReturn={() => onToast('Returned to Faculty with reason')}
        />
        <MarksEntryGrid rows={cseStudents} locked />
      </div>
    );
  }
  if (screen === 'attendance' || screen === 'leave') {
    return (
      <div className="space-y-4">
        <ApprovalBar
          label="3 Attendance Corrections & 2 Leave Requests Pending"
          onApprove={() => onToast('Corrections & leaves approved')}
          onReturn={() => onToast('Correction rejected')}
        />
        <DataTable
          rows={cseStudents.filter((s) => s.attendancePct < 75) as unknown as Record<string, unknown>[]}
          exportFile="cse_shortage.csv"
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
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="CSE Students" value={cseStudents.length} hint="Consistent across views" />
        <StatCard label="Faculty Workload" value="16 hrs/wk" hint="Avg across CSE faculty" />
        <StatCard label="Pending Approvals" value={5} hint="Marks + Leave + Subs" />
      </div>
      <Timeline
        events={[
          { time: '14 Dec 2026', title: 'CS3451 CIA-1 verified by Prof. Arvind Kumar', actor: 'Faculty' },
          { time: '14 Dec 2026', title: 'Shortage alert triggered (<75% Example threshold)', actor: 'System' },
        ]}
      />
    </div>
  );
}
