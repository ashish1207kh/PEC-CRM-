'use client';

import React, { useState } from 'react';
import { BarChart3, Bot, CheckCircle2, ClipboardCheck, Columns, Smartphone } from 'lucide-react';

const PREVIEWS = [
  {
    id: 'erp',
    label: 'ERP Dashboard',
    icon: ClipboardCheck,
    campus: 'Sample Autonomous Institution (Fictional Data)',
    headline: 'Academics, Attendance, Exams & Fees in Sync',
    cards: [
      { label: 'Active Departments', value: '8 Branches' },
      { label: 'Faculty Approvals', value: 'Human-Verified' },
      { label: 'Fee Counters', value: 'Receipts & Dues' },
    ],
    rows: [
      'CS3451 Operating Systems • 58 / 60 Marked via QR Session',
      'AI Marksheet Batch #14 • Reviewed by Faculty -> HOD Sign-off',
      'Autonomous Result Packet • Published after COE Authorization',
    ],
  },
  {
    id: 'crm',
    label: 'Admissions Pipeline',
    icon: Columns,
    campus: 'Counsellor & Admission Desk View (Fictional Data)',
    headline: 'Zero-Retype Enquiry to Enrolled Student Handoff',
    cards: [
      { label: 'Pipeline Stages', value: '6 Tracked Stages' },
      { label: 'Campus Visits', value: 'Scheduled Slots' },
      { label: 'ERP Conversion', value: '1-Click Enrol' },
    ],
    rows: [
      'APP-2026-1042 · B.E. CSE · Verified Docs -> Ready for Enrol',
      'APP-2026-1089 · B.Tech AI&DS · Campus Visit Tomorrow 10:30 AM',
      'Campaign Funnel Report · k=5 Privacy Suppression Enabled',
    ],
  },
  {
    id: 'campchamp',
    label: 'CampChamp AI',
    icon: Bot,
    campus: 'Tenant-Scoped Assistant (Fictional Data)',
    headline: 'Role-Bound Institutional Guidance Without Cross-Tenant Leaks',
    cards: [
      { label: 'Scope Boundary', value: 'Active User + Tenant' },
      { label: 'AI Marks Rule', value: 'Draft Only' },
      { label: 'Knowledge Base', value: 'College-Specific' },
    ],
    rows: [
      'Prompt: "Show shortage subjects in Sem 4" -> Scoped to active faculty classes',
      'Prompt: "Check pending tuition fee" -> Student own balance only',
      'OCR Extraction Confidence < 0.85 flagged visually beside scan',
    ],
  },
  {
    id: 'mobile',
    label: 'Mobile Experience',
    icon: Smartphone,
    campus: 'Android App & Responsive iOS Web (Fictional Data)',
    headline: '60-Student Roll Call & Parent Updates Under One Minute',
    cards: [
      { label: 'Default Mode', value: 'Present-First Grid' },
      { label: 'Attendance Mode', value: 'Expiring QR + Manual' },
      { label: 'Brand Identity', value: 'College Logo & Colours' },
    ],
    rows: [
      'Faculty View: Tap 2 absentees -> Submit session in 18s',
      'Counsellor View: Call, log follow-up note & schedule visit',
      'Parent View: Verified child attendance & published grades',
    ],
  },
  {
    id: 'attendance',
    label: 'Attendance Analytics',
    icon: BarChart3,
    campus: 'Department Compliance Monitor (Fictional Data)',
    headline: 'Threshold Monitoring Across Manual, QR, RFID & Biometric Events',
    cards: [
      { label: 'Event Ingestion', value: 'Verified Devices Only' },
      { label: 'Corrections', value: 'Approval Workflow' },
      { label: 'Shortage Alerts', value: 'Configurable Policy' },
    ],
    rows: [
      'Manual + Expiring QR + RFID/Biometric Adapter Event Log',
      'Audit trail captures actor, timestamp & approval reason',
      'Shortage condonation workflows routed strictly by department scope',
    ],
  },
];

export function CorporateProductShowcase() {
  const [activeId, setActiveId] = useState(PREVIEWS[0].id);
  const current = PREVIEWS.find((p) => p.id === activeId) || PREVIEWS[0];

  return (
    <div className="rounded-[10px] border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F8FAFC] px-4 py-3">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#555555]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#981A1E]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#EB8240]" />
          <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          <span className="ml-2">Live Interface Preview · Fictional Sample Data</span>
        </div>
        <div className="flex flex-wrap gap-1">
          {PREVIEWS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveId(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 text-[11px] font-semibold transition ${
                tab.id === activeId ? 'bg-[#981A1E] text-white' : 'bg-white text-[#555555] hover:bg-slate-100'
              }`}
            >
              <tab.icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 space-y-5">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#981A1E]">{current.campus}</div>
          <h3 className="mt-1 text-lg font-bold text-[#0F172A]">{current.headline}</h3>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {current.cards.map((c) => (
            <div key={c.label} className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-3.5">
              <div className="text-[11px] font-medium text-[#555555]">{c.label}</div>
              <div className="mt-1 text-sm font-bold text-[#0F172A]">{c.value}</div>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          {current.rows.map((r) => (
            <div key={r} className="flex items-center gap-2 rounded-[10px] border border-slate-100 bg-slate-50/70 px-3.5 py-2 text-xs text-[#0F172A]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#EB8240]" aria-hidden="true" />
              <span>{r}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
