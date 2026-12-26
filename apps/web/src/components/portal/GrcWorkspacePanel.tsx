'use client';

import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Button, DataTable, StatCard, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

interface GrcDashboardPayload {
  summary: {
    controlsTotal: number;
    openRisks: number;
    unassessedRisks: number;
    openFindings: number;
    activeExceptions: number;
    expiredExceptions: number;
    pendingReviewItems: number;
    activeIncidents: number;
    pendingPatches: number;
  };
  operatingCalendar: Array<{ cadence: string; focus: string; status: string }>;
  controls: Array<Record<string, unknown>>;
  risks: Array<Record<string, unknown>>;
  obligations: Array<Record<string, unknown>>;
  findings: Array<Record<string, unknown>>;
  exceptions: Array<Record<string, unknown>>;
  accessReviews: Array<{
    id: string;
    title: string;
    status: string;
    items: Array<{ id: string; roleCode: string; decision: string; rationale?: string }>;
  }>;
  incidents: Array<Record<string, unknown>>;
  patches: Array<Record<string, unknown>>;
}

interface OutboxStatusPayload {
  counts: { pending: number; delivered: number; failed: number };
  recent: Array<Record<string, unknown>>;
}

export function GrcWorkspacePanel({ readOnly = false, onToast }: { readOnly?: boolean; onToast: (msg: string) => void }) {
  const [grc, setGrc] = useState<GrcDashboardPayload | null>(null);
  const [outbox, setOutbox] = useState<OutboxStatusPayload | null>(null);
  const [recovery, setRecovery] = useState<Array<Record<string, unknown>>>([]);
  const [tab, setTab] = useState<'controls' | 'risks' | 'reviews' | 'incidents' | 'outbox'>('controls');
  const [incCode, setIncCode] = useState('INC-2026-DRILL-02');
  const [incTitle, setIncTitle] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const [g, ob, rec] = await Promise.all([
        apiFetch<GrcDashboardPayload>('/grc/dashboard'),
        apiFetch<OutboxStatusPayload>('/rbac/audit/outbox').catch(() => null),
        apiFetch<Array<Record<string, unknown>>>('/grc/recovery-evidence').catch(() => []),
      ]);
      setGrc(g);
      setOutbox(ob);
      setRecovery(rec);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load GRC workspace');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading || !grc) {
    return <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">Loading Governance, Risk &amp; Compliance registers...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Controls" value={grc.summary.controlsTotal} hint="NIST CSF mapped controls" />
        <StatCard label="Open / Unassessed Risks" value={grc.summary.openRisks} hint={`${grc.summary.unassessedRisks} awaiting rating`} />
        <StatCard label="Pending Access Reviews" value={grc.summary.pendingReviewItems} hint={`${grc.summary.openFindings} open findings`} />
        <StatCard label="Incidents & Exceptions" value={`${grc.summary.activeIncidents} / ${grc.summary.activeExceptions}`} hint={`${grc.summary.expiredExceptions} expired exceptions`} />
      </div>

      <Tabs
        tabs={[
          { id: 'controls', label: `Controls & Obligations (${grc.controls.length})` },
          { id: 'risks', label: `Risks & Findings (${grc.risks.length})` },
          { id: 'reviews', label: `Access Reviews & Exceptions` },
          { id: 'incidents', label: `Incidents & Patches (${grc.incidents.length})` },
          { id: 'outbox', label: `Audit Outbox & Calendar` },
        ]}
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
      />

      {tab === 'controls' && (
        <div className="space-y-4">
          <DataTable
            rows={grc.controls}
            columns={[
              { key: 'code', label: 'Control ID' },
              { key: 'csfFunction', label: 'CSF' },
              { key: 'objective', label: 'Objective' },
              { key: 'ownerRole', label: 'Owner' },
              { key: 'reviewerRole', label: 'Independent Reviewer' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone="success" /> },
            ]}
          />
          <DataTable
            rows={grc.obligations}
            columns={[
              { key: 'code', label: 'Obligation ID' },
              { key: 'title', label: 'Obligation' },
              { key: 'source', label: 'Authoritative Source' },
              { key: 'applicability', label: 'Decision', render: (r) => <StatusBadge label={String(r.applicability)} tone={r.applicability === 'APPLICABLE' ? 'success' : 'warning'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'risks' && (
        <div className="space-y-4">
          <DataTable
            rows={grc.risks}
            columns={[
              { key: 'code', label: 'Risk ID' },
              { key: 'asset', label: 'Asset' },
              { key: 'scenario', label: 'Scenario' },
              { key: 'inherentScore', label: 'Inherent (1-25)', numeric: true },
              { key: 'residualScore', label: 'Residual', numeric: true },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'MITIGATED' ? 'success' : 'warning'} /> },
            ]}
          />
          <DataTable
            rows={grc.findings}
            columns={[
              { key: 'code', label: 'Finding ID' },
              { key: 'title', label: 'Finding' },
              { key: 'remediationPlan', label: 'Remediation Plan' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'CLOSED' ? 'success' : 'warning'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'reviews' && (
        <div className="space-y-4">
          {grc.accessReviews.map((camp) => (
            <div key={camp.id} className="rounded-xl border border-border bg-surface p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-text">{camp.title}</div>
                <StatusBadge label={camp.status} tone="primary" />
              </div>
              {camp.items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg p-3 text-xs">
                  <div>
                    <span className="font-semibold">{item.roleCode}</span>
                    {item.rationale ? ` • ${item.rationale}` : ''}
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={item.decision} tone={item.decision === 'RETAIN' ? 'success' : item.decision === 'REVOKE' ? 'danger' : 'warning'} />
                    {!readOnly && item.decision === 'PENDING' && (
                      <>
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            try {
                              await apiFetch(`/grc/access-reviews/items/${item.id}/decide`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'RETAIN', rationale: 'Verified continuing academic responsibility' }),
                              });
                              onToast('Access retained with rationale');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Decision failed');
                            }
                          }}
                        >
                          Retain
                        </Button>
                        <Button
                          onClick={async () => {
                            try {
                              await apiFetch(`/grc/access-reviews/items/${item.id}/decide`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'REVOKE', rationale: 'Revoked during quarterly recertification' }),
                              });
                              onToast('Access revoked & policyRevision incremented');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Revocation failed');
                            }
                          }}
                        >
                          Revoke
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ))}

          <DataTable
            rows={grc.exceptions}
            columns={[
              { key: 'code', label: 'Exception ID' },
              { key: 'controlCode', label: 'Control' },
              { key: 'compensatingControl', label: 'Compensating Control' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'EXPIRED' ? 'danger' : 'warning'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'incidents' && (
        <div className="space-y-4">
          {!readOnly && (
            <form
              className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-4"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/grc/incidents', {
                    method: 'POST',
                    body: JSON.stringify({ code: incCode, title: incTitle, severity: 'MEDIUM', category: 'SECURITY_EVENT' }),
                  });
                  onToast('Security incident recorded');
                  setIncTitle('');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Failed to log incident');
                }
              }}
            >
              <TextInput id="grc-inc-c" label="Incident Code" required value={incCode} onChange={(e) => setIncCode(e.target.value)} />
              <TextInput id="grc-inc-t" label="Summary" required placeholder="Suspicious bulk export attempt triaged" value={incTitle} onChange={(e) => setIncTitle(e.target.value)} />
              <Button type="submit"><AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Log / Update Incident</Button>
            </form>
          )}
          <DataTable
            rows={grc.incidents}
            columns={[
              { key: 'code', label: 'Incident ID' },
              { key: 'title', label: 'Title' },
              { key: 'severity', label: 'Severity' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'RESOLVED' || r.status === 'CLOSED' ? 'success' : 'warning'} /> },
            ]}
          />
          <DataTable
            rows={grc.patches}
            columns={[
              { key: 'packageName', label: 'Component' },
              { key: 'currentVersion', label: 'Current Version' },
              { key: 'targetVersion', label: 'Target' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'APPLIED' ? 'success' : 'warning'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'outbox' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-bold text-text">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /> Proposed Operating Calendar (Requires Institutional Sign-Off)
                </h3>
                <p className="text-xs text-muted">These reminders start only when your college sets a schedule.</p>
              </div>
              {readOnly && <StatusBadge label="Read-Only Auditor" tone="neutral" />}
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {grc.operatingCalendar.map((c) => (
                <div key={c.cadence} className="rounded-lg border border-border bg-bg p-3 text-xs">
                  <div className="font-bold text-primary">{c.cadence}</div>
                  <div className="mt-1 text-text">{c.focus}</div>
                </div>
              ))}
            </div>
          </div>

          {outbox && (
            <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-text">
                  Durable Audit Outbox: {outbox.counts.pending} Pending • {outbox.counts.delivered} Delivered • {outbox.counts.failed} Failed
                </div>
                {!readOnly && (
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      const res = await apiFetch<{ delivered: number }>('/rbac/audit/outbox/deliver', {
                        method: 'POST',
                        body: JSON.stringify({ simulateFailure: false }),
                      });
                      onToast(`Delivered ${res.delivered} outbox audit events`);
                      await load();
                    }}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Flush Pending Outbox
                  </Button>
                )}
              </div>
              <DataTable
                rows={outbox.recent}
                columns={[
                  { key: 'action', label: 'Event Action' },
                  { key: 'entity', label: 'Entity' },
                  { key: 'outcome', label: 'Outcome' },
                  { key: 'policyRevision', label: 'Policy Rev', numeric: true },
                  { key: 'status', label: 'Outbox State', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'DELIVERED' ? 'success' : r.status === 'FAILED' ? 'danger' : 'warning'} /> },
                ]}
              />
            </div>
          )}

          <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-text">Backup &amp; Restore Evidence (G10): {recovery.length} records</div>
              {!readOnly && (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    await apiFetch('/grc/recovery-evidence', {
                      method: 'POST',
                      body: JSON.stringify({ kind: 'RESTORE_DRILL', status: 'VERIFIED' }),
                    });
                    onToast('Verified restore drill evidence logged (G10)');
                    await load();
                  }}
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Record Verified Restore Drill
                </Button>
              )}
            </div>
            <DataTable
              rows={recovery}
              columns={[
                { key: 'sourceKey', label: 'Evidence Key' },
                { key: 'kind', label: 'Type' },
                { key: 'performedAt', label: 'Performed At' },
                { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'VERIFIED' ? 'success' : 'danger'} /> },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
