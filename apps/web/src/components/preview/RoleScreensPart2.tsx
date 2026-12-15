'use client';

import React, { useState } from 'react';
import {
  AcademicCalendarWidget,
  ApprovalBar,
  Banner,
  Button,
  ChartWithTable,
  DataTable,
  PrintReceiptLayout,
  StatCard,
  StatusBadge,
  Switch,
  TextInput,
} from '../DesignSystemComponents';
import { ImportWizardInteractive, InteractiveKanbanCrm } from './InteractiveWidgets';
import { CollegeRepo, FeesRepo, StudentRepo } from '../../data/repos';
import { en, formatInr } from '../../lib/i18n/en';

export function AdminAndExecPreview({ role, screen, onToast }: { role: string; screen: string; onToast: (m: string) => void }) {
  const [pilotOn, setPilotOn] = useState(true);
  const [attMin, setAttMin] = useState('75');

  if (role === 'SUPER_ADMIN') {
    if (screen === 'modules') {
      return (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <h2 className="text-base font-semibold">Department Pilot Feature Switches ({CollegeRepo.settings.name})</h2>
          <div className="flex flex-col gap-3">
            <Switch label="CSE Dept — Attendance & AI Marks Pilot" checked={pilotOn} onChange={(v) => { setPilotOn(v); onToast(`CSE pilot ${v ? 'enabled' : 'disabled'}`); }} />
            <Switch label="AI and Data Science — Rollout Pending" checked={false} onChange={() => onToast('Toggled AI&DS switch')} />
            <Switch label="ECE — Rollout Pending" checked={false} onChange={() => onToast('Toggled ECE switch')} />
          </div>
        </div>
      );
    }
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-4">
          <StatCard label="Campus DB Status" value="Healthy" hint="PostgreSQL 16 + RLS" />
          <StatCard label="MinIO Storage" value="42 GB / 2 TB" hint="Local RAID-1" />
          <StatCard label="Last Building-2 Backup" value="02:00 AM" hint="Encrypted & verified" />
          <StatCard label="Failed BullMQ Jobs" value={0} hint="AI queue nominal" />
        </div>
        <DataTable
          rows={[{ id: '1', college: CollegeRepo.settings.name, code: 'PEC01', status: 'Active', users: 1840 }]}
          columns={[
            { key: 'code', label: 'Code' },
            { key: 'college', label: 'Institution' },
            { key: 'users', label: 'Users', numeric: true },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone="success" /> },
          ]}
        />
      </div>
    );
  }

  if (role === 'COLLEGE_ADMIN') {
    if (screen === 'branding') {
      return (
        <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="text-base font-semibold">College Profile & Configurable Rules</h2>
              <p className="text-xs text-muted">{CollegeRepo.settings.subtitle} • {CollegeRepo.settings.affiliation}</p>
            </div>
            <img src={CollegeRepo.settings.logoPath} alt={CollegeRepo.settings.name} className="h-10 rounded bg-white p-1" />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <TextInput id="col-name" label="College Name" defaultValue={CollegeRepo.settings.name} />
            <TextInput id="col-aff" label="Affiliation & Accreditation" defaultValue={CollegeRepo.settings.affiliation} />
            <TextInput id="col-addr" label="Address" defaultValue={CollegeRepo.settings.address} />
            <TextInput id="col-contact" label="Phone & Email" defaultValue={`${CollegeRepo.settings.phone} • ${CollegeRepo.settings.email}`} />
            <TextInput id="col-reg" label="Active Regulation" defaultValue={CollegeRepo.settings.regulation} />
            <TextInput id="rule-att" label="Minimum Attendance % (Example, to be confirmed)" value={attMin} onChange={(e) => setAttMin(e.target.value)} />
          </div>
          <div className="rounded border border-border bg-bg p-3 text-xs text-muted">
            <strong>Departments ({CollegeRepo.settings.departments.length}):</strong> {CollegeRepo.settings.departments.join(' • ')}
          </div>
          <Button onClick={() => onToast('College branding & configurable rules saved')}>Save College Settings</Button>
        </div>
      );
    }
    if (screen === 'import') {
      return <ImportWizardInteractive onToast={onToast} />;
    }
    if (screen === 'calendar') {
      return <AcademicCalendarWidget />;
    }
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Departments" value={CollegeRepo.settings.departments.length} hint="CSE Pilot Enabled" />
          <StatCard label="Sample Students" value={StudentRepo.list().length} hint={`Academic Year ${CollegeRepo.settings.academicYear}`} />
          <StatCard label="Password Resets" value={3} hint="Pending Admin action" />
        </div>
        <DataTable
          rows={StudentRepo.list() as unknown as Record<string, unknown>[]}
          exportFile="college_students.csv"
          bulkActionLabel="Promote Batch"
          onBulkAction={(ids) => onToast(`Prepared promotion for ${ids.length} students`)}
          columns={[
            { key: 'registerNumber', label: 'Register No', numeric: true },
            { key: 'name', label: 'Student' },
            { key: 'department', label: 'Department' },
            { key: 'attendancePct', label: 'Attendance %', numeric: true },
          ]}
        />
      </div>
    );
  }

  // MANAGEMENT / PRINCIPAL
  return (
    <div className="space-y-4">
      {role === 'MANAGEMENT' && (
        <Banner tone="info" title="Management Read-Only Mode" message="Drill down across departments; editing is restricted to operational roles." />
      )}
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Overall Attendance" value="86.2%" hint="All departments" />
        <StatCard label="Pass Rate (Last Sem)" value="91.4%" hint="Example, to be confirmed" />
        <StatCard label="Fee Collection YTD" value={formatInr(6450000)} hint="Counter receipts" />
        <StatCard label="Escalated Tickets" value={2} hint="Requires Principal review" />
      </div>
      <ChartWithTable
        title="Department Attendance & Results Comparison (%)"
        series={[
          { label: 'CSE', value: 92 },
          { label: 'AI and Data Science', value: 90 },
          { label: 'ECE', value: 87 },
          { label: 'Mechanical', value: 81 },
        ]}
      />
    </div>
  );
}

