'use client';

import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../lib/api';

interface SelfServiceData {
  institution?: { code: string; name: string; lifecycleStatus: string; accessPolicy: string };
  subscription?: {
    planCode: string;
    billingCycle: string;
    status: string;
    currentPeriodEnd: string;
    studentLimit: number;
    staffLimit: number;
    storageQuotaGb: number;
    aiMonthlyQueries: number;
  } | null;
  entitlements: Array<{ moduleKey: string; enabled: boolean }>;
  usage: Array<{ metricKey: string; quantity: number }>;
  alerts: Array<{ metricKey: string; thresholdPct: number }>;
  domains: Array<{ id: string; domain: string; status: string; sslStatus: string }>;
  invoices: Array<{ id: string; invoiceNumber: string; planCode: string; totalAmountPaise: number; status: string }>;
  tickets: Array<{ id: string; requestType: string; subject: string; status: string; priority: string }>;
}

export function TenantSubscriptionPanel({ onToast }: { onToast: (m: string) => void }) {
  const [data, setData] = useState<SelfServiceData | null>(null);
  const [reqForm, setReqForm] = useState({ requestType: 'PLAN_UPGRADE', priority: 'MEDIUM', subject: '', description: '' });
  const [campForm, setCampForm] = useState({ assistantName: 'CampChamp', welcomeMessage: '', contactDetails: '' });

  async function load() {
    const res = await apiFetch<SelfServiceData>('/tenant/subscription').catch(() => null);
    setData(res);
    const cfg = await apiFetch<{ assistantName?: string; welcomeMessage?: string; contactDetails?: string }>('/tenant/subscription/campchamp-config').catch(() => null);
    if (cfg) {
      setCampForm({
        assistantName: cfg.assistantName || 'CampChamp',
        welcomeMessage: cfg.welcomeMessage || '',
        contactDetails: cfg.contactDetails || '',
      });
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (!data) {
    return <div className="rounded-[10px] border bg-surface p-6 text-sm text-muted">Loading institutional subscription details...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-[10px] border border-border bg-surface p-6">
        <h2 className="text-base font-bold text-text">Active Subscription &amp; Capacity</h2>
        {data.subscription ? (
          <div className="mt-4 grid gap-4 sm:grid-cols-4 text-xs">
            <div className="rounded-[10px] border bg-bg p-3"><div className="text-muted">Plan / Status</div><strong className="text-sm">{data.subscription.planCode} • {data.subscription.status}</strong></div>
            <div className="rounded-[10px] border bg-bg p-3"><div className="text-muted">Limits</div><strong className="text-sm">{data.subscription.studentLimit} Students / {data.subscription.staffLimit} Staff</strong></div>
            <div className="rounded-[10px] border bg-bg p-3"><div className="text-muted">Storage &amp; AI</div><strong className="text-sm">{data.subscription.storageQuotaGb} GB / {data.subscription.aiMonthlyQueries} AI/mo</strong></div>
            <div className="rounded-[10px] border bg-bg p-3"><div className="text-muted">Renewal Date</div><strong className="text-sm">{new Date(data.subscription.currentPeriodEnd).toLocaleDateString()}</strong></div>
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted">Institution running on baseline charter entitlements ({data.institution?.lifecycleStatus || 'ACTIVE'}).</p>
        )}
      </div>

      {data.alerts.length > 0 && (
        <div className="rounded-[10px] border border-orange-300 bg-orange-50 p-4 text-xs text-orange-900">
          <strong>Quota Alerts:</strong>{' '}
          {data.alerts.map((a) => `${a.metricKey} reached ${a.thresholdPct}%`).join(' • ')}
        </div>
      )}

      <div className="rounded-[10px] border border-border bg-surface p-6">
        <h3 className="text-sm font-bold">Enabled Modules</h3>
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          {data.entitlements.length === 0 ? (
            <span className="text-muted">All 80 baseline ERP/CRM modules enabled.</span>
          ) : (
            data.entitlements.map((e) => (
              <span key={e.moduleKey} className={`rounded-[10px] border px-2.5 py-1 font-medium uppercase ${e.enabled ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200 bg-slate-100 text-slate-500'}`}>
                {e.moduleKey}: {e.enabled ? 'ON' : 'OFF'}
              </span>
            ))
          )}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/tenant/subscription/requests', { method: 'POST', body: JSON.stringify(reqForm) });
            onToast('Upgrade / capacity request submitted to Campusone Platform Team.');
            setReqForm({ requestType: 'PLAN_UPGRADE', priority: 'MEDIUM', subject: '', description: '' });
            await load();
          }}
          className="space-y-3 rounded-[10px] border border-border bg-surface p-6 text-xs"
        >
          <h3 className="text-sm font-bold">Request Plan Change, Storage, Domain or Support</h3>
          <select value={reqForm.requestType} onChange={(e) => setReqForm({ ...reqForm, requestType: e.target.value })} className="w-full rounded-[10px] border border-border bg-bg px-3 py-2">
            <option value="PLAN_UPGRADE">Plan Upgrade</option>
            <option value="EXTRA_STORAGE">Additional Storage Capacity</option>
            <option value="STUDENT_CAPACITY">Additional Student Capacity</option>
            <option value="ADD_MODULE">Enable Additional Module</option>
            <option value="CUSTOM_DOMAIN">Custom Domain Onboarding</option>
            <option value="BILLING_CORRECTION">Billing Correction</option>
            <option value="TECHNICAL_SUPPORT">Technical Support</option>
          </select>
          <input required placeholder="Subject" value={reqForm.subject} onChange={(e) => setReqForm({ ...reqForm, subject: e.target.value })} className="w-full rounded-[10px] border border-border bg-bg px-3 py-2" />
          <textarea required rows={3} placeholder="Details..." value={reqForm.description} onChange={(e) => setReqForm({ ...reqForm, description: e.target.value })} className="w-full rounded-[10px] border border-border bg-bg px-3 py-2" />
          <button type="submit" className="rounded-[10px] bg-primary px-4 py-2 font-semibold text-white">Submit Request</button>
        </form>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await apiFetch('/tenant/subscription/campchamp-config', { method: 'PATCH', body: JSON.stringify(campForm) });
            onToast('Tenant CampChamp branding saved cleanly.');
          }}
          className="space-y-3 rounded-[10px] border border-border bg-surface p-6 text-xs"
        >
          <h3 className="text-sm font-bold">Institution CampChamp AI Configuration</h3>
          <input value={campForm.assistantName} onChange={(e) => setCampForm({ ...campForm, assistantName: e.target.value })} placeholder="Assistant Name (Default: CampChamp)" className="w-full rounded-[10px] border border-border bg-bg px-3 py-2" />
          <textarea rows={2} value={campForm.welcomeMessage} onChange={(e) => setCampForm({ ...campForm, welcomeMessage: e.target.value })} placeholder="Welcome greeting for students & staff" className="w-full rounded-[10px] border border-border bg-bg px-3 py-2" />
          <input value={campForm.contactDetails} onChange={(e) => setCampForm({ ...campForm, contactDetails: e.target.value })} placeholder="College helpdesk phone / email" className="w-full rounded-[10px] border border-border bg-bg px-3 py-2" />
          <button type="submit" className="rounded-[10px] bg-primary px-4 py-2 font-semibold text-white">Save Assistant Config</button>
        </form>
      </div>

      <div className="rounded-[10px] border border-border bg-surface p-6 text-xs">
        <h3 className="text-sm font-bold mb-2">Subscription Invoices ({data.invoices.length})</h3>
        {data.invoices.length === 0 ? (
          <p className="text-muted">No subscription invoices issued yet.</p>
        ) : (
          <div className="space-y-2">
            {data.invoices.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between border-b pb-2 last:border-0">
                <span><strong>{inv.invoiceNumber}</strong> • {inv.planCode} • ₹{Math.round(inv.totalAmountPaise / 100).toLocaleString('en-IN')} ({inv.status})</span>
                <a href={`/api/v1/tenant/subscription/invoices/${inv.id}/pdf`} className="font-semibold text-primary underline">Download PDF</a>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
