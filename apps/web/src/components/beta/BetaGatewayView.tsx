'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, Compass, GraduationCap, Shield } from 'lucide-react';
import { CompanyShell } from '../company/CompanyShell';
import { BetaFeedbackWidget } from '../BetaFeedbackWidget';
import { apiFetch } from '../../lib/api';

interface BetaCollege {
  code: string;
  name: string;
  shortName: string;
  primaryColor: string;
  accentColor: string;
  logoDataUrl?: string | null;
  welcomeMessage?: string | null;
  sandboxRoles: Array<{ role: string; label: string }>;
}

export function BetaGatewayView() {
  const router = useRouter();
  const [colleges, setColleges] = useState<BetaCollege[]>([]);
  const [selectedCode, setSelectedCode] = useState('DEMO01');
  const [erpRole, setErpRole] = useState('INSTITUTION_SUPER_ADMIN');
  const [crmRole, setCrmRole] = useState('ADMISSION_OFFICER');
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<BetaCollege[]>('/public/saas/beta-colleges')
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) {
          setColleges(rows);
          setSelectedCode(rows[0].code);
        }
      })
      .catch(() => {});
  }, []);

  async function launchSandbox(mode: 'erp' | 'crm') {
    setErrMsg(null);
    setBusy(true);
    const role = mode === 'erp' ? erpRole : crmRole;
    try {
      await apiFetch('/auth/beta-session', {
        method: 'POST',
        body: JSON.stringify({ institutionCode: selectedCode, role }),
      });
      router.push(`/college/${selectedCode}/${mode}`);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to start sandbox session');
    } finally {
      setBusy(false);
    }
  }

  return (
    <CompanyShell>
      <section className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <div className="space-y-2">
          <span className="inline-flex rounded-[10px] bg-red-50 px-3 py-1 text-xs font-semibold text-[#981A1E]">
            Public Staging Testing Gateway
          </span>
          <h1 className="font-display text-3xl font-bold text-[#0F172A] sm:text-4xl">
            Campusone Beta Testing Gateway
          </h1>
          <p className="max-w-2xl text-sm text-[#555555]">
            Evaluate Campusone’s separated experiences across three independent fictional college brands without mixing institutional records or live customer deployments.
          </p>
        </div>

        {errMsg && (
          <div role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-[#B91C1C]">
            {errMsg}
          </div>
        )}

        {/* Fictional College Selector */}
        <div className="rounded-[10px] border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-sm font-bold text-[#0F172A]">Select Fictional Sandbox Institution</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {colleges.map((c) => {
              const active = c.code === selectedCode;
              return (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setSelectedCode(c.code)}
                  style={{ borderLeftWidth: 4, borderLeftColor: c.primaryColor }}
                  className={`flex items-start gap-3 rounded-[10px] border p-4 text-left transition ${
                    active ? 'border-[#981A1E] bg-red-50/40 shadow-sm' : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
                  }`}
                >
                  {c.logoDataUrl && (
                    <img src={c.logoDataUrl} alt={c.name} className="h-10 w-10 shrink-0 rounded-[8px] object-contain" />
                  )}
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#555555]">{c.code}</div>
                    <div className="mt-0.5 text-sm font-bold text-[#0F172A]">{c.name}</div>
                    {c.welcomeMessage && <div className="mt-1 text-[11px] text-[#555555]">{c.welcomeMessage}</div>}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Beta Choices */}
        <div className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6 space-y-4">
            <div className="space-y-2">
              <Compass className="h-6 w-6 text-[#981A1E]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#0F172A]">1. Explore Campusone</h3>
              <p className="text-xs leading-relaxed text-[#555555]">
                Review the Campusone corporate website, product walkthroughs, subscription plans, and institutional demo request flow.
              </p>
            </div>
            <Link
              href="/"
              className="inline-flex w-fit items-center gap-2 rounded-[10px] border border-slate-300 px-4 py-2 text-xs font-semibold text-[#0F172A] hover:border-[#981A1E]"
            >
              Open Corporate Site <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          <div className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6 space-y-4">
            <div className="space-y-2">
              <GraduationCap className="h-6 w-6 text-[#981A1E]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#0F172A]">2. Test College ERP ({selectedCode})</h3>
              <p className="text-xs leading-relaxed text-[#555555]">
                Launch the branded College ERP workspace for <strong>{selectedCode}</strong> with isolated academics, fees, attendance, and settings.
              </p>
              <select
                value={erpRole}
                onChange={(e) => setErpRole(e.target.value)}
                aria-label="ERP sandbox role"
                className="mt-2 w-full rounded-[10px] border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="INSTITUTION_SUPER_ADMIN">College Super Admin (Full ERP &amp; Branding)</option>
                <option value="FACULTY">Faculty (Roll Call &amp; Marks)</option>
                <option value="STUDENT">Student (Attendance &amp; Fees)</option>
              </select>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void launchSandbox('erp')}
              className="inline-flex w-fit items-center gap-2 rounded-[10px] bg-[#981A1E] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Starting session...' : `Launch ${selectedCode} ERP`} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6 space-y-4">
            <div className="space-y-2">
              <Building2 className="h-6 w-6 text-[#EB8240]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#0F172A]">3. Test Admissions CRM ({selectedCode})</h3>
              <p className="text-xs leading-relaxed text-[#555555]">
                Open the standalone Admissions CRM pipeline, counsellor queues, campaign attribution, and 1-click ERP enrolment for <strong>{selectedCode}</strong>.
              </p>
              <select
                value={crmRole}
                onChange={(e) => setCrmRole(e.target.value)}
                aria-label="CRM sandbox role"
                className="mt-2 w-full rounded-[10px] border border-slate-300 bg-[#F8FAFC] px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="ADMISSION_OFFICER">Admission Officer (Pipeline &amp; Enrol)</option>
                <option value="ADMISSION_COUNSELLOR">Admission Counsellor (Calls &amp; Visits)</option>
                <option value="DIGITAL_MARKETING">Digital Marketing (Campaigns &amp; Funnel)</option>
              </select>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void launchSandbox('crm')}
              className="inline-flex w-fit items-center gap-2 rounded-[10px] bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Starting session...' : `Launch ${selectedCode} CRM`} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6 space-y-4">
            <div className="space-y-2">
              <Shield className="h-6 w-6 text-[#555555]" aria-hidden="true" />
              <h3 className="text-lg font-bold text-[#0F172A]">4. Test Platform Administration</h3>
              <p className="text-xs leading-relaxed text-[#555555]">
                Manage onboarded institutions, subscription plans, profitability, custom domains, and beta feedback. Requires verified Platform Owner credentials.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/platform/dashboard"
                className="inline-flex items-center gap-2 rounded-[10px] border border-[#981A1E] px-4 py-2 text-xs font-semibold text-[#981A1E] hover:bg-red-50"
              >
                Open Platform Console <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center rounded-[10px] border border-slate-300 px-4 py-2 text-xs font-semibold text-[#555555]"
              >
                Authorized Sign-In
              </Link>
            </div>
          </div>
        </div>
      </section>
      <BetaFeedbackWidget surface="BETA_GATEWAY" institutionCode={selectedCode} />
    </CompanyShell>
  );
}
