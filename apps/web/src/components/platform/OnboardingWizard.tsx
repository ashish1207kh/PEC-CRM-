'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../../lib/api';

const MODULES_LIST = [
  'crm',
  'marketing',
  'students',
  'people',
  'setup',
  'timetable',
  'attendance',
  'marks',
  'results',
  'ai_marks',
  'fees',
  'library',
  'hostel',
  'transport',
  'mess',
  'placement',
  'complaints',
  'certificates',
  'grc',
  'reports',
  'devices',
  'campchamp',
  'analytics',
  'storage',
];

const STEPS = [
  '1. College Info',
  '2. Branding',
  '3. Domain',
  '4. Subscription',
  '5. First Admin',
  '6. Review',
  '7. Provisioned',
];

export function OnboardingWizard() {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [idempotencyKey] = useState(() => `onb-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
  const [result, setResult] = useState<{ code: string; loginPath: string; activationToken?: string; idempotentReplay?: boolean } | null>(null);

  const [form, setForm] = useState({
    collegeName: '',
    shortName: '',
    code: '',
    institutionType: 'ENGINEERING',
    affiliation: 'Anna University',
    isAutonomous: true,
    address: '',
    city: '',
    state: 'Tamil Nadu',
    country: 'India',
    postalCode: '',
    website: '',
    contactEmail: '',
    contactPhone: '',
    primaryColor: '#981A1E',
    secondaryColor: '#555555',
    accentColor: '#EB8240',
    logoDataUrl: '',
    tagline: '',
    subdomain: '',
    customDomain: '',
    planCode: 'TRIAL',
    billingCycle: 'ANNUAL',
    trialDays: '14',
    enabledModules: [...MODULES_LIST],
    adminName: '',
    adminDesignation: 'College Super Admin',
    adminEmail: '',
    adminPhone: '',
  });

  function toggleModule(mod: string) {
    setForm((prev) => ({
      ...prev,
      enabledModules: prev.enabledModules.includes(mod)
        ? prev.enabledModules.filter((m) => m !== mod)
        : [...prev.enabledModules, mod],
    }));
  }

  async function submitProvision() {
    setBusy(true);
    setErr(null);
    try {
      const res = await apiFetch<typeof result>('/platform/colleges/onboard', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          code: form.code.trim().toUpperCase(),
          trialDays: Number(form.trialDays || 14),
          idempotencyKey,
        }),
      });
      setResult(res);
      setStep(6);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Provisioning failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A]">New College Onboarding Wizard</h1>
          <p className="text-xs text-[#555555]">Transactional, retry-safe provisioning with zero shared business data.</p>
        </div>
        <Link href="/platform/colleges" className="rounded-[10px] border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">
          Back to Colleges
        </Link>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-7">
        {STEPS.map((label, idx) => (
          <button
            key={label}
            type="button"
            disabled={step === 6 || idx > Math.max(step, 5)}
            onClick={() => idx < 6 && setStep(idx)}
            className={`rounded-[10px] border px-2.5 py-2 text-left text-[11px] font-semibold ${
              idx === step
                ? 'border-[#981A1E] bg-[#981A1E] text-white'
                : idx < step
                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                  : 'border-slate-200 bg-white text-[#555555]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {err && <div role="alert" className="rounded-[10px] border border-red-200 bg-red-50 p-3 text-xs text-red-700">{err}</div>}

      <div className="rounded-[10px] border border-slate-200 bg-white p-6">
        {step === 0 && (
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <label className="font-medium">College Name *<input value={form.collegeName} onChange={(e) => setForm({ ...form, collegeName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Unique College Code *<input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="e.g. ALPHA03" className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm uppercase" /></label>
            <label className="font-medium">Short Name<input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Institution Type
              <select value={form.institutionType} onChange={(e) => setForm({ ...form, institutionType: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm">
                <option value="ENGINEERING">Engineering</option>
                <option value="ARTS_SCIENCE">Arts &amp; Science</option>
                <option value="UNIVERSITY">Deemed / Private University</option>
              </select>
            </label>
            <label className="font-medium">University Affiliation<input value={form.affiliation} onChange={(e) => setForm({ ...form, affiliation: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">City<input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium sm:col-span-2">Address<input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Contact Email<input type="email" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Contact Phone<input value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="font-medium">Primary Colour<input type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} className="mt-1 block h-10 w-full rounded-[10px] border" /></label>
              <label className="font-medium">Secondary Colour<input type="color" value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} className="mt-1 block h-10 w-full rounded-[10px] border" /></label>
              <label className="font-medium">Accent Colour<input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} className="mt-1 block h-10 w-full rounded-[10px] border" /></label>
            </div>
            <label className="block font-medium">Tagline<input value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} placeholder="An Autonomous Institution" className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="block font-medium">College Logo (PNG/JPEG/WebP, max 60 KB)
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f || f.size > 61440) {
                    setErr('Logo must be under 60 KB.');
                    return;
                  }
                  const r = new FileReader();
                  r.onload = () => setForm((p) => ({ ...p, logoDataUrl: String(r.result) }));
                  r.readAsDataURL(f);
                }}
                className="mt-1 block"
              />
            </label>
            <div className="rounded-[10px] border-l-4 bg-[#F8FAFC] p-4" style={{ borderLeftColor: form.primaryColor }}>
              <div className="text-[11px] font-bold uppercase text-[#555555]">Live Login Identity Preview</div>
              <div className="mt-2 flex items-center gap-3">
                {form.logoDataUrl && <img src={form.logoDataUrl} alt="Logo" className="h-10 w-10 object-contain" />}
                <div>
                  <div className="font-bold text-sm">{form.collegeName || 'New Institution Name'}</div>
                  <div className="text-xs text-[#555555]">{form.tagline || form.affiliation}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div className="rounded-[10px] border bg-[#F8FAFC] p-4 sm:col-span-2">
              <strong>Default Campusone Login URL:</strong>{' '}
              <code>/college/{form.code || 'CODE'}/login</code>
            </div>
            <label className="font-medium">Subdomain Prefix<input value={form.subdomain} onChange={(e) => setForm({ ...form, subdomain: e.target.value.toLowerCase() })} placeholder={form.code ? form.code.toLowerCase() : 'college'} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Custom College Domain (Optional)<input value={form.customDomain} onChange={(e) => setForm({ ...form, customDomain: e.target.value })} placeholder="erp.college.edu.in" className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 text-xs">
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="font-medium">Subscription Plan
                <select value={form.planCode} onChange={(e) => setForm({ ...form, planCode: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm">
                  <option value="TRIAL">Free Trial</option>
                  <option value="STARTER">Starter</option>
                  <option value="PROFESSIONAL">Professional</option>
                  <option value="ENTERPRISE">Enterprise</option>
                  <option value="ENTERPRISE_PLUS">Enterprise Plus</option>
                  <option value="CUSTOM">Custom Institutional Plan</option>
                </select>
              </label>
              <label className="font-medium">Billing Cycle
                <select value={form.billingCycle} onChange={(e) => setForm({ ...form, billingCycle: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm">
                  <option value="ANNUAL">Annual</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="QUARTERLY">Quarterly</option>
                </select>
              </label>
              <label className="font-medium">Trial Period (Days)<input type="number" min={0} value={form.trialDays} onChange={(e) => setForm({ ...form, trialDays: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            </div>
            <div>
              <div className="mb-2 font-semibold">Enabled Modules ({form.enabledModules.length}/{MODULES_LIST.length})</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {MODULES_LIST.map((m) => (
                  <label key={m} className="flex items-center gap-2 rounded border p-2">
                    <input type="checkbox" checked={form.enabledModules.includes(m)} onChange={() => toggleModule(m)} />
                    <span className="uppercase">{m}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <label className="font-medium">First Administrator Name *<input value={form.adminName} onChange={(e) => setForm({ ...form, adminName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Administrator Email *<input type="email" value={form.adminEmail} onChange={(e) => setForm({ ...form, adminEmail: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Designation<input value={form.adminDesignation} onChange={(e) => setForm({ ...form, adminDesignation: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
            <label className="font-medium">Phone<input value={form.adminPhone} onChange={(e) => setForm({ ...form, adminPhone: e.target.value })} className="mt-1 w-full rounded-[10px] border border-slate-300 px-3 py-2 text-sm" /></label>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-3 text-xs">
            <h2 className="text-base font-bold">Review &amp; Confirm Provisioning</h2>
            <p><strong>College:</strong> {form.collegeName} ({form.code})</p>
            <p><strong>Plan &amp; Cycle:</strong> {form.planCode} / {form.billingCycle}</p>
            <p><strong>First Admin:</strong> {form.adminName} ({form.adminEmail})</p>
            <p><strong>Modules Enabled:</strong> {form.enabledModules.length} packs (29 college roles provisioned cleanly, zero data copied)</p>
            <button
              type="button"
              disabled={busy}
              onClick={submitProvision}
              className="rounded-[10px] bg-[#981A1E] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
            >
              {busy ? 'Provisioning Transaction...' : 'Provision New College Tenant'}
            </button>
          </div>
        )}

        {step === 6 && result && (
          <div className="space-y-4 text-xs">
            <div className="rounded-[10px] border border-emerald-300 bg-emerald-50 p-4 text-emerald-900">
              <strong>Institution {result.code} provisioned cleanly!</strong>
            </div>
            <div>
              <strong>College Login URL:</strong>{' '}
              <Link href={result.loginPath} className="text-[#981A1E] underline">{result.loginPath}</Link>
            </div>
            {result.activationToken && (
              <div className="rounded-[10px] border border-orange-200 bg-orange-50 p-4">
                <strong>Single-Use Admin Activation Code (24h TTL):</strong>
                <code className="mt-2 block break-all bg-white p-2 rounded border">{result.activationToken}</code>
                <p className="mt-2 text-[#555555]">Send privately to {form.adminEmail} for /activate.</p>
              </div>
            )}
          </div>
        )}

        {step < 5 && (
          <div className="mt-6 flex justify-between border-t pt-4">
            <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className="rounded-[10px] border px-4 py-2 text-xs font-semibold disabled:opacity-40">
              Previous
            </button>
            <button type="button" onClick={() => setStep(step + 1)} className="rounded-[10px] bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white">
              Next Step
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