export function OpsRolesPreview({ role, screen, onToast }: { role: string; screen: string; onToast: (m: string) => void }) {
  const [childIdx, setChildIdx] = useState(0);

  if (role === 'ADMISSION_STAFF') {
    if (screen === 'reports') {
      return (
        <ChartWithTable
          title="Admissions Lead Sources"
          series={[
            { label: 'TNEA Counselling', value: 24 },
            { label: 'Walk-in', value: 18 },
            { label: 'School Outreach', value: 12 },
            { label: 'Referral', value: 9 },
          ]}
        />
      );
    }
    return <InteractiveKanbanCrm onToast={onToast} />;
  }

  if (role === 'EXAM_CELL') {
    return (
      <div className="space-y-4">
        <ApprovalBar
          label="HOD-Approved Marks Ready to Publish: CS3451 Operating Systems"
          onApprove={() => onToast('Published as Version 1 (Locked)')}
          onReturn={() => onToast('Returned to HOD')}
        />
        <DataTable
          rows={[
            { id: '1', dept: 'CSE', subject: 'CS3451 OS', status: 'HOD Approved', version: 'v1' },
            { id: '2', dept: 'ECE', subject: 'EC3401 Networks', status: 'Published', version: 'v1' },
          ]}
          columns={[
            { key: 'dept', label: 'Dept' },
            { key: 'subject', label: 'Subject' },
            { key: 'version', label: 'Version' },
            { key: 'status', label: 'State', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'Published' ? 'success' : 'warning'} /> },
          ]}
        />
      </div>
    );
  }

  if (role === 'ACCOUNTS_STAFF') {
    const invoices = FeesRepo.list();
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Today's Counter Collection" value={formatInr(145000)} hint="Cash + Cheque + DD" />
          <StatCard label="Pending Dues" value={formatInr(420000)} hint="Example, to be confirmed" />
          <StatCard label="Day Close Status" value="Open" hint="Close before 5:00 PM" />
        </div>
        <PrintReceiptLayout title="Counter Payment Receipt (Cash / Cheque / DD / Ref)">
          <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 text-sm">
            <span>{invoices[1].registerNumber} — {invoices[1].studentName} — {invoices[1].head} ({formatInr(invoices[1].amountInr)})</span>
            <Button variant="accent" onClick={() => onToast('Receipt PEC-2026-0098 issued')}>{en.actions.recordPayment}</Button>
          </div>
        </PrintReceiptLayout>
      </div>
    );
  }

  if (role === 'MESS_STAFF') {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Today's Avg Rating" value="4.3 / 5" hint="186 student ratings" />
          <StatCard label="Open Mess Tickets" value={2} hint="Water cooler & dining hall" />
          <StatCard label="Today's Lunch" value="Sambar Rice & Poriyal" hint="12:30 PM – 02:00 PM" />
        </div>
        <Button onClick={() => onToast('Weekly menu updated')}>Edit Weekly Menu</Button>
      </div>
    );
  }

  // PARENT (consistent student record from StudentRepo)
  const children = StudentRepo.getByParent();
  const child = children[childIdx] ?? children[0];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3">
        <span className="text-xs font-medium text-muted">Linked Child (On-Campus Parent Portal):</span>
        <select
          aria-label="Switch linked child"
          value={childIdx}
          onChange={(e) => setChildIdx(Number(e.target.value))}
          className="rounded border border-border bg-bg px-2.5 py-1 text-xs font-medium"
        >
          {children.map((c, idx) => (
            <option key={c.id} value={idx}>{c.name} ({c.registerNumber} • {c.section})</option>
          ))}
        </select>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Child Attendance" value={`${child.attendancePct}%`} hint={`Min ${CollegeRepo.settings.rules.attendanceMinPct}`} />
        <StatCard label="Published CGPA" value={child.cgpa} hint={`${child.arrears} arrears`} />
        <StatCard label="Pending Fees" value={formatInr(child.feeDueInr)} hint="Payable at campus counter" />
      </div>
    </div>
  );
}
