'use client';

import React, { useContext, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Columns,
  List,
  PhoneCall,
  UserPlus,
  Users,
} from 'lucide-react';
import { computeConversionRatePct, computeCostPerUnitPaise } from '@campusone/analytics';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/i18n/en';
import { PortalContext } from '../portal/PortalShell';
import { CrmView } from '../modules/CrmView';
import { AdmissionCounsellorPanel } from '../portal/AdmissionCounsellorPanel';
import { DigitalMarketingPanel } from '../portal/DigitalMarketingPanel';
import { DocumentVaultPanel } from '../portal/DocumentVaultPanel';
import { AdmissionsSourceReportPanel } from '../portal/EnterpriseModules';

interface CrmEnquiryRow {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  source: string;
  courseInterest: string;
  stage: 'NEW' | 'CONTACTED' | 'VISIT' | 'APPLIED' | 'ADMITTED' | 'LOST';
  followUpAt?: string | null;
  applicationCode?: string | null;
  admissionNumber?: string | null;
  handoffStatus?: string | null;
  convertedStudent?: string | null;
  notes?: string | null;
  createdAt: string;
}

export function CrmWorkspaceView({
  institutionCode,
  section,
}: {
  institutionCode?: string;
  section?: string;
}) {
  const { user, toast } = useContext(PortalContext);
  const sec = (section || '').toLowerCase();
  const [enquiries, setEnquiries] = useState<CrmEnquiryRow[]>([]);
  const [funnelSpendPaise, setFunnelSpendPaise] = useState<number>(0);
  const [mode, setMode] = useState<'overview' | 'kanban' | 'table' | 'calendar'>(
    sec === 'pipeline' ? 'kanban' : sec === 'leads' ? 'table' : sec === 'follow-ups' || sec === 'campus-visits' ? 'calendar' : 'overview',
  );

  useEffect(() => {
    apiFetch<CrmEnquiryRow[]>('/crm/enquiries')
      .then((rows) => {
        if (Array.isArray(rows)) setEnquiries(rows);
      })
      .catch(() => {});
    apiFetch<{ totals?: { totalSpendPaise?: number } }>('/marketing/reports/funnel')
      .then((rep) => setFunnelSpendPaise(rep?.totals?.totalSpendPaise ?? 0))
      .catch(() => {});
  }, [sec]);

  const metrics = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    const now = Date.now();
    const newLeads = enquiries.filter((e) => e.stage === 'NEW').length;
    const todayFollowUps = enquiries.filter((e) => e.followUpAt && e.followUpAt.slice(0, 10) === todayIso).length;
    const overdue = enquiries.filter((e) => e.followUpAt && new Date(e.followUpAt).getTime() < now && e.stage !== 'ADMITTED' && e.stage !== 'LOST').length;
    const visits = enquiries.filter((e) => e.stage === 'VISIT').length;
    const applied = enquiries.filter((e) => e.stage === 'APPLIED').length;
    const admitted = enquiries.filter((e) => e.stage === 'ADMITTED').length;
    const convRate = computeConversionRatePct(admitted, enquiries.length);
    const cpl = computeCostPerUnitPaise(funnelSpendPaise, enquiries.length);
    const cpa = computeCostPerUnitPaise(funnelSpendPaise, admitted);
    return { newLeads, todayFollowUps, overdue, visits, applied, admitted, convRate, cpl, cpa };
  }, [enquiries, funnelSpendPaise]);

  if (sec === 'counsellors' || sec === 'follow-ups' || sec === 'calls') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-bold text-text">Counsellor Calls &amp; Follow-Ups</h1>
            <p className="text-xs text-muted">Daily call queue, notes, scheduled visits, and document handoffs.</p>
          </div>
        </div>
        <AdmissionCounsellorPanel onToast={toast} />
      </div>
    );
  }

  if (sec === 'campaigns' || sec === 'digital-marketing') {
    return <DigitalMarketingPanel onToast={toast} />;
  }

  if (sec === 'documents') {
    return (
      <DocumentVaultPanel
        entityType="ADMISSIONS_CRM"
        entityId={institutionCode || user?.institutionCode || 'DEFAULT'}
        category="ADMISSION"
        onToast={toast}
      />
    );
  }

  if (sec === 'reports') {
    return <AdmissionsSourceReportPanel />;
  }

  if (sec === 'leads' || sec === 'pipeline' || sec === 'applications' || sec === 'admissions' || sec === 'campus-visits') {
    return <CrmView onToast={toast} institutionCode={institutionCode || user?.institutionCode} />;
  }

  if (sec === 'communication' || sec === 'automation' || sec === 'settings') {
    const codePrefix = institutionCode ? `/college/${institutionCode}` : '';
    return (
      <div className="space-y-4 rounded-[10px] border border-border bg-surface p-6">
        <h1 className="text-lg font-bold text-text capitalize">{sec} Configuration</h1>
        <p className="text-xs text-muted">
          Automated alerts, counsellor assignment rules, and outreach consent policies follow your institution’s live RBAC &amp; privacy settings (outbound messaging runs safely in simulation when campus beta mode is active).
        </p>
        <div className="flex flex-wrap gap-3 text-xs">
          <Link href={`${codePrefix}/crm/leads`} className="rounded-[10px] bg-primary px-4 py-2 font-semibold text-white">
            Open Lead Pipeline
          </Link>
          <Link href={`${codePrefix}/crm/digital-marketing`} className="rounded-[10px] border border-border px-4 py-2 font-semibold text-text">
            Marketing Attribution
          </Link>
        </div>
      </div>
    );
  }

  const codePrefix = institutionCode ? `/college/${institutionCode}` : '';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-5">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
            {institutionCode || user?.institutionCode || 'CAMPUS'} · Admissions CRM Application
          </div>
          <h1 className="mt-1 text-xl font-bold text-text">Admissions Pipeline &amp; Conversion Overview</h1>
          <p className="text-xs text-muted">Manage leads, follow-ups, visits, documents, and 1-click ERP enrolment.</p>
        </div>

        <div className="flex flex-wrap gap-1.5 rounded-[10px] border border-border bg-bg p-1 text-xs font-semibold">
          {[
            { id: 'overview', label: 'Overview', icon: ClipboardCheck },
            { id: 'kanban', label: 'Pipeline Board', icon: Columns },
            { id: 'table', label: 'Leads Table', icon: List },
            { id: 'calendar', label: 'Follow-Up Schedule', icon: Calendar },
          ].map((v) => (
            <button
              key={v.id}
              type="button"
              onClick={() => setMode(v.id as typeof mode)}
              className={`inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 transition ${
                mode === v.id ? 'bg-primary text-white' : 'text-muted hover:text-text'
              }`}
            >
              <v.icon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{v.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* 10 Live CRM KPIs */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: 'New Leads', value: metrics.newLeads },
          { label: "Today's Follow-Ups", value: metrics.todayFollowUps },
          { label: 'Overdue Leads', value: metrics.overdue },
          { label: 'Campus Visits', value: metrics.visits },
          { label: 'Applications', value: metrics.applied },
          { label: 'Confirmed Admissions', value: metrics.admitted },
          { label: 'Conversion Rate', value: `${metrics.convRate}%` },
          { label: 'Campaign Spend', value: formatInr(funnelSpendPaise) },
          { label: 'Cost per Lead', value: formatInr(metrics.cpl) },
          { label: 'Cost per Admission', value: formatInr(metrics.cpa) },
        ].map((k) => (
          <div key={k.label} className="rounded-[10px] border border-border bg-surface p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-muted">{k.label}</div>
            <div className="mt-1.5 text-xl font-bold tabular-nums text-text">{k.value}</div>
          </div>
        ))}
      </div>

      {mode === 'calendar' ? (
        <div className="rounded-[10px] border border-border bg-surface p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-text">Scheduled Follow-Ups &amp; Visits</h2>
            <Link href={`${codePrefix}/crm/counsellors`} className="text-xs font-semibold text-primary hover:underline">
              Open Counsellor Action Queue →
            </Link>
          </div>
          {enquiries.filter((e) => e.followUpAt || e.stage === 'VISIT').length === 0 ? (
            <p className="text-xs text-muted">No pending follow-up dates scheduled yet. Open any lead below to schedule a call or campus visit.</p>
          ) : (
            <div className="grid gap-2">
              {enquiries
                .filter((e) => e.followUpAt || e.stage === 'VISIT')
                .map((e) => (
                  <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-bg p-3 text-xs">
                    <div>
                      <strong className="text-text">{e.applicantName}</strong> · <span className="text-muted">{e.courseInterest}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-primary">{e.stage}</span>
                      <span className="text-muted">{e.followUpAt ? new Date(e.followUpAt).toLocaleDateString('en-IN') : 'Campus Visit'}</span>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-4 text-xs">
        <Link href={`${codePrefix}/crm/leads`} className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-4 font-semibold text-text hover:border-primary">
          <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" /> Lead Pipeline &amp; Enrolment
        </Link>
        <Link href={`${codePrefix}/crm/counsellors`} className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-4 font-semibold text-text hover:border-primary">
          <PhoneCall className="h-4 w-4 text-primary" aria-hidden="true" /> Counsellor Queue
        </Link>
        <Link href={`${codePrefix}/crm/campaigns`} className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-4 font-semibold text-text hover:border-primary">
          <Users className="h-4 w-4 text-primary" aria-hidden="true" /> Campaigns &amp; Marketing
        </Link>
        <Link href={`${codePrefix}/crm/reports`} className="flex items-center gap-2 rounded-[10px] border border-border bg-surface p-4 font-semibold text-text hover:border-primary">
          <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" /> Conversion Reports
        </Link>
      </div>

      {/* Interactive Kanban / Lead Table & 1-Click ERP Enrolment */}
      <CrmView onToast={toast} institutionCode={institutionCode || user?.institutionCode} />
    </div>
  );
}
