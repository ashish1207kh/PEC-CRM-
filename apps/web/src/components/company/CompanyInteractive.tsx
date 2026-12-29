'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../../lib/api';

export interface PublicPlan {
  id: string;
  code: string;
  name: string;
  description: string;
  isPublished: boolean;
  monthlyPricePaise: number | null;
  annualPricePaise: number | null;
  studentLimit: number;
  staffLimit: number;
  storageQuotaGb: number;
  aiMonthlyQueries: number;
  customDomainAllowed: boolean;
  trialDays: number;
  supportPriority: string;
  modules: string[];
}

export interface ShowcaseClient {
  code: string;
  name: string;
  subtitle?: string | null;
  accreditation?: string | null;
  brandColor: string;
  brandLogo?: string | null;
  website?: string | null;
}

export function LivePlansSection() {
  const [data, setData] = useState<{ pricingApproved: boolean; note: string; plans: PublicPlan[] } | null>(null);
  const [billing, setBilling] = useState<'ANNUAL' | 'MONTHLY'>('ANNUAL');

  useEffect(() => {
    void apiFetch<{ pricingApproved: boolean; note: string; plans: PublicPlan[] }>('/public/saas/plans')
      .then(setData)
      .catch(() => setData(null));
  }, []);

  if (!data) {
    return (
      <div className="rounded-[10px] border border-slate-200 bg-white p-6 text-sm text-[#555555]">
        Loading configurable institutional subscription tiers...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-slate-200 bg-white p-4">
        <p className="text-xs font-medium text-[#555555]">{data.note}</p>
        <div className="inline-flex rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setBilling('ANNUAL')}
            className={`rounded-[8px] px-3 py-1.5 ${billing === 'ANNUAL' ? 'bg-[#981A1E] text-white' : 'text-[#555555]'}`}
          >
            Annual
          </button>
          <button
            type="button"
            onClick={() => setBilling('MONTHLY')}
            className={`rounded-[8px] px-3 py-1.5 ${billing === 'MONTHLY' ? 'bg-[#981A1E] text-white' : 'text-[#555555]'}`}
          >
            Monthly
          </button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.plans.map((p) => {
          const pricePaise = billing === 'ANNUAL' ? p.annualPricePaise : p.monthlyPricePaise;
          return (
            <div key={p.id} className="flex flex-col justify-between rounded-[10px] border border-slate-200 bg-white p-6 shadow-xs">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-[#981A1E]">{p.code}</span>
                  <span className="rounded-[10px] bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#555555]">
                    {p.isPublished ? 'Published' : 'Configurable Draft'}
                  </span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-[#0F172A]">{p.name}</h3>
                <p className="mt-1 text-xs text-[#555555]">{p.description}</p>
                <div className="mt-4 border-t border-slate-100 pt-4">
                  {pricePaise !== null ? (
                    <div className="text-2xl font-bold tabular-nums text-[#0F172A]">
                      ₹{Math.round(pricePaise / 100).toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-[#555555]">/{billing === 'ANNUAL' ? 'yr' : 'mo'}</span>
                    </div>
                  ) : (
                    <div className="text-sm font-semibold text-[#981A1E]">
                      Commercial quote shared upon review
                    </div>
                  )}
                </div>
                <ul className="mt-4 space-y-1.5 text-xs text-[#555555]">
                  <li>• Up to {p.studentLimit.toLocaleString('en-IN')} students · {p.staffLimit} staff</li>
                  <li>• {p.storageQuotaGb} GB storage · {p.aiMonthlyQueries.toLocaleString('en-IN')} AI queries/mo</li>
                  <li>• {p.customDomainAllowed ? 'Custom institutional domain SSL included' : 'Dedicated Campusone subdomain'}</li>
                  <li>• {p.modules.length} configurable ERP &amp; CRM modules</li>
                </ul>
              </div>
              <Link
                href={`/book-demo?plan=${encodeURIComponent(p.code)}`}
                className="mt-6 block rounded-[10px] border border-[#981A1E] px-4 py-2 text-center text-xs font-semibold text-[#981A1E] transition hover:bg-[#981A1E] hover:text-white"
              >
                Request Institutional Proposal
              </Link>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LiveClientsSection() {
  const [clients, setClients] = useState<ShowcaseClient[]>([]);
  useEffect(() => {
    void apiFetch<ShowcaseClient[]>('/public/saas/clients').then(setClients).catch(() => {});
  }, []);

  if (clients.length === 0) {
    return (
      <div className="rounded-[10px] border border-slate-200 bg-white p-6 text-sm text-[#555555]">
        Approved institutional client showcase profiles appear here once cleared by institution administrators.
      </div>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {clients.map((c) => (
        <div key={c.code} className="rounded-[10px] border border-slate-200 bg-white p-6" style={{ borderLeftWidth: 4, borderLeftColor: c.brandColor }}>
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#555555]">Client Code: {c.code}</div>
              <h3 className="mt-1 text-lg font-bold text-[#0F172A]">{c.name}</h3>
              {c.subtitle && <p className="mt-1 text-xs text-[#555555]">{c.subtitle}</p>}
              {c.accreditation && <p className="mt-1 text-[11px] font-medium text-[#981A1E]">{c.accreditation}</p>}
            </div>
            {c.code === 'PEC01' && <img src="/pec-logo.png" alt={c.name} className="h-12 w-12 object-contain" />}
          </div>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link href={`/college/${c.code}/login`} className="rounded-[10px] bg-[#981A1E] px-3.5 py-2 font-semibold text-white">
              Open {c.code} Sign-In
            </Link>
            {c.code === 'PEC01' && (
              <Link href="/admissions" className="rounded-[10px] border border-slate-300 px-3.5 py-2 font-semibold text-[#0F172A]">
                PEC01 Admissions
              </Link>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export function DemoLeadForm({ sourceType = 'WEBSITE_DEMO', heading = 'Book an Institutional Demo' }: { sourceType?: string; heading?: string }) {
  const [form, setForm] = useState({
    collegeName: '',
    city: '',
    contactPerson: '',
    designation: '',
    email: '',
    phone: '',
    estimatedStudents: '1500',
    expectedPlanCode: 'PROFESSIONAL',
    notes: '',
  });
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setStatus(null);
    try {
      const res = await apiFetch<{ submitted: boolean; leadId: string }>('/public/saas/demo-request', {
        method: 'POST',
        body: JSON.stringify({
          sourceType,
          collegeName: form.collegeName,
          city: form.city,
          contactPerson: form.contactPerson,
          designation: form.designation,
          email: form.email,
          phone: form.phone,
          estimatedStudents: Number(form.estimatedStudents || 1000),
          expectedPlanCode: form.expectedPlanCode,
          notes: form.notes,
        }),
      });
      setStatus(`Request recorded in Campusone Sales CRM (Reference ${res.leadId.slice(0, 8)}). Our institutional onboarding team will follow up.`);
      setForm({ collegeName: '', city: '', contactPerson: '', designation: '', email: '', phone: '', estimatedStudents: '1500', expectedPlanCode: 'PROFESSIONAL', notes: '' });
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Unable to submit request right now');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4 rounded-[10px] border border-slate-200 bg-white p-6">
      <h2 className="text-lg font-bold text-[#0F172A]">{heading}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-xs font-medium text-[#555555]">
          Institution / College Name *
          <input required value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          City / State
          <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Contact Person *
          <input required value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Designation
          <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} placeholder="Principal / Director / IT Head" className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Work Email *
          <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Phone *
          <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Estimated Student Count
          <input type="number" min={50} value={form.estimatedStudents} onChange={(e) => setForm({ ...form, estimatedStudents: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
        </label>
        <label className="text-xs font-medium text-[#555555]">
          Plan of Interest
          <select value={form.expectedPlanCode} onChange={(e) => setForm({ ...form, expectedPlanCode: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]">
            <option value="TRIAL">Free Trial</option>
            <option value="STARTER">Starter</option>
            <option value="PROFESSIONAL">Professional</option>
            <option value="ENTERPRISE">Enterprise</option>
            <option value="ENTERPRISE_PLUS">Enterprise Plus</option>
            <option value="CUSTOM">Custom Institutional Plan</option>
          </select>
        </label>
      </div>
      <label className="block text-xs font-medium text-[#555555]">
        Modules or Integration Notes
        <textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm text-[#0F172A]" />
      </label>
      {err && <div role="alert" className="rounded-[10px] border border-red-200 bg-red-50 p-3 text-xs text-red-700">{err}</div>}
      {status && <div role="status" className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">{status}</div>}
      <button type="submit" disabled={busy} className="rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60">
        {busy ? 'Submitting...' : 'Submit Demo Request'}
      </button>
    </form>
  );
}

export function LiveSystemStatusWidget() {
  const [st, setSt] = useState<{ status: string; services: { api: string; database: string; redis: string }; checkedAt: string; announcements: Array<{ id: string; title: string; body: string }> } | null>(null);
  useEffect(() => {
    void apiFetch<typeof st>('/public/saas/system-status').then(setSt).catch(() => {});
  }, []);
  if (!st) return <div className="rounded-[10px] border bg-white p-6 text-sm text-[#555555]">Checking live service status...</div>;
  return (
    <div className="space-y-4">
      <div className="rounded-[10px] border border-slate-200 bg-white p-6">
        <div className="text-xs font-semibold uppercase tracking-wider text-[#555555]">Overall Platform Status</div>
        <div className="mt-1 text-2xl font-bold text-[#0F172A]">{st.status}</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-[10px] border bg-[#F8FAFC] p-3">REST API: <strong className="uppercase">{st.services.api}</strong></div>
          <div className="rounded-[10px] border bg-[#F8FAFC] p-3">PostgreSQL 16 (RLS): <strong className="uppercase">{st.services.database}</strong></div>
          <div className="rounded-[10px] border bg-[#F8FAFC] p-3">Redis Cache: <strong className="uppercase">{st.services.redis}</strong></div>
        </div>
        <p className="mt-3 text-[11px] text-[#555555]">Last verified: {new Date(st.checkedAt).toLocaleString()}</p>
      </div>
    </div>
  );
}
