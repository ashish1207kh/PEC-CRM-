'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Bell, Upload } from 'lucide-react';
import {
  ApprovalBar,
  Banner,
  Button,
  ChartWithTable,
  Combobox,
  DataTable,
  Drawer,
  IconButton,
  MarksEntryGrid,
  Modal,
  PrintReceiptLayout,
  ScanViewer,
  SelectInput,
  SkeletonLoader,
  StatCard,
  StatusBadge,
  Stepper,
  Switch,
  Tabs,
  TextInput,
  Timeline,
} from '../../components/DesignSystemComponents';
import { SAMPLE_AI_SCAN_ROWS, SAMPLE_ROSTER_60 } from '../../lib/preview-data';

export default function DesignSystemPage() {
  const [tab, setTab] = useState('controls');
  const [combo, setCombo] = useState('CSE');
  const [switched, setSwitched] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border bg-surface px-6 py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">CampusOne Design System</h1>
            <p className="text-xs text-muted">Tokens, WCAG 2.2 AA Contrast Pairs & Full Section 3 Component Catalog</p>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/preview" className="rounded-md bg-primary px-3.5 py-2 text-sm font-medium text-white">
              Open Clickable Preview
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 p-6">
        <Banner tone="info" title="Design system" message="Maroon #981A1E, Secondary Grey #555555, Highlight Orange #EB8240 (dark ink contrast), 10px radius, self-hosted Inter + Canela display fallback." />

        <section className="space-y-3">
          <h2 className="text-base font-semibold">1. Colour Tokens & Contrast Pairs</h2>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              { name: 'Primary Maroon', bg: 'bg-primary text-white', hex: '#981A1E' },
              { name: 'Secondary Grey', bg: 'bg-secondary text-white', hex: '#555555' },
              { name: 'Highlight Orange', bg: 'bg-accent-orange text-[#0F172A]', hex: '#EB8240 (Dark Text)' },
              { name: 'Success', bg: 'bg-success text-white', hex: '#15803D' },
              { name: 'Warning', bg: 'bg-warning text-white', hex: '#B45309' },
              { name: 'Error / Danger', bg: 'bg-danger text-white', hex: '#B91C1C' },
            ].map((c) => (
              <div key={c.name} className={`rounded-lg p-3 ${c.bg}`}>
                <div className="text-sm font-semibold">{c.name}</div>
                <div className="text-xs opacity-90">{c.hex}</div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted">Display font: <span className="font-display font-semibold text-text">Canela Fallback Serif</span> (Canela Trial proprietary binary omitted pending commercial licence verification; Inter self-hosted for all operational UI).</p>
        </section>

        <Tabs
          active={tab}
          onChange={setTab}
          tabs={[
            { id: 'controls', label: 'Controls & States' },
            { id: 'data', label: 'Tables, Charts & Print' },
            { id: 'domain', label: 'Domain Grids & AI Scan' },
          ]}
        />

        {tab === 'controls' && (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
              <h3 className="text-sm font-semibold">Buttons, Badges & Dialogs</h3>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary">Publish marks</Button>
                <Button variant="accent">Approve marks</Button>
                <Button variant="secondary">Cancel</Button>
                <Button variant="danger">Delete</Button>
                <Button variant="primary" loading>Saving</Button>
                <Button variant="primary" disabled>Disabled</Button>
                <IconButton label="Notifications"><Bell className="h-4 w-4" /></IconButton>
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge label="Published" tone="success" />
                <StatusBadge label="Pending Approval" tone="warning" />
                <StatusBadge label="Shortage <75%" tone="danger" />
                <StatusBadge label="In Review" tone="primary" />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" onClick={() => setModalOpen(true)}>Open Modal</Button>
                <Button variant="secondary" onClick={() => setDrawerOpen(true)}>Open Drawer</Button>
                <Button variant="secondary" onClick={() => setToast('Action saved to audit log')}>Trigger Toast</Button>
              </div>
            </div>

            <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
              <h3 className="text-sm font-semibold">Inputs, Combobox & Inline Errors</h3>
              <TextInput id="ds-reg" label="Register Number" defaultValue="111423104001" />
              <TextInput id="ds-err" label="Email (Error State)" defaultValue="invalid@" error="Enter a valid campus email address." />
              <SelectInput id="ds-sem" label="Semester" options={[{ value: '4', label: 'Semester IV' }, { value: '5', label: 'Semester V' }]} />
              <Combobox id="ds-dept" label="Department Combobox" items={['CSE', 'ECE', 'EEE', 'MECH', 'AI&DS']} value={combo} onChange={setCombo} />
              <Switch label="Department Pilot Enabled" checked={switched} onChange={setSwitched} />
              <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border p-3 text-xs text-muted hover:bg-hover">
                <Upload className="h-4 w-4" /> Drop CSV/XLSX or Marks Sheet image
                <input type="file" className="hidden" />
              </label>
            </div>
          </div>
        )}

        {tab === 'data' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard label="Attendance Mean" value="84.6%" hint="Example, to be confirmed (75% min)" />
              <StatCard label="Collection Today" value="₹1,45,000" hint="Counter cash + DD" />
              <StatCard label="Active Enquiries" value={42} hint="Admissions pipeline" />
            </div>
            <ChartWithTable
              title="Department Attendance Comparison (%)"
              series={[
                { label: 'CSE', value: 88 },
                { label: 'ECE', value: 84 },
                { label: 'MECH', value: 79 },
                { label: 'AI&DS', value: 91 },
              ]}
            />
            <DataTable
              rows={SAMPLE_ROSTER_60.slice(0, 10) as unknown as Record<string, unknown>[]}
              exportFile="sample_students.csv"
              bulkActionLabel="Promote Selected"
              onBulkAction={(ids) => setToast(`Bulk action on ${ids.length} students`)}
              columns={[
                { key: 'registerNumber', label: 'Register No', numeric: true },
                { key: 'name', label: 'Student Name' },
                { key: 'attendancePct', label: 'Attendance %', numeric: true },
                { key: 'cia1', label: 'CIA-1', numeric: true },
              ]}
            />
            <SkeletonLoader rows={2} />
            <PrintReceiptLayout title="Sample Fee Receipt">
              <div className="tabular-nums text-sm">Receipt #PEC-2026-0041 — Tuition Fee ₹45,000 (Paid at Counter)</div>
            </PrintReceiptLayout>
          </div>
        )}

        {tab === 'domain' && (
          <div className="space-y-6">
            <Stepper steps={['Draft', 'Faculty Verified', 'HOD Approved', 'Exam Cell Validated', 'Published']} active={2} />
            <ApprovalBar
              label="CS3451 Operating Systems — CIA-1 Marks (60 Students)"
              onApprove={() => setToast('Marks approved')}
              onReturn={() => setToast('Marks returned to faculty')}
            />
            <MarksEntryGrid rows={SAMPLE_ROSTER_60} onNotify={setToast} />
            <ScanViewer rows={SAMPLE_AI_SCAN_ROWS} onApprove={() => setToast('AI rows approved to DRAFT')} />
            <Timeline
              events={[
                { time: '14 Dec 2026, 10:15 AM', title: 'Enquiry captured via TNEA walk-in', actor: 'Priya Nair' },
                { time: '14 Dec 2026, 02:30 PM', title: 'Campus visit completed & verified documents', actor: 'Priya Nair' },
              ]}
            />
          </div>
        )}
      </main>

      <Modal open={modalOpen} title="Confirm Action" onClose={() => setModalOpen(false)}>
        <p className="text-sm text-muted">Standard centered dialog with focus management.</p>
      </Modal>
      <Drawer open={drawerOpen} title="Enquiry Detail Drawer" onClose={() => setDrawerOpen(false)}>
        <p className="text-sm text-muted">Slide-over detail view preserving main list context.</p>
      </Drawer>
      {toast && (
        <div role="status" className="fixed bottom-4 right-4 z-50 rounded-md bg-text px-4 py-2 text-xs font-medium text-surface">
          {toast}
        </div>
      )}
    </div>
  );
}
