'use client';

import React, { useEffect, useState } from 'react';
import { BarChart2, Plus, ShieldCheck, TrendingUp, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatInr } from '../../lib/i18n/en';
import { Button, ChartWithTable, DataTable, StatCard, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

interface CampaignRow extends Record<string, unknown> {
  id: string;
  code: string;
  name: string;
  channel: string;
  sourceTag: string;
  intakeYear: string;
  budgetPaise: number;
  status: string;
  totalSpendPaise: number;
  attributedLeads: number;
  admittedCount: number;
  conversionRatePct: number | null;
}

interface FunnelReport {
  generatedAt: string;
  cohort: string;
  attributionModel: string;
  currency: string;
  smallGroupThreshold: number;
  totals: {
    totalCampaigns: number;
    totalSpendPaise: number;
    totalLeads: number;
    totalAdmitted: number;
    overallConversionRate: string;
    costPerLeadPaise: number | null;
    costPerAdmissionPaise: number | null;
  };
  sourceBreakdown: Array<{
    source: string;
    leads: number | null;
    admitted: number | null;
    suppressed: boolean;
    displayLeads: string;
    conversionRate: string;
  }>;
  campaignMetrics: Array<{
    id: string;
    code: string;
    name: string;
    channel: string;
    intakeYear: string;
    spendPaise: number;
    suppressed: boolean;
    leadsCount: number | null;
    admittedCount: number | null;
    conversionRate: string;
    costPerLeadPaise: number | null;
    costPerAdmissionPaise: number | null;
  }>;
}

export function DigitalMarketingPanel({
  initialTab = 'funnel',
  onToast,
}: {
  initialTab?: 'funnel' | 'campaigns' | 'imports';
  onToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'funnel' | 'campaigns' | 'imports'>(initialTab);
  const [campaigns, setCampaigns] = useState<CampaignRow[]>([]);
  const [funnel, setFunnel] = useState<FunnelReport | null>(null);
  const [integrations, setIntegrations] = useState<Array<{ channel: string; label: string; status: string; note: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [campForm, setCampForm] = useState({
    code: '',
    name: '',
    channel: 'Search & Portal',
    sourceTag: 'PEC Website',
    budgetInr: '50000',
  });
  const [spendForm, setSpendForm] = useState({ campaignId: '', spendDate: '', amountInr: '', notes: '' });
  const [csvText, setCsvText] = useState('PEC-TNEA-SCH-26,District School Outreach 2026,School Outreach,School Outreach,40000,12000');
  const [preview, setPreview] = useState<{ totalRows: number; validCount: number; errorCount: number; errors: Array<{ row: number; code: string; reason: string }> } | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  async function load() {
    setLoading(true);
    try {
      const [c, f, integ] = await Promise.all([
        apiFetch<CampaignRow[]>('/marketing/campaigns'),
        apiFetch<FunnelReport>('/marketing/reports/funnel'),
        apiFetch<Array<{ channel: string; label: string; status: string; note: string }>>('/marketing/integrations').catch(() => []),
      ]);
      setCampaigns(c);
      setFunnel(f);
      setIntegrations(integ);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load Digital Marketing workspace');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function parseCsvRows() {
    return csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((line) => {
        const [code, name, channel, sourceTag, budgetInr, spendInr] = line.split(',').map((s) => s.trim());
        return {
          code: code || '',
          name: name || '',
          channel: channel || 'Digital',
          sourceTag: sourceTag || '',
          budgetInr: Number(budgetInr) || 0,
          spendInr: Number(spendInr) || 0,
        };
      });
  }

  if (loading || !funnel) {
    return <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">Loading marketing campaigns &amp; aggregate funnel...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-primary">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            Applicant details are private
          </div>
          <p className="mt-0.5 text-xs text-muted">
            Model: {funnel.attributionModel}. Groups under {funnel.smallGroupThreshold} leads are hidden.
          </p>
        </div>
        <StatusBadge label={`Cohort: ${funnel.cohort}`} tone="neutral" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Campaigns" value={funnel.totals.totalCampaigns} hint="Active institutional campaigns" />
        <StatCard label="Total Spend" value={formatInr(Math.round(funnel.totals.totalSpendPaise / 100))} hint="Operational only (off student ledger)" />
        <StatCard label="Overall Conversion" value={funnel.totals.overallConversionRate} hint={`${funnel.totals.totalAdmitted} admitted / ${funnel.totals.totalLeads} leads`} />
        <StatCard
          label="Cost Per Lead (CPL)"
          value={funnel.totals.costPerLeadPaise !== null ? formatInr(Math.round(funnel.totals.costPerLeadPaise / 100)) : 'UNAVAILABLE'}
          hint={funnel.totals.costPerAdmissionPaise !== null ? `CPA: ${formatInr(Math.round(funnel.totals.costPerAdmissionPaise / 100))}` : 'CPA: UNAVAILABLE'}
        />
      </div>

      <Tabs
        tabs={[
          { id: 'funnel', label: 'Funnel & Source Reports' },
          { id: 'campaigns', label: 'Campaigns & INR Spend' },
          { id: 'imports', label: 'Local CSV Imports' },
        ]}
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
      />

      {tab === 'funnel' && (
        <div className="space-y-5">
          <ChartWithTable
            title="Source Attribution (Suppressed Groups Marked)"
            series={funnel.sourceBreakdown.map((s) => ({
              label: s.source,
              value: s.leads ?? 0,
            }))}
          />
          <DataTable
            rows={funnel.campaignMetrics.map((c) => ({
              id: c.id,
              code: c.code,
              name: c.name,
              channel: c.channel,
              spend: formatInr(Math.round(c.spendPaise / 100)),
              leads: c.suppressed ? `< ${funnel.smallGroupThreshold} (suppressed)` : String(c.leadsCount ?? 0),
              conversion: c.conversionRate,
              cpl: c.costPerLeadPaise !== null ? formatInr(Math.round(c.costPerLeadPaise / 100)) : 'UNAVAILABLE',
            }))}
            exportFile="marketing_aggregate_funnel.csv"
            columns={[
              { key: 'code', label: 'Code' },
              { key: 'name', label: 'Campaign' },
              { key: 'channel', label: 'Channel' },
              { key: 'spend', label: 'Spend (INR)' },
              { key: 'leads', label: 'Attributed Leads' },
              { key: 'conversion', label: 'Conversion %' },
              { key: 'cpl', label: 'CPL' },
            ]}
          />
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            className="rounded-xl border border-border bg-surface p-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/marketing/campaigns', {
                  method: 'POST',
                  body: JSON.stringify({
                    code: campForm.code,
                    name: campForm.name,
                    channel: campForm.channel,
                    sourceTag: campForm.sourceTag,
                    budgetPaise: Math.round((Number(campForm.budgetInr) || 0) * 100),
                  }),
                });
                onToast('Campaign created');
                setCampForm({ code: '', name: '', channel: 'Search & Portal', sourceTag: 'PEC Website', budgetInr: '50000' });
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to create campaign');
              }
            }}
          >
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <Plus className="h-4 w-4 text-primary" aria-hidden="true" /> Create Campaign
            </h3>
            <TextInput id="mc-code" label="Campaign Code" required placeholder="PEC-EXPO-2026" value={campForm.code} onChange={(e) => setCampForm({ ...campForm, code: e.target.value })} />
            <TextInput id="mc-name" label="Campaign Name" required placeholder="Career Fair Chennai" value={campForm.name} onChange={(e) => setCampForm({ ...campForm, name: e.target.value })} />
            <TextInput id="mc-src" label="Source Tag (matches Enquiry Source)" required value={campForm.sourceTag} onChange={(e) => setCampForm({ ...campForm, sourceTag: e.target.value })} />
            <TextInput id="mc-bud" label="Budget (INR)" type="number" value={campForm.budgetInr} onChange={(e) => setCampForm({ ...campForm, budgetInr: e.target.value })} />
            <Button type="submit">Create Campaign</Button>
          </form>

          <form
            className="rounded-xl border border-border bg-surface p-5 space-y-3"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/marketing/spend', {
                  method: 'POST',
                  body: JSON.stringify({
                    campaignId: spendForm.campaignId,
                    spendDate: spendForm.spendDate,
                    amountInr: Number(spendForm.amountInr) || 0,
                    notes: spendForm.notes,
                  }),
                });
                onToast('Operational marketing spend logged (separate from Finance ledger)');
                setSpendForm({ campaignId: '', spendDate: '', amountInr: '', notes: '' });
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Failed to log spend');
              }
            }}
          >
            <h3 className="flex items-center gap-2 text-sm font-bold text-text">
              <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" /> Record Campaign Spend (INR)
            </h3>
            <div className="flex flex-col gap-1">
              <label htmlFor="ms-camp" className="text-xs font-medium text-muted">Campaign</label>
              <select
                id="ms-camp"
                required
                value={spendForm.campaignId}
                onChange={(e) => setSpendForm({ ...spendForm, campaignId: e.target.value })}
                className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
              >
                <option value="">Choose a campaign</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>{c.code} — {c.name}</option>
                ))}
              </select>
            </div>
            <TextInput id="ms-dt" required label="Spend Date" type="date" value={spendForm.spendDate} onChange={(e) => setSpendForm({ ...spendForm, spendDate: e.target.value })} />
            <TextInput id="ms-amt" min="0.01" step="0.01" label="Amount (INR)" type="number" required value={spendForm.amountInr} onChange={(e) => setSpendForm({ ...spendForm, amountInr: e.target.value })} />
            <TextInput id="ms-note" label="Notes" placeholder="Print banners & counselling booth" value={spendForm.notes} onChange={(e) => setSpendForm({ ...spendForm, notes: e.target.value })} />
            <Button type="submit"><BarChart2 className="h-4 w-4" aria-hidden="true" /> Save Spend Entry</Button>
          </form>
        </div>
      )}

      {tab === 'imports' && (
        <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-text">Upload campaigns and spend (CSV)</h3>
            <p className="text-xs text-muted">Columns: code, name, channel, sourceTag, budgetInr, spendInr</p>
          </div>
          <textarea
            aria-label="Campaign CSV lines"
            rows={4}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-border bg-bg p-3 font-mono text-xs text-text"
          />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={async () => {
                const res = await apiFetch<NonNullable<typeof preview>>('/marketing/import/preview', {
                  method: 'POST',
                  body: JSON.stringify({ rows: parseCsvRows() }),
                });
                setPreview(res);
                onToast(`Previewed ${res.validCount} valid, ${res.errorCount} invalid rows`);
              }}
            >
              Preview Rows
            </Button>
            <Button
              onClick={async () => {
                const res = await apiFetch<{ batch: { importedRows: number; skippedRows: number } }>('/marketing/import/commit', {
                  method: 'POST',
                  body: JSON.stringify({ fileName: 'manual-batch.csv', rows: parseCsvRows() }),
                });
                onToast(`Committed ${res.batch.importedRows} campaigns (${res.batch.skippedRows} skipped)`);
                setPreview(null);
                await load();
              }}
            >
              <Upload className="h-4 w-4" aria-hidden="true" /> Commit Import Batch
            </Button>
          </div>
          {preview && (
            <div className="rounded-lg border border-border bg-bg p-3 text-xs">
              <div>Valid rows: <strong>{preview.validCount}</strong> • Errors: <strong>{preview.errorCount}</strong></div>
              {preview.errors.map((err, i) => (
                <div key={i} className="mt-1 text-danger">Row {err.row} ({err.code}): {err.reason}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {integrations.length > 0 && (
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <h3 className="text-sm font-bold text-text">Configured Marketing Channels</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {integrations.map((ch) => (
              <div key={ch.channel} className="rounded-lg border border-border bg-bg p-3 text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text">{ch.label}</span>
                  <StatusBadge label={ch.status} tone={ch.status === 'CONNECTED' ? 'success' : 'warning'} />
                </div>
                <p className="text-muted">{ch.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
