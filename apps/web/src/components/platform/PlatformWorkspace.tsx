'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiFetch, exportToCsv } from '../../lib/api';

function fmtInr(paise: number | null | undefined) {
  return `₹${Math.round((paise || 0) / 100).toLocaleString('en-IN')}`;
}

export function PlatformWorkspace({ section }: { section: string }) {
  const [dash, setDash] = useState<Record<string, unknown> | null>(null);
  const [colleges, setColleges] = useState<Array<Record<string, unknown>>>([]);
  const [plans, setPlans] = useState<Array<Record<string, unknown>>>([]);
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [domains, setDomains] = useState<Array<Record<string, unknown>>>([]);
  const [prof, setProf] = useState<Record<string, unknown> | null>(null);
  const [leads, setLeads] = useState<Array<Record<string, unknown>>>([]);
  const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
  const [forecasts, setForecasts] = useState<Array<Record<string, unknown>>>([]);
  const [feedbackData, setFeedbackData] = useState<{ total: number; avgRating: number; items: Array<Record<string, unknown>> } | null>(null);
  const [msg, setMsg] = useState('');
  const [search, setSearch] = useState('');

  // Quick interactive inputs
  const [costCalcInput, setCostCalcInput] = useState({ hostingPaise: '120000', databasePaise: '110000', commsPaise: '60000', aiOcrPaise: '80000', supportPaise: '150000', targetMarginBps: '8000', proposedPricePaise: '2500000' });
  const [costResult, setCostResult] = useState<Record<string, unknown> | null>(null);
  const [expenseForm, setExpenseForm] = useState({ category: 'INFRASTRUCTURE', vendorName: 'Railway Cloud', description: 'Staging cluster monthly compute', amountPaise: '650000' });
  const [domainForm, setDomainForm] = useState({ institutionId: '', domain: '' });
  const [forecastForm, setForecastForm] = useState({ name: 'Expected 3-Yr SaaS Growth', scenarioType: 'EXPECTED', initialColleges: '5', avgMonthlyFeePaise: '3500000', monthlyGrowthBps: '800', monthlyChurnBps: '150', infraMonthlyPaise: '4500000', payrollMonthlyPaise: '25000000', marketingMonthlyPaise: '6000000', commsAiMonthlyPaise: '3500000', otherOpexMonthlyPaise: '2500000', cacPaise: '4000000' });

  async function refresh() {
    if (['dashboard', 'storage', 'communications', 'usage', 'security', 'audit', 'health', 'releases', 'settings'].includes(section)) {
      setDash(await apiFetch<Record<string, unknown>>('/platform/dashboard').catch(() => null));
    }
    if (['colleges', 'subscriptions', 'domains'].includes(section)) {
      setColleges(await apiFetch<Array<Record<string, unknown>>>(`/platform/colleges?search=${encodeURIComponent(search)}`).catch(() => []));
    }
    if (section === 'plans') {
      setPlans(await apiFetch<Array<Record<string, unknown>>>('/platform/plans').catch(() => []));
    }
    if (['billing', 'invoices', 'payments', 'renewals'].includes(section)) {
      setInvoices(await apiFetch<Array<Record<string, unknown>>>('/platform/billing/invoices').catch(() => []));
      setColleges(await apiFetch<Array<Record<string, unknown>>>('/platform/colleges').catch(() => []));
    }
    if (section === 'domains') {
      setDomains(await apiFetch<Array<Record<string, unknown>>>('/platform/domains').catch(() => []));
    }
    if (['profitability', 'revenue', 'expenses', 'unit-economics', 'customer-profitability'].includes(section)) {
      setProf(await apiFetch<Record<string, unknown>>('/platform/profitability').catch(() => null));
    }
    if (['analytics', 'renewals'].includes(section)) {
      setLeads(await apiFetch<Array<Record<string, unknown>>>('/platform/sales/leads').catch(() => []));
    }
    if (section === 'support') {
      setTickets(await apiFetch<Array<Record<string, unknown>>>('/platform/support/tickets').catch(() => []));
    }
    if (section === 'forecasting') {
      setForecasts(await apiFetch<Array<Record<string, unknown>>>('/platform/forecasting').catch(() => []));
    }
    if (section === 'feedback') {
      setFeedbackData(await apiFetch<{ total: number; avgRating: number; items: Array<Record<string, unknown>> }>('/platform/feedback').catch(() => null));
    }
  }

  useEffect(() => {
    void refresh();
  }, [section, search]);

  const metrics = (dash?.metrics || {}) as Record<string, number>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold capitalize text-[#0F172A]">{section.replace(/-/g, ' ')}</h1>
          <p className="text-xs text-[#555555]">Live Campusone company control-plane metrics from recorded PostgreSQL records.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/platform/colleges/new" className="rounded-[10px] bg-[#981A1E] px-4 py-2 text-xs font-semibold text-white">
            + Onboard College
          </Link>
        </div>
      </div>

      {msg && <div role="status" className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">{msg}</div>}

      {/* Dashboard & Operational Summary */}
      {dash && ['dashboard', 'storage', 'communications', 'usage', 'security', 'audit', 'health', 'releases', 'settings'].includes(section) && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['Total Colleges', String(metrics.totalColleges || 0)],
              ['Active / Trial / Suspended', `${metrics.activeColleges || 0} / ${metrics.trialColleges || 0} / ${metrics.suspendedColleges || 0}`],
              ['MRR / ARR', `${fmtInr(metrics.mrrPaise)} / ${fmtInr(metrics.arrPaise)}`],
              ['Outstanding Invoices', `${fmtInr(metrics.outstandingInvoicesPaise)} (${metrics.outstandingCount || 0})`],
              ['Cash Collected', fmtInr(metrics.cashCollectedPaise)],
              ['Upcoming Renewals (30d)', String(metrics.upcomingRenewals || 0)],
              ['Open Support Tickets', String(metrics.openSupportTickets || 0)],
              ['Sales CRM Leads', String(metrics.salesPipelineLeads || 0)],
            ].map(([k, v]) => (
              <div key={k} className="rounded-[10px] border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase text-[#555555]">{k}</div>
                <div className="mt-1 text-xl font-bold tabular-nums text-[#0F172A]">{v}</div>
              </div>
            ))}
          </div>

          <div className="rounded-[10px] border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold">Recent Platform Audit Trail</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[#555555]">
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Entity</th>
                    <th className="py-2 pr-4">Timestamp</th>
                  </tr>
                </thead>
                <tbody>
                  {((dash.recentActivity as Array<Record<string, unknown>>) || []).map((a) => (
                    <tr key={String(a.id)} className="border-b last:border-0">
                      <td className="py-2 pr-4 font-semibold">{String(a.action)}</td>
                      <td className="py-2 pr-4">{String(a.entity)}</td>
                      <td className="py-2 pr-4 text-[#555555]">{new Date(String(a.createdAt)).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Colleges & Lifecycle Controls */}
      {['colleges', 'subscriptions'].includes(section) && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by college name or code..."
              className="w-full max-w-sm rounded-[10px] border border-slate-300 bg-white px-3.5 py-2 text-xs"
            />
            <button
              type="button"
              onClick={() => exportToCsv('campusone_colleges.csv', colleges.map((c) => ({ code: c.code, name: c.name, status: c.lifecycleStatus })))}
              className="rounded-[10px] border bg-white px-3 py-2 text-xs font-semibold"
            >
              Export CSV
            </button>
          </div>
          <div className="space-y-3">
            {colleges.map((c) => {
              const id = String(c.id);
              const sub = c.subscription as { plan_code?: string; status?: string } | null;
              return (
                <div key={id} className="rounded-[10px] border border-slate-200 bg-white p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="border-l-4 pl-3" style={{ borderLeftColor: String(c.brandColor || '#981A1E') }}>
                    <div className="font-bold text-sm">{String(c.name)} ({String(c.code)})</div>
                    <div className="text-xs text-[#555555]">
                      Lifecycle: <strong>{String(c.lifecycleStatus)}</strong> • Access: {String(c.accessPolicy)} • Plan: {sub?.plan_code || 'PEC_BASELINE'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    <Link href={`/college/${String(c.code)}/login`} className="rounded-[10px] border px-3 py-1.5 font-semibold">Login URL</Link>
                    {c.lifecycleStatus !== 'SUSPENDED' ? (
                      <button
                        type="button"
                        onClick={async () => {
                          if (String(c.code) === 'PEC01' && !window.confirm('Suspend PEC01? This blocks non-billing access immediately.')) return;
                          await apiFetch(`/platform/colleges/${id}/lifecycle`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'SUSPEND', reasonCode: 'ADMIN_ACTION', reasonNote: 'Suspended via Platform Admin Console', accessPolicy: 'BILLING_ONLY', confirmed: true }),
                          });
                          setMsg(`${String(c.code)} suspended (BILLING_ONLY).`);
                          await refresh();
                        }}
                        className="rounded-[10px] border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                      >
                        Suspend
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/platform/colleges/${id}/lifecycle`, {
                            method: 'POST',
                            body: JSON.stringify({ action: 'REACTIVATE', reasonNote: 'Reactivated via Platform Admin Console' }),
                          });
                          setMsg(`${String(c.code)} reactivated cleanly.`);
                          await refresh();
                        }}
                        className="rounded-[10px] bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                      >
                        Reactivate
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/platform/subscriptions/${id}/change`, {
                          method: 'POST',
                          body: JSON.stringify({ planCode: 'ENTERPRISE', billingCycle: 'ANNUAL', reason: 'Platform Admin Upgrade' }),
                        });
                        setMsg(`${String(c.code)} switched to ENTERPRISE entitlements.`);
                        await refresh();
                      }}
                      className="rounded-[10px] border border-[#981A1E] px-3 py-1.5 font-semibold text-[#981A1E]"
                    >
                      Apply Enterprise Plan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Commercial Plans */}
      {section === 'plans' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={String(p.id)} className="rounded-[10px] border border-slate-200 bg-white p-5 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#981A1E]">{String(p.code)}</span>
                <span className="rounded bg-slate-100 px-2 py-0.5">{String(p.status)}</span>
              </div>
              <div className="font-bold text-base">{String(p.name)}</div>
              <p className="text-xs text-[#555555]">{String(p.description)}</p>
              <div className="text-xs">Monthly: <strong>{fmtInr(Number(p.monthlyPricePaise))}</strong> • Annual: <strong>{fmtInr(Number(p.annualPricePaise))}</strong></div>
              <div className="flex gap-2 text-xs">
                {!p.isPublished ? (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/platform/plans/${String(p.id)}/publish`, { method: 'POST' });
                      setMsg(`Plan ${String(p.code)} published.`);
                      await refresh();
                    }}
                    className="rounded-[10px] bg-[#981A1E] px-3 py-1.5 font-semibold text-white"
                  >
                    Publish
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/platform/plans/${String(p.id)}/archive`, { method: 'POST' });
                      setMsg(`Plan ${String(p.code)} archived.`);
                      await refresh();
                    }}
                    className="rounded-[10px] border px-3 py-1.5 font-semibold"
                  >
                    Archive
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Invoices & Payments */}
      {['billing', 'invoices', 'payments'].includes(section) && (
        <div className="space-y-4">
          <div className="rounded-[10px] border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold mb-3">Issued Subscription Invoices ({invoices.length})</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[#555555]">
                    <th className="py-2 pr-3">Invoice No</th>
                    <th className="py-2 pr-3">College</th>
                    <th className="py-2 pr-3">Plan / Period</th>
                    <th className="py-2 pr-3">Total (INR)</th>
                    <th className="py-2 pr-3">Paid</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {invoices.map((inv) => (
                    <tr key={String(inv.id)} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-semibold">{String(inv.invoice_number || inv.invoiceNumber)}</td>
                      <td className="py-2 pr-3">{String(inv.institution_code || '')}</td>
                      <td className="py-2 pr-3">{String(inv.plan_code || inv.planCode)}</td>
                      <td className="py-2 pr-3 tabular-nums">{fmtInr(Number(inv.total_amount_paise || inv.totalAmountPaise))}</td>
                      <td className="py-2 pr-3 tabular-nums">{fmtInr(Number(inv.paid_amount_paise || inv.paidAmountPaise))}</td>
                      <td className="py-2 pr-3">{String(inv.status)}</td>
                      <td className="py-2 pr-3">
                        <a
                          href={`/api/v1/platform/billing/${String(inv.institution_id || inv.institutionId)}/invoices/${String(inv.id)}/pdf`}
                          className="text-[#981A1E] underline"
                        >
                          PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Custom Domains */}
      {section === 'domains' && (
        <div className="space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!domainForm.institutionId || !domainForm.domain) return;
              await apiFetch(`/platform/domains/${domainForm.institutionId}`, {
                method: 'POST',
                body: JSON.stringify({ domain: domainForm.domain, domainType: 'CUSTOM' }),
              });
              setMsg('Domain registered. Complete DNS TXT verification before activation.');
              setDomainForm({ institutionId: '', domain: '' });
              await refresh();
            }}
            className="flex flex-wrap gap-3 rounded-[10px] border bg-white p-4 text-xs"
          >
            <select value={domainForm.institutionId} onChange={(e) => setDomainForm({ ...domainForm, institutionId: e.target.value })} required className="rounded-[10px] border px-3 py-2">
              <option value="">Select College...</option>
              {colleges.map((c) => <option key={String(c.id)} value={String(c.id)}>{String(c.code)} — {String(c.name)}</option>)}
            </select>
            <input required placeholder="erp.college.edu.in" value={domainForm.domain} onChange={(e) => setDomainForm({ ...domainForm, domain: e.target.value })} className="rounded-[10px] border px-3 py-2" />
            <button type="submit" className="rounded-[10px] bg-[#981A1E] px-4 py-2 font-semibold text-white">Add Domain</button>
          </form>

          <div className="rounded-[10px] border bg-white p-5 text-xs space-y-2">
            {domains.map((d) => (
              <div key={String(d.id)} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
                <div>
                  <strong>{String(d.domain)}</strong> ({String(d.institution_code || '')}) • Status: <strong>{String(d.status)}</strong>
                  <div className="text-[11px] text-[#555555]">TXT: <code>{String(d.dns_verification_txt || d.dnsVerificationTxt)}</code></div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/platform/domains/${String(d.institution_id || d.institutionId)}/${String(d.id)}/verify`, { method: 'POST', body: JSON.stringify({}) });
                      setMsg(`Checked DNS TXT for ${String(d.domain)}.`);
                      await refresh();
                    }}
                    className="rounded-[10px] border px-3 py-1.5 font-semibold"
                  >
                    Reverify DNS
                  </button>
                  {!d.isPrimary && !d.is_primary && (
                    <button
                      type="button"
                      onClick={async () => {
                        await apiFetch(`/platform/domains/${String(d.institution_id || d.institutionId)}/${String(d.id)}/primary`, { method: 'PATCH' });
                        setMsg(`Marked ${String(d.domain)} as primary domain.`);
                        await refresh();
                      }}
                      className="rounded-[10px] border border-[#981A1E] px-3 py-1.5 font-semibold text-[#981A1E]"
                    >
                      Make Primary
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/platform/domains/${String(d.institution_id || d.institutionId)}/${String(d.id)}`, { method: 'DELETE' });
                      setMsg(`Removed domain ${String(d.domain)}.`);
                      await refresh();
                    }}
                    className="rounded-[10px] border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Profitability & Unit Economics */}
      {prof && ['profitability', 'revenue', 'expenses', 'unit-economics', 'customer-profitability'].includes(section) && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ['MRR', fmtInr(Number(prof.mrrPaise))],
              ['Recognized Revenue', fmtInr(Number(prof.recognizedRevenuePaise))],
              ['Cash Collected', fmtInr(Number(prof.cashCollectedPaise))],
              ['Gross Profit / Margin', `${fmtInr(Number(prof.grossProfitPaise))} (${(Number(prof.grossMarginBps || 0) / 100).toFixed(1)}%)`],
              ['Operating Profit', `${fmtInr(Number(prof.operatingProfitPaise))} (${(Number(prof.operatingMarginBps || 0) / 100).toFixed(1)}%)`],
              ['ARPU', fmtInr(Number(prof.arpuPaise))],
              ['Receivables', fmtInr(Number(prof.outstandingReceivablesPaise))],
              ['Retention / Churn', `${(Number(prof.retentionRateBps || 10000) / 100).toFixed(1)}% / ${(Number(prof.churnRateBps || 0) / 100).toFixed(1)}%`],
            ].map(([k, v]) => (
              <div key={k} className="rounded-[10px] border border-slate-200 bg-white p-4">
                <div className="text-[11px] font-semibold uppercase text-[#555555]">{k}</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-[#0F172A]">{v}</div>
              </div>
            ))}
          </div>

          {section === 'unit-economics' && (
            <div className="rounded-[10px] border border-slate-200 bg-white p-5 space-y-4 text-xs">
              <h2 className="text-base font-bold">Cost-Based Pricing Calculator (Target Margin: 80% Default)</h2>
              <div className="grid gap-3 sm:grid-cols-4">
                <label>Hosting (Paise)<input type="number" value={costCalcInput.hostingPaise} onChange={(e) => setCostCalcInput({ ...costCalcInput, hostingPaise: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                <label>DB + Redis (Paise)<input type="number" value={costCalcInput.databasePaise} onChange={(e) => setCostCalcInput({ ...costCalcInput, databasePaise: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                <label>AI/OCR + Comms (Paise)<input type="number" value={costCalcInput.aiOcrPaise} onChange={(e) => setCostCalcInput({ ...costCalcInput, aiOcrPaise: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                <label>Proposed Price (Paise)<input type="number" value={costCalcInput.proposedPricePaise} onChange={(e) => setCostCalcInput({ ...costCalcInput, proposedPricePaise: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
              </div>
              <button
                type="button"
                onClick={async () => {
                  const r = await apiFetch<Record<string, unknown>>('/platform/costing/calculate', {
                    method: 'POST',
                    body: JSON.stringify({
                      hostingPaise: Number(costCalcInput.hostingPaise),
                      databasePaise: Number(costCalcInput.databasePaise),
                      aiOcrPaise: Number(costCalcInput.aiOcrPaise),
                      commsPaise: Number(costCalcInput.commsPaise),
                      supportPaise: Number(costCalcInput.supportPaise),
                      targetMarginBps: Number(costCalcInput.targetMarginBps),
                      proposedPricePaise: Number(costCalcInput.proposedPricePaise),
                    }),
                  });
                  setCostResult(r);
                }}
                className="rounded-[10px] bg-[#981A1E] px-4 py-2 font-semibold text-white"
              >
                Calculate Recommended Subscription Price
              </button>
              {costResult && (
                <div className="rounded-[10px] border bg-[#F8FAFC] p-4 space-y-1">
                  <div>Direct Service Cost: <strong>{fmtInr(Number(costResult.directCostPaise))}</strong></div>
                  <div>Minimum Recommended Price: <strong>{fmtInr(Number(costResult.recommendedSellingPricePaise))}</strong></div>
                  <div>Actual Margin: <strong>{(Number(costResult.actualMarginBps) / 100).toFixed(1)}%</strong></div>
                  {Boolean(costResult.warning) && <div className="text-red-700 font-semibold">{String(costResult.warning)}</div>}
                </div>
              )}
            </div>
          )}

          {section === 'expenses' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/platform/expenses', {
                  method: 'POST',
                  body: JSON.stringify({ ...expenseForm, amountPaise: Number(expenseForm.amountPaise) }),
                });
                setMsg('Company expense recorded.');
                await refresh();
              }}
              className="flex flex-wrap gap-3 rounded-[10px] border bg-white p-4 text-xs"
            >
              <input value={expenseForm.vendorName} onChange={(e) => setExpenseForm({ ...expenseForm, vendorName: e.target.value })} placeholder="Vendor" className="rounded border px-3 py-2" />
              <input value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} placeholder="Description" className="rounded border px-3 py-2" />
              <input type="number" value={expenseForm.amountPaise} onChange={(e) => setExpenseForm({ ...expenseForm, amountPaise: e.target.value })} placeholder="Amount Paise" className="rounded border px-3 py-2" />
              <button type="submit" className="rounded-[10px] bg-[#981A1E] px-4 py-2 font-semibold text-white">Record Expense</button>
            </form>
          )}

          <div className="rounded-[10px] border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-bold mb-3">Internal Institution Profitability (Company-Only View)</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b text-[#555555]">
                    <th className="py-2 pr-3">College</th>
                    <th className="py-2 pr-3">Plan</th>
                    <th className="py-2 pr-3">Revenue</th>
                    <th className="py-2 pr-3">Direct Cost</th>
                    <th className="py-2 pr-3">Gross Profit</th>
                    <th className="py-2 pr-3">Margin</th>
                    <th className="py-2 pr-3">Classification</th>
                  </tr>
                </thead>
                <tbody>
                  {((prof.customerProfitability as Array<Record<string, unknown>>) || []).map((row) => (
                    <tr key={String(row.institutionId)} className="border-b last:border-0">
                      <td className="py-2 pr-3 font-semibold">{String(row.code)} — {String(row.name)}</td>
                      <td className="py-2 pr-3">{String(row.planCode)}</td>
                      <td className="py-2 pr-3 tabular-nums">{fmtInr(Number(row.recognizedRevenuePaise))}</td>
                      <td className="py-2 pr-3 tabular-nums">{fmtInr(Number(row.directCostPaise))}</td>
                      <td className="py-2 pr-3 tabular-nums">{fmtInr(Number(row.grossProfitPaise))}</td>
                      <td className="py-2 pr-3 tabular-nums">{(Number(row.grossMarginBps || 0) / 100).toFixed(1)}%</td>
                      <td className="py-2 pr-3">{String(row.classification)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Forecasting */}
      {section === 'forecasting' && (
        <div className="space-y-4 text-xs">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await apiFetch('/platform/forecasting', {
                method: 'POST',
                body: JSON.stringify({
                  name: forecastForm.name,
                  scenarioType: forecastForm.scenarioType,
                  initialColleges: Number(forecastForm.initialColleges),
                  avgMonthlyFeePaise: Number(forecastForm.avgMonthlyFeePaise),
                  monthlyGrowthBps: Number(forecastForm.monthlyGrowthBps),
                  monthlyChurnBps: Number(forecastForm.monthlyChurnBps),
                  infraMonthlyPaise: Number(forecastForm.infraMonthlyPaise),
                  payrollMonthlyPaise: Number(forecastForm.payrollMonthlyPaise),
                  marketingMonthlyPaise: Number(forecastForm.marketingMonthlyPaise),
                  commsAiMonthlyPaise: Number(forecastForm.commsAiMonthlyPaise),
                  otherOpexMonthlyPaise: Number(forecastForm.otherOpexMonthlyPaise),
                  cacPaise: Number(forecastForm.cacPaise),
                  months: 60,
                }),
              });
              setMsg('60-month scenario saved & projected.');
              await refresh();
            }}
            className="grid gap-3 rounded-[10px] border bg-white p-5 sm:grid-cols-3"
          >
            <label>Scenario Name<input value={forecastForm.name} onChange={(e) => setForecastForm({ ...forecastForm, name: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
            <label>Initial Colleges<input type="number" value={forecastForm.initialColleges} onChange={(e) => setForecastForm({ ...forecastForm, initialColleges: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
            <label>Avg Monthly Fee (Paise)<input type="number" value={forecastForm.avgMonthlyFeePaise} onChange={(e) => setForecastForm({ ...forecastForm, avgMonthlyFeePaise: e.target.value })} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
            <button type="submit" className="rounded-[10px] bg-[#981A1E] px-4 py-2 font-semibold text-white sm:col-span-3 w-fit">Run 5-Year Financial Projection</button>
          </form>
          {forecasts.map((f) => {
            const p = (f.projectionJson || {}) as { breakEvenColleges?: number; paybackMonths?: number; year3Summary?: { colleges: number; grossRevenuePaise: number }; year5Summary?: { colleges: number; grossRevenuePaise: number } };
            return (
              <div key={String(f.id)} className="rounded-[10px] border bg-white p-4">
                <strong className="text-sm">{String(f.name)} ({String(f.scenarioType)})</strong>
                <div className="mt-2 grid gap-2 sm:grid-cols-4">
                  <div>Break-even: <strong>{p.breakEvenColleges ?? 0} colleges</strong></div>
                  <div>CAC Payback: <strong>{p.paybackMonths ?? 0} months</strong></div>
                  <div>Yr-3 Rev: <strong>{fmtInr(p.year3Summary?.grossRevenuePaise)}/mo</strong></div>
                  <div>Yr-5 Rev: <strong>{fmtInr(p.year5Summary?.grossRevenuePaise)}/mo</strong></div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sales CRM */}
      {['analytics', 'renewals'].includes(section) && (
        <div className="rounded-[10px] border bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold">Campusone Company Sales CRM Leads ({leads.length})</h2>
          {leads.map((l) => (
            <div key={String(l.id)} className="flex flex-wrap items-center justify-between gap-3 border-b pb-3 last:border-0">
              <div>
                <strong>{String(l.collegeName)}</strong> — {String(l.contactPerson)} ({String(l.email)})
                <div className="text-[#555555]">Stage: <strong>{String(l.stage)}</strong> • Plan: {String(l.expectedPlanCode || 'TBD')}</div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label={`Stage for ${String(l.collegeName)}`}
                  value={String(l.stage)}
                  onChange={async (e) => {
                    await apiFetch(`/platform/sales/leads/${String(l.id)}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ stage: e.target.value }),
                    });
                    setMsg(`Updated ${String(l.collegeName)} stage to ${e.target.value}.`);
                    await refresh();
                  }}
                  className="rounded-[8px] border px-2.5 py-1.5"
                >
                  {[
                    'WEBSITE_ENQUIRY',
                    'QUALIFIED',
                    'DEMO_SCHEDULED',
                    'DEMO_COMPLETED',
                    'REQUIREMENTS_GATHERED',
                    'QUOTATION_SENT',
                    'NEGOTIATION',
                    'AGREEMENT_SIGNED',
                    'PAYMENT_RECEIVED',
                    'COLLEGE_ONBOARDING',
                    'SUBSCRIPTION_ACTIVE',
                  ].map((st) => (
                    <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                  ))}
                </select>
                <Link href="/platform/colleges/new" className="rounded-[10px] border border-[#981A1E] px-3 py-1.5 font-semibold text-[#981A1E]">
                  Onboard College
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Beta Feedback Dashboard */}
      {section === 'feedback' && (
        <div className="space-y-4 rounded-[10px] border bg-white p-5 text-xs">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Beta Testing &amp; Product Feedback ({feedbackData?.total ?? 0})
            </h2>
            <span className="rounded-[10px] bg-slate-100 px-3 py-1 font-semibold">
              Avg Rating: {feedbackData?.avgRating ?? 0} / 5
            </span>
          </div>
          {(feedbackData?.items || []).length === 0 ? (
            <p className="text-[#555555]">No beta feedback submitted yet.</p>
          ) : (
            <div className="space-y-2">
              {(feedbackData?.items || []).map((f) => (
                <div key={String(f.id)} className="rounded-[10px] border border-slate-200 bg-[#F8FAFC] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong>{String(f.surface)} · {String(f.category)} · ★ {String(f.rating)}/5</strong>
                    <span className="text-[#555555]">{String(f.institutionCode || 'CORPORATE')} · {String(f.routePath)}</span>
                  </div>
                  <p className="mt-1 text-[#0F172A]">{String(f.comment)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Support Tickets */}
      {section === 'support' && (
        <div className="rounded-[10px] border bg-white p-5 space-y-3 text-xs">
          <h2 className="text-sm font-bold">College Support &amp; Upgrade Requests ({tickets.length})</h2>
          {tickets.map((t) => (
            <div key={String(t.id)} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2 last:border-0">
              <div>
                <strong>{String(t.subject)}</strong> ({String(t.institution_code || '')}) • {String(t.request_type || '')} • Priority: {String(t.priority)}
                <div className="text-[#555555]">Status: <strong>{String(t.status)}</strong></div>
              </div>
              {t.status !== 'RESOLVED' && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/platform/support/${String(t.institution_id)}/tickets/${String(t.id)}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ status: 'RESOLVED', resolutionNotes: 'Processed by Platform Engineer' }),
                    });
                    setMsg('Ticket marked RESOLVED.');
                    await refresh();
                  }}
                  className="rounded-[10px] bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                >
                  Resolve
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
