'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, Award, Upload, RefreshCw, Search, Eye, Pencil, Ban, CheckCircle2, Ticket } from 'lucide-react';
import { Role, ROLE_PROFILES, ALL_SCOPES } from '@campusone/shared-types';
import { apiFetch, exportToCsv } from '../../lib/api';
import { Button, ChartWithTable, DataTable, StatCard, StatusBadge, TextInput } from '../DesignSystemComponents';

export function RbacMatrixPanel({ onToast }: { onToast: (m: string) => void }) {
  const [data, setData] = useState<{
    roles: Array<{ id: string; code: string; name: string; isPrivileged: boolean }>;
    permissions?: Array<{ id: string; moduleKey: string; action: string }>;
    rolePermissions: Array<{ id: string; scope: string; role: { code: string }; permission: { moduleKey: string; action: string } }>;
    userRoles: Array<{ id: string; isDelegated: boolean; expiresAt: string | null; revokedAt: string | null; user: { fullName: string; email: string }; role: { code: string } }>;
    scopeAssignments?: Array<{ id: string; userId: string; roleCode: string; scope: string; targetId: string; label?: string | null }>;
    history: Array<{ id: string; roleCode: string; event: string; reason: string; createdAt: string }>;
  } | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; fullName: string; email: string }>>([]);
  const [inspectRole, setInspectRole] = useState<Role>(Role.FACULTY);
  const [bucketFilter, setBucketFilter] = useState<'ALL' | 'VIEW' | 'EDIT' | 'APPROVE'>('ALL');
  const [delegateUserId, setDelegateUserId] = useState('');
  const [delegateRole, setDelegateRole] = useState<string>(Role.HOD);
  const [delegateReason, setDelegateReason] = useState('Acting HOD sabbatical cover');
  const [scopeUserId, setScopeUserId] = useState('');
  const [scopeRole, setScopeRole] = useState<string>(Role.HOD);
  const [scopeKind, setScopeKind] = useState<string>('DEPARTMENT');
  const [scopeTargetId, setScopeTargetId] = useState('d-cse');
  const [permId, setPermId] = useState('');
  const [permScope, setPermScope] = useState<string>('DEPARTMENT');

  async function load() {
    const [m, u] = await Promise.all([
      apiFetch<NonNullable<typeof data>>('/rbac/matrix'),
      apiFetch<Array<{ id: string; fullName: string; email: string }>>('/auth/users').catch(() => []),
    ]);
    setData(m);
    setUsers(u);
    if (u[0]) {
      if (!delegateUserId) setDelegateUserId(u[0].id);
      if (!scopeUserId) setScopeUserId(u[0].id);
    }
    if (m.permissions?.[0] && !permId) setPermId(m.permissions[0].id);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  if (!data) return <div className="text-sm text-muted">Loading 28-role permission matrix...</div>;

  const inspectProfile = ROLE_PROFILES[inspectRole];
  const inspectBindings = data.rolePermissions.filter((rp) => rp.role.code === inspectRole);
  const filteredBindings = data.rolePermissions.filter((rp) => {
    if (rp.role.code !== inspectRole) return false;
    if (bucketFilter === 'VIEW') return ['VIEW', 'EXPORT', 'AUDIT'].includes(rp.permission.action);
    if (bucketFilter === 'EDIT') return ['CREATE', 'EDIT', 'EDIT_DRAFT', 'SUBMIT'].includes(rp.permission.action);
    if (bucketFilter === 'APPROVE') return ['APPROVE', 'REJECT', 'PUBLISH', 'ASSIGN', 'CONFIGURE', 'REOPEN_APPROVED'].includes(rp.permission.action);
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Campus Roles" value={data.roles.length} hint="Active roles" />
        <StatCard label="Permission Rules" value={data.rolePermissions.length} hint="Module access" />
        <StatCard label="Delegations" value={data.userRoles.filter((u) => u.isDelegated && !u.revokedAt).length} hint="Temporary access" />
        <StatCard label="Audit Log" value={data.history.length} hint="Recorded changes" />
      </div>

      {/* Role-Specific View / Edit / Approve / Restrict Split Inspector */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-primary">Inspect Any Role Split</div>
            <h2 className="text-base font-bold text-text">{inspectProfile.label} — View / Edit / Approve / Blocked</h2>
          </div>
          <select
            aria-label="Inspect RBAC role"
            value={inspectRole}
            onChange={(e) => setInspectRole(e.target.value as Role)}
            className="rounded-lg border border-border bg-bg px-3 py-2 text-sm font-semibold text-text"
          >
            {(Object.values(Role) as Role[]).map((r) => (
              <option key={r} value={r}>{ROLE_PROFILES[r].label} ({r})</option>
            ))}
          </select>
        </div>

        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-success">
              <Eye className="h-3.5 w-3.5" /> Can View ({inspectBindings.filter((b) => ['VIEW', 'EXPORT', 'AUDIT'].includes(b.permission.action)).length} DB grants)
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {inspectProfile.canView.map((x) => (
                <li key={x}>• {x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-primary">
              <Pencil className="h-3.5 w-3.5" /> Can Create &amp; Edit ({inspectBindings.filter((b) => ['CREATE', 'EDIT', 'EDIT_DRAFT', 'SUBMIT'].includes(b.permission.action)).length} DB grants)
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {inspectProfile.canEdit.map((x) => (
                <li key={x}>• {x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-warning">
              <ShieldCheck className="h-3.5 w-3.5" /> Approve / Config ({inspectBindings.filter((b) => ['APPROVE', 'PUBLISH', 'CONFIGURE', 'ASSIGN'].includes(b.permission.action)).length} DB grants)
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {inspectProfile.canApprovePublish.map((x) => (
                <li key={x}>• {x}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-danger/30 bg-danger/5 p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-danger">
              <Ban className="h-3.5 w-3.5" /> Blocked Scope
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {inspectProfile.cannotAccess.map((x) => (
                <li key={x}>• {x}</li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-muted">Filter live PostgreSQL rules for {inspectProfile.label}:</span>
          {(['ALL', 'VIEW', 'EDIT', 'APPROVE'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setBucketFilter(b)}
              className={`rounded-md border px-2.5 py-1 text-xs font-semibold ${bucketFilter === b ? 'border-primary bg-primary text-white' : 'border-border bg-bg text-text'}`}
            >
              {b === 'ALL' ? 'All Grants' : b === 'VIEW' ? 'View Only' : b === 'EDIT' ? 'Create & Edit' : 'Approve & Config'}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <h2 className="text-base font-semibold">Temporary Role Delegation (Expiring Authority)</h2>
        <div className="grid gap-3 md:grid-cols-4">
          <select
            aria-label="User"
            value={delegateUserId}
            onChange={(e) => setDelegateUserId(e.target.value)}
            className="rounded-lg border border-border bg-bg px-3 py-2 text-sm"
          >
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName} ({u.email})</option>
            ))}
          </select>
          <select
            aria-label="Role to delegate"
            value={delegateRole}
            onChange={(e) => setDelegateRole(e.target.value)}
            className="rounded-lg border border-border bg-bg px-3 py-2 text-sm"
          >
            {data.roles.map((r) => (
              <option key={r.id} value={r.code}>{r.name}</option>
            ))}
          </select>
          <TextInput id="del-reason" label="Justification" value={delegateReason} onChange={(e) => setDelegateReason(e.target.value)} />
          <div className="flex items-end">
            <Button
              onClick={async () => {
                const exp = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
                await apiFetch('/rbac/delegate', {
                  method: 'POST',
                  body: JSON.stringify({ userId: delegateUserId, roleCode: delegateRole, expiresAt: exp, reason: delegateReason }),
                });
                onToast('Temporary role delegated for 7 days');
                await load();
              }}
            >
              <Lock className="h-4 w-4" /> Delegate Role (7d)
            </Button>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <h3 className="text-base font-semibold">Assign Permission Rule or Data Scope Assignment</h3>
        <div className="grid gap-3 md:grid-cols-4">
          {data.permissions && data.permissions.length > 0 && (
            <>
              <select aria-label="Permission" value={permId} onChange={(e) => setPermId(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                {data.permissions.map((p) => (
                  <option key={p.id} value={p.id}>{p.moduleKey}: {p.action}</option>
                ))}
              </select>
              <select aria-label="Permission Scope" value={permScope} onChange={(e) => setPermScope(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                {ALL_SCOPES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <Button
                onClick={async () => {
                  const roleObj = data.roles.find((r) => r.code === inspectRole);
                  if (!roleObj || !permId) return;
                  try {
                    await apiFetch('/rbac/role-permission', {
                      method: 'POST',
                      body: JSON.stringify({ roleId: roleObj.id, permissionId: permId, scope: permScope }),
                    });
                    onToast(`Assigned permission rule (${permScope}) to ${inspectRole}`);
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Failed to assign rule');
                  }
                }}
              >
                Grant Permission Rule
              </Button>
            </>
          )}
        </div>

        <div className="grid gap-3 border-t border-border pt-3 md:grid-cols-5">
          <select aria-label="Scope User" value={scopeUserId} onChange={(e) => setScopeUserId(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.fullName}</option>
            ))}
          </select>
          <select aria-label="Scope Role" value={scopeRole} onChange={(e) => setScopeRole(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
            {data.roles.map((r) => (
              <option key={r.id} value={r.code}>{r.name}</option>
            ))}
          </select>
          <select aria-label="Data Scope Level" value={scopeKind} onChange={(e) => setScopeKind(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
            {ALL_SCOPES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <TextInput id="sc-target" label="Target ID (Dept / Section / Subject)" value={scopeTargetId} onChange={(e) => setScopeTargetId(e.target.value)} />
          <div className="flex items-end">
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await apiFetch('/rbac/scopes', {
                    method: 'POST',
                    body: JSON.stringify({ userId: scopeUserId, roleCode: scopeRole, scope: scopeKind, targetId: scopeTargetId.trim(), label: scopeTargetId.trim() }),
                  });
                  onToast('User scope assignment saved');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Scope save failed');
                }
              }}
            >
              Assign Data Scope
            </Button>
          </div>
        </div>
      </div>

      <DataTable
        rows={filteredBindings.map((rp) => ({
          id: rp.id,
          role: rp.role.code,
          module: rp.permission.moduleKey,
          action: rp.permission.action,
          scope: rp.scope,
        }))}
        exportFile={`rbac_${inspectRole.toLowerCase()}.csv`}
        columns={[
          { key: 'role', label: 'Role' },
          { key: 'module', label: 'Module' },
          { key: 'action', label: 'Allowed Action' },
          { key: 'scope', label: 'Access Scope', render: (r) => <StatusBadge label={String(r.scope)} tone="primary" /> },
        ]}
      />
    </div>
  );
}

export function PolicyCompliancePanel({ onToast, canApprove }: { onToast: (m: string) => void; canApprove: boolean }) {
  const [comp, setComp] = useState<{
    summary: { activePolicies: number; awaitingConfirmation: number; expiredPolicies: number; studentsMonitored: number; attendanceShortageFlags: number };
    policies: Array<{
      id: string;
      policyCode: string;
      category: string;
      title: string;
      officialSource: string;
      status: string;
      versions: Array<{ id: string; versionNumber: number; rulesJson: Record<string, unknown>; status: string }>;
    }>;
  } | null>(null);
  const [draftForm, setDraftForm] = useState({
    policyCode: '',
    category: 'ATTENDANCE',
    title: '',
    officialSource: 'PEC Academic Council 2026',
    sourceVersion: 'V2.1',
    academicYear: '2026-27',
    threshold: '75',
  });

  async function load() {
    const res = await apiFetch<NonNullable<typeof comp>>('/policies/compliance');
    setComp(res);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  if (!comp) return <div className="text-sm text-muted">Loading Prathyusha Policy Compliance Engine...</div>;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <StatCard label="Verified Active Rules" value={comp.summary.activePolicies} hint="R2024 V2.0 Official" />
        <StatCard label="Awaiting Confirmation" value={comp.summary.awaitingConfirmation} hint="Drafts never auto-activated" />
        <StatCard label="Students Monitored" value={comp.summary.studentsMonitored} hint="Attendance + Marks eligibility" />
        <StatCard label="SA Shortage Flags" value={comp.summary.attendanceShortageFlags} hint="Below 75% without exemption" />
      </div>

      {canApprove && (
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <div className="text-sm font-semibold text-text">Draft New Policy Version (Never Auto-Activated)</div>
          <div className="grid gap-3 md:grid-cols-3">
            <TextInput id="pol-code" label="Policy Code" placeholder="POL-ATT-2026" value={draftForm.policyCode} onChange={(e) => setDraftForm({ ...draftForm, policyCode: e.target.value })} />
            <div className="flex flex-col gap-1">
              <label htmlFor="pol-cat" className="text-xs font-medium text-muted">Category</label>
              <select id="pol-cat" value={draftForm.category} onChange={(e) => setDraftForm({ ...draftForm, category: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text">
                <option value="ATTENDANCE">ATTENDANCE</option>
                <option value="ASSESSMENT">ASSESSMENT</option>
                <option value="EXAMINATION">EXAMINATION</option>
                <option value="ADMISSIONS">ADMISSIONS</option>
                <option value="FEES">FEES</option>
              </select>
            </div>
            <TextInput id="pol-title" label="Policy Title" placeholder="Revised Attendance Condonation Rule" value={draftForm.title} onChange={(e) => setDraftForm({ ...draftForm, title: e.target.value })} />
            <TextInput id="pol-src" label="Official Source" value={draftForm.officialSource} onChange={(e) => setDraftForm({ ...draftForm, officialSource: e.target.value })} />
            <TextInput id="pol-ver" label="Source Version" value={draftForm.sourceVersion} onChange={(e) => setDraftForm({ ...draftForm, sourceVersion: e.target.value })} />
            <TextInput id="pol-thr" label="Verified Rule Parameter Value" value={draftForm.threshold} onChange={(e) => setDraftForm({ ...draftForm, threshold: e.target.value })} />
          </div>
          <Button
            onClick={async () => {
              if (!draftForm.policyCode.trim() || !draftForm.title.trim()) {
                return onToast('Policy code and title are required');
              }
              try {
                await apiFetch('/policies', {
                  method: 'POST',
                  body: JSON.stringify({
                    policyCode: draftForm.policyCode.trim().toUpperCase(),
                    category: draftForm.category,
                    title: draftForm.title.trim(),
                    officialSource: draftForm.officialSource.trim(),
                    sourceVersion: draftForm.sourceVersion.trim(),
                    academicYear: draftForm.academicYear,
                    rulesJson: { threshold: Number(draftForm.threshold) || 75, pendingConfirmation: false },
                  }),
                });
                onToast(`Created awaiting-confirmation draft ${draftForm.policyCode.trim().toUpperCase()}`);
                setDraftForm({ ...draftForm, policyCode: '', title: '' });
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Policy draft failed');
              }
            }}
          >
            Create Policy Draft
          </Button>
        </div>
      )}

      <div className="space-y-3">
        {comp.policies.map((p) => {
          const ver = p.versions[0];
          return (
            <div key={p.id} className="rounded-xl border border-border bg-surface p-5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-semibold text-primary">{p.policyCode} • {p.category}</span>
                  <h3 className="text-base font-semibold text-text">{p.title}</h3>
                  <p className="text-xs text-muted">Source: {p.officialSource}</p>
                </div>
                <StatusBadge
                  label={p.status}
                  tone={p.status === 'ACTIVE' ? 'success' : p.status === 'AWAITING_CONFIRMATION' ? 'warning' : 'danger'}
                />
              </div>
              <pre className="overflow-x-auto rounded-lg border border-border bg-bg p-3 text-xs text-muted">
                {JSON.stringify(ver?.rulesJson ?? {}, null, 2)}
              </pre>
              {canApprove && ver && p.status !== 'ACTIVE' && (
                <div className="pt-1">
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await apiFetch(`/policies/versions/${ver.id}/decision`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'APPROVED', remarks: 'Confirmed in institutional compliance console' }),
                        });
                        onToast(`Activated ${p.policyCode}`);
                        await load();
                      } catch (e) {
                        onToast(e instanceof Error ? e.message : 'Supply verified rule parameters first');
                      }
                    }}
                  >
                    <ShieldCheck className="h-4 w-4" /> Confirm & Activate Policy
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ApprovalWorkflowsPanel({ onToast }: { onToast: (m: string) => void }) {
  const [workflows, setWorkflows] = useState<Array<{
    id: string;
    entityType: string;
    entityId: string;
    status: string;
    initiatedBy: string;
    createdAt: string;
    steps: Array<{ id: string; stepOrder: number; approverRole: string; decision: string; remarks?: string | null }>;
  }>>([]);
  const [entityType, setEntityType] = useState('INTERNAL_MARKS_PUBLISH');
  const [entityId, setEntityId] = useState('CS3451-SEM4-2026');
  const [chain, setChain] = useState('HOD,EXAM_CONTROLLER,PRINCIPAL');
  const [remarks, setRemarks] = useState('');

  async function load() {
    const rows = await apiFetch<typeof workflows>('/requests/workflows');
    setWorkflows(rows);
  }

  useEffect(() => {
    void load().catch(() => {});
  }, []);

  return (
    <div className="space-y-4 rounded-xl border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-bold text-text">Multi-Stage Approval Workflows</h3>
          <p className="text-xs text-muted">Sequential step enforcement, anti-self-approval, rejection/resubmit, and Principal escalation.</p>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-4 items-end">
        <TextInput id="wf-type" label="Entity Type" value={entityType} onChange={(e) => setEntityType(e.target.value)} />
        <TextInput id="wf-id" label="Target Record / Reference" value={entityId} onChange={(e) => setEntityId(e.target.value)} />
        <TextInput id="wf-chain" label="Approval Role Chain (CSV)" value={chain} onChange={(e) => setChain(e.target.value)} />
        <Button
          onClick={async () => {
            const roles = chain.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean);
            try {
              await apiFetch('/requests/workflows', {
                method: 'POST',
                body: JSON.stringify({ entityType, entityId, approverRoles: roles }),
              });
              onToast('Multi-stage approval workflow initiated');
              await load();
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Workflow creation failed');
            }
          }}
        >
          Initiate Workflow
        </Button>
      </div>

      <TextInput id="wf-rem" label="Review Decision Remarks" placeholder="Optional remarks for approval, rejection, or escalation" value={remarks} onChange={(e) => setRemarks(e.target.value)} />

      <div className="space-y-3">
        {workflows.length === 0 ? (
          <div className="rounded border border-border bg-bg p-4 text-xs text-muted">No multi-stage approval workflows created yet.</div>
        ) : workflows.map((wf) => (
          <div key={wf.id} className="rounded-lg border border-border bg-bg p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold text-text">{wf.entityType} • {wf.entityId}</div>
                <div className="text-xs text-muted">ID: {wf.id.slice(0, 8)}</div>
              </div>
              <StatusBadge
                label={wf.status}
                tone={wf.status === 'APPROVED' ? 'success' : wf.status === 'REJECTED' || wf.status === 'ESCALATED' ? 'danger' : 'warning'}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              {wf.steps.map((st) => (
                <div key={st.id} className="rounded border border-border bg-surface px-2.5 py-1 text-xs">
                  <span className="font-semibold">Step {st.stepOrder}:</span> {st.approverRole} —{' '}
                  <span className={st.decision === 'APPROVED' ? 'text-success font-medium' : st.decision === 'REJECTED' ? 'text-danger font-medium' : 'text-warning font-medium'}>
                    {st.decision}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {(wf.status === 'PENDING' || wf.status === 'IN_PROGRESS' || wf.status === 'ESCALATED') && (
                <>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await apiFetch(`/requests/workflows/${wf.id}/advance`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'APPROVED', remarks }),
                        });
                        onToast('Workflow step approved');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Approval blocked');
                      }
                    }}
                  >
                    Approve Current Step
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await apiFetch(`/requests/workflows/${wf.id}/advance`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'REJECTED', remarks }),
                        });
                        onToast('Workflow step rejected');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Rejection blocked');
                      }
                    }}
                  >
                    Reject
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await apiFetch(`/requests/workflows/${wf.id}/advance`, {
                          method: 'POST',
                          body: JSON.stringify({ decision: 'ESCALATED', remarks }),
                        });
                        onToast('Escalated to Principal');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Escalation blocked');
                      }
                    }}
                  >
                    Escalate to Principal
                  </Button>
                </>
              )}
              {wf.status === 'REJECTED' && (
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      await apiFetch(`/requests/workflows/${wf.id}/advance`, {
                        method: 'POST',
                        body: JSON.stringify({ resubmit: true }),
                      });
                      onToast('Rejected workflow resubmitted');
                      await load();
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Resubmit blocked');
                    }
                  }}
                >
                  Resubmit Rejected Workflow
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CoePublishPanel({ onToast, canPublish }: { onToast: (m: string) => void; canPublish: boolean }) {
  const [assessments, setAssessments] = useState<Array<{ id: string; name: string; subjectId: string; courseType: string; marks: Array<{ id: string; studentId: string; score: number; camScore: number; eseScore: number; state: string }> }>>([]);
  const [resultMsg, setResultMsg] = useState('');

  useEffect(() => {
    apiFetch<typeof assessments>('/marks/assessments').then(setAssessments).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Assessments Ready" value={assessments.length} hint="Ready for grading" />
        <StatCard label="Grading Method" value="Box-Cox / Fixed" hint="Cohort > 30 uses Box-Cox" />
        <StatCard label="Pass Rule" value=">=45% ESE & >=50% Total" hint="R2024 passing rule" />
      </div>

      {canPublish && assessments[0] && (
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <h3 className="text-base font-semibold">Publish Semester Result ({assessments[0].name})</h3>
          <p className="text-xs text-muted">Evaluates final grades, creates a new published version, and updates Student &amp; Parent portals.</p>
          <Button
            onClick={async () => {
              const a = assessments[0];
              const cohort = a.marks.map((m) => ({
                studentId: m.studentId,
                camScore: m.camScore || 36,
                eseScore: m.eseScore || m.score,
                total: m.score,
              }));
              const res = await apiFetch<{ gradingMode: string; publishedCount: number }>('/ops/results/publish', {
                method: 'POST',
                body: JSON.stringify({ semesterNo: 4, subjectId: a.subjectId, cohortScores: cohort }),
              });
              setResultMsg(`Published ${res.publishedCount} official records using ${res.gradingMode} grading`);
              onToast(`Results published (${res.gradingMode})`);
            }}
          >
            <Award className="h-4 w-4" /> Compute & Publish Results
          </Button>
          {resultMsg && <p className="text-xs font-semibold text-success">{resultMsg}</p>}
        </div>
      )}

      <DataTable
        rows={assessments.map((a) => ({
          id: a.id,
          name: a.name,
          type: a.courseType,
          entries: a.marks.length,
        }))}
        columns={[
          { key: 'name', label: 'Assessment' },
          { key: 'type', label: 'Course Split' },
          { key: 'entries', label: 'Entries', numeric: true },
        ]}
      />
    </div>
  );
}

export function OpsWorkspacePanel({ roleSlug, onToast }: { roleSlug: string; onToast: (m: string) => void }) {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [svcAccess, setSvcAccess] = useState<Array<{ id: string; status: string; expiresAt: string; student?: { registerNumber: string; fullName: string } }>>([]);
  const [telemetry, setTelemetry] = useState<{ status: string; uptimeSeconds: number; memoryMb: number } | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [subInput, setSubInput] = useState('');

  async function load() {
    if (['librarian', 'hostel-warden', 'transport-manager', 'placement-officer'].includes(roleSlug)) {
      setSvcAccess(await apiFetch<typeof svcAccess>('/ops/service-access').catch(() => []));
    }
    if (roleSlug === 'librarian') setRows(await apiFetch<Array<Record<string, unknown>>>('/ops/library/books').catch(() => []));
    else if (roleSlug === 'hostel-warden') setRows(await apiFetch<Array<Record<string, unknown>>>('/ops/hostel').catch(() => []));
    else if (roleSlug === 'transport-manager') setRows(await apiFetch<Array<Record<string, unknown>>>('/ops/transport').catch(() => []));
    else if (roleSlug === 'placement-officer') setRows(await apiFetch<Array<Record<string, unknown>>>('/ops/placement/drives').catch(() => []));
    else if (roleSlug === 'registrar' || roleSlug === 'admin-officer') setRows(await apiFetch<Array<Record<string, unknown>>>('/ops/certificates').catch(() => []));
    else if (roleSlug === 'attendance-operator') setRows(await apiFetch<Array<Record<string, unknown>>>('/attendance/devices').catch(() => []));
    else if (roleSlug === 'it-admin') {
      const [d, t] = await Promise.all([
        apiFetch<Array<Record<string, unknown>>>('/attendance/devices').catch(() => []),
        apiFetch<{ status: string; uptimeSeconds: number; memoryMb: number }>('/auth/platform/telemetry').catch(() => null),
      ]);
      setRows(d);
      setTelemetry(t);
    } else if (roleSlug === 'grievance-officer' || roleSlug === 'vice-principal') {
      setRows(await apiFetch<Array<Record<string, unknown>>>('/services/complaints').catch(() => []));
    } else if (roleSlug === 'internal-auditor') {
      setRows(await apiFetch<Array<Record<string, unknown>>>('/services/audit-logs').catch(() => []));
    }
  }

  useEffect(() => {
    void load();
  }, [roleSlug]);

  if (roleSlug === 'internal-auditor') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted">Read-only compliance log</span>
          <Button variant="secondary" onClick={() => exportToCsv('pec_audit_evidence.csv', rows)}>
            Export Evidence CSV
          </Button>
        </div>
        <DataTable
          rows={rows}
          columns={[
            { key: 'action', label: 'Audit Action' },
            { key: 'entity', label: 'Entity' },
            { key: 'entityId', label: 'Target ID' },
            { key: 'createdAt', label: 'Timestamp' },
          ]}
        />
      </div>
    );
  }

  if (roleSlug === 'transport-manager') {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-surface p-5 space-y-3">
          <div className="flex flex-wrap gap-3 items-end">
            <TextInput id="rt-code" label="Route Code" placeholder="R-08-VELACHERY" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} />
            <TextInput id="rt-orig" label="Origin -> PEC Campus" placeholder="Velachery" value={subInput} onChange={(e) => setSubInput(e.target.value)} />
            <Button
              onClick={async () => {
                await apiFetch('/ops/transport/routes', {
                  method: 'POST',
                  body: JSON.stringify({ routeCode: titleInput || 'R-09-NEW', origin: subInput || 'Tambaram', vehicleNo: 'TN-20-PEC-109' }),
                });
                onToast('Bus route added');
                setTitleInput('');
                await load();
              }}
            >
              Add Campus Bus Route
            </Button>
          </div>
          {rows[0] && (
            <div className="flex flex-wrap items-end gap-3 border-t border-border pt-3">
              <TextInput id="rt-stu" label="Allocate Student (Register No or ID)" placeholder="111423104001" value={subInput} onChange={(e) => setSubInput(e.target.value)} />
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await apiFetch(`/ops/transport/routes/${String(rows[0].id)}/allocate`, {
                      method: 'POST',
                      body: JSON.stringify({ studentId: subInput || '111423104001' }),
                    });
                    onToast(`Student allocated to ${String(rows[0].routeCode)}`);
                    setSubInput('');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Allocation failed');
                  }
                }}
              >
                Assign to {String(rows[0].routeCode)}
              </Button>
            </div>
          )}
        </div>
        <DataTable
          rows={rows}
          columns={[
            { key: 'routeCode', label: 'Route Code' },
            { key: 'origin', label: 'Corridor' },
            { key: 'vehicleNo', label: 'Vehicle Reg' },
            { key: 'capacity', label: 'Seats', numeric: true },
          ]}
        />
      </div>
    );
  }

  if (roleSlug === 'placement-officer') {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-border bg-surface p-5 flex flex-wrap gap-3 items-end">
          <TextInput id="pl-co" label="Company" placeholder="TCS Digital" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} />
          <TextInput id="pl-role" label="Role" placeholder="Graduate Engineer" value={subInput} onChange={(e) => setSubInput(e.target.value)} />
          <Button
            onClick={async () => {
              await apiFetch('/ops/placement/drives', {
                method: 'POST',
                body: JSON.stringify({
                  companyName: titleInput || 'TCS Digital',
                  roleTitle: subInput || 'Systems Engineer',
                  minCgpa: 7.0,
                  maxArrears: 0,
                  driveDate: new Date(Date.now() + 30 * 86400000).toISOString(),
                }),
              });
              onToast('Placement drive published');
              setTitleInput('');
              await load();
            }}
          >
            Add Placement Drive
          </Button>
        </div>
        <DataTable
          rows={rows}
          columns={[
            { key: 'companyName', label: 'Company' },
            { key: 'roleTitle', label: 'Role' },
            { key: 'minCgpa', label: 'Min CGPA', numeric: true },
            { key: 'maxArrears', label: 'Max Arrears', numeric: true },
          ]}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {telemetry && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="API Status" value={telemetry.status} hint={`Memory: ${telemetry.memoryMb} MB`} />
          <StatCard label="Registered Devices" value={rows.length} hint="Zero raw biometric storage" />
          <StatCard label="Server Uptime" value={`${telemetry.uptimeSeconds}s`} hint="Campus LAN active" />
        </div>
      )}

      {roleSlug === 'hostel-warden' && (
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap gap-3 items-end">
          <TextInput id="hw-stu" label="Student ID / Register" placeholder="111423104001" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} />
          <TextInput id="hw-room" label="Block & Room No" placeholder="B-209" value={subInput} onChange={(e) => setSubInput(e.target.value)} />
          <Button
            onClick={async () => {
              try {
                await apiFetch('/ops/hostel/allocate', {
                  method: 'POST',
                  body: JSON.stringify({ studentId: titleInput || 'stu-1', hostelBlock: 'Kurinji Block', roomNumber: subInput || 'B-209' }),
                });
                onToast('Hostel room allocated');
                setTitleInput('');
                setSubInput('');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Allocation failed');
              }
            }}
          >
            Allocate Room
          </Button>
          {rows[0] && rows[0].status === 'ACTIVE' && (
            <>
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await apiFetch(`/ops/hostel/${String(rows[0].id)}/transfer`, {
                      method: 'POST',
                      body: JSON.stringify({ hostelBlock: 'Kurinji Block', roomNumber: subInput || 'B-310' }),
                    });
                    onToast('Hostel room transferred');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Transfer failed');
                  }
                }}
              >
                Transfer Latest Room
              </Button>
              <Button
                variant="secondary"
                onClick={async () => {
                  try {
                    await apiFetch(`/ops/hostel/${String(rows[0].id)}/vacate`, { method: 'POST' });
                    onToast('Hostel room vacated');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Vacate failed');
                  }
                }}
              >
                Vacate Latest Room
              </Button>
            </>
          )}
        </div>
      )}

      {roleSlug === 'librarian' && (
        <div className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex flex-wrap gap-3 items-end">
            <TextInput id="lib-title" label="Add Book Title (or Borrower Register No)" placeholder="Computer Networks / 111423104001" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} />
            <TextInput id="lib-isbn" label="ISBN / Author" placeholder="978-0132126953" value={subInput} onChange={(e) => setSubInput(e.target.value)} />
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await apiFetch('/ops/library/books', {
                    method: 'POST',
                    body: JSON.stringify({ isbn: subInput || `978-${Date.now().toString().slice(-10)}`, title: titleInput || 'Campus Reference Textbook', author: 'Department Faculty', totalCopies: 5 }),
                  });
                  onToast('Library book added to catalogue');
                  setTitleInput('');
                  setSubInput('');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Book creation failed');
                }
              }}
            >
              Add Book to Catalogue
            </Button>
            {rows[0] && (
              <Button
                onClick={async () => {
                  try {
                    await apiFetch('/ops/library/issue', {
                      method: 'POST',
                      body: JSON.stringify({ bookId: String(rows[0].id), studentId: titleInput || 'stu-1', days: 14 }),
                    });
                    onToast(`Issued "${String(rows[0].title)}"`);
                    setTitleInput('');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Issue failed');
                  }
                }}
              >
                Issue Latest Book (14d)
              </Button>
            )}
            {rows[0] && Array.isArray(rows[0].issues) && rows[0].issues[0] && (
              <>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const issueId = String((rows[0].issues as Array<{ id: string }>)[0].id);
                      await apiFetch(`/ops/library/renew/${issueId}`, { method: 'POST', body: JSON.stringify({ extraDays: 7 }) });
                      onToast('Loan renewed (+7 days)');
                      await load();
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Renewal failed');
                    }
                  }}
                >
                  Renew (+7d)
                </Button>
                <Button
                  variant="secondary"
                  onClick={async () => {
                    try {
                      const issueId = String((rows[0].issues as Array<{ id: string }>)[0].id);
                      await apiFetch(`/ops/library/return/${issueId}`, { method: 'POST' });
                      onToast('Book returned & inventory updated');
                      await load();
                    } catch (err) {
                      onToast(err instanceof Error ? err.message : 'Return failed');
                    }
                  }}
                >
                  Return Active Issue
                </Button>
              </>
            )}
          </div>
        </div>
      )}

      {(roleSlug === 'registrar' || roleSlug === 'admin-officer') && rows[0] && (
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">Latest Certificate Request: {String(rows[0].type ?? rows[0].certType ?? 'Certificate')} ({String(rows[0].status)})</span>
          <Button
            onClick={async () => {
              try {
                await apiFetch(`/ops/certificates/${String(rows[0].id)}/decide`, {
                  method: 'POST',
                  body: JSON.stringify({ status: 'ISSUED' }),
                });
                onToast('Certificate approved & marked ISSUED');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Could not update certificate');
              }
            }}
          >
            Issue Latest Certificate
          </Button>
        </div>
      )}

      {(roleSlug === 'grievance-officer' || roleSlug === 'vice-principal') && rows[0] && (
        <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap gap-3 items-end">
          <TextInput id="grv-msg" label="Resolution Remark" placeholder="Inspected & resolved" value={titleInput} onChange={(e) => setTitleInput(e.target.value)} />
          <Button
            onClick={async () => {
              try {
                await apiFetch(`/services/complaints/${String(rows[0].id)}/updates`, {
                  method: 'POST',
                  body: JSON.stringify({ message: titleInput || 'Resolved by officer', resolve: true }),
                });
                onToast('Latest complaint resolved');
                setTitleInput('');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Could not resolve complaint');
              }
            }}
          >
            Resolve Latest Grievance
          </Button>
        </div>
      )}

      {['librarian', 'hostel-warden', 'transport-manager', 'placement-officer'].includes(roleSlug) && (
        <div className="rounded-xl border border-border bg-surface p-4 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold text-text">Service-Scoped Student Access (S01 · {svcAccess.length} active grants)</span>
            <Button
              variant="secondary"
              onClick={async () => {
                try {
                  await apiFetch('/ops/service-access', {
                    method: 'POST',
                    body: JSON.stringify({ studentId: titleInput || '111423104001' }),
                  });
                  onToast('Granted unexpired service lookup access (S01)');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Enter a valid student register number above first');
                }
              }}
            >
              Grant Service Access
            </Button>
          </div>
          {svcAccess.slice(0, 5).map((sa) => (
            <div key={sa.id} className="flex items-center justify-between rounded border border-border bg-bg px-3 py-1.5">
              <span>{sa.student?.registerNumber} • {sa.student?.fullName} ({sa.status})</span>
              {sa.status === 'ACTIVE' && (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/ops/service-access/${sa.id}/revoke`, { method: 'POST' });
                    onToast('Revoked service access');
                    await load();
                  }}
                  className="text-danger hover:underline"
                >
                  Revoke
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      <div className="flex justify-end">
        <Button variant="secondary" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" /> Refresh Records
        </Button>
      </div>
      <DataTable
        rows={rows.length > 0 ? rows : [{ id: 'empty', info: 'No active records yet — create one via the module controls or seeded endpoints.' }]}
        columns={
          rows.length > 0
            ? Object.keys(rows[0])
                .filter((k) => ['title', 'author', 'isbn', 'availCopies', 'block', 'roomNo', 'hostelBlock', 'roomNumber', 'studentName', 'type', 'certType', 'purpose', 'status', 'deviceCode', 'deviceType', 'location', 'category', 'description'].includes(k))
                .slice(0, 5)
                .map((k) => ({ key: k, label: k.toUpperCase() }))
            : [{ key: 'info', label: 'Status' }]
        }
      />
    </div>
  );
}

export function UploadAiMarksheetTrigger({ onToast }: { onToast: (m: string) => void }) {
  const [file, setFile] = useState<File | null>(null);
  return (
    <div className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
      <div>
        <div className="text-sm font-semibold">Upload New Printed / Handwritten Boxed Sheet</div>
        <div className="text-xs text-muted">Processed offline by CampusOne OpenCV + HOG-KNN AI Engine; requires human approval before saving.</div>
      </div>
      <div className="flex items-center gap-2">
        <input type="file" accept="image/*" aria-label="Upload marks sheet" onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="text-xs" />
        <Button
          onClick={async () => {
            if (!file) {
              onToast('Select a scanned image file first');
              return;
            }
            const assessments = await apiFetch<Array<{ id: string }>>('/marks/assessments');
            if (!assessments[0]) {
              onToast('No active assessment found');
              return;
            }
            const form = new FormData();
            form.append('file', file);
            await apiFetch(`/marks/ai-scans/${assessments[0].id}`, { method: 'POST', body: form });
            onToast('Marksheet queued & extracted for side-by-side human review');
          }}
        >
          <Upload className="h-4 w-4" /> Extract Sheet
        </Button>
      </div>
    </div>
  );
}

export function MyAccessInspectorPanel() {
  const [access, setAccess] = useState<{
    activeRole: string;
    roleTitle: string;
    description: string;
    isPrivileged: boolean;
    profile?: { canView: string[]; canEdit: string[]; canApprovePublish: string[]; cannotAccess: string[]; scopeLabel: string };
    split?: {
      view: Array<{ module: string; action: string; scope: string }>;
      edit: Array<{ module: string; action: string; scope: string }>;
      approveConfig: Array<{ module: string; action: string; scope: string }>;
    };
    permissions: Array<{ module: string; action: string; scope: string }>;
    assignedScopes: Array<{ id: string; scope: string; targetId: string; label?: string }>;
    delegations: Array<{ roleCode: string; reason?: string; expiresAt?: string }>;
  } | null>(null);

  useEffect(() => {
    apiFetch<NonNullable<typeof access>>('/auth/my-access').then(setAccess).catch(() => {});
  }, []);

  if (!access) return <div className="text-xs text-muted">Checking active RBAC permissions &amp; scope...</div>;

  return (
    <div className="rounded-xl border border-border bg-surface p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border pb-3">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">Your Access Summary</div>
          <h2 className="text-base font-bold text-text">{access.roleTitle}</h2>
          <p className="text-xs text-muted">{access.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge label={access.isPrivileged ? 'Privileged Access' : 'Standard Access'} tone={access.isPrivileged ? 'warning' : 'success'} />
          <Link
            href="/tickets?reqType=ACCESS_PERMISSION"
            className="inline-flex items-center gap-1 rounded-md border border-primary/40 bg-selected px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white"
          >
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" /> Request More Access
          </Link>
        </div>
      </div>

      {access.profile && (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-success">
              <Eye className="h-3.5 w-3.5" /> Can View
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {access.profile.canView.map((x) => (
                <li key={x} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-success" /><span>{x}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-primary">
              <Pencil className="h-3.5 w-3.5" /> Can Create &amp; Edit
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {access.profile.canEdit.map((x) => (
                <li key={x} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-primary" /><span>{x}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-bg p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-warning">
              <ShieldCheck className="h-3.5 w-3.5" /> Approve / Configure
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {access.profile.canApprovePublish.map((x) => (
                <li key={x} className="flex items-start gap-1.5"><CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-warning" /><span>{x}</span></li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-danger/30 bg-danger/5 p-3.5">
            <div className="flex items-center gap-1.5 font-bold uppercase text-danger">
              <Ban className="h-3.5 w-3.5" /> Strictly Blocked
            </div>
            <ul className="mt-2 space-y-1 text-text">
              {access.profile.cannotAccess.map((x) => (
                <li key={x} className="flex items-start gap-1.5"><Ban className="mt-0.5 h-3 w-3 shrink-0 text-danger" /><span>{x}</span></li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {access.assignedScopes.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {access.assignedScopes.map((s) => (
            <span key={s.id} className="rounded-md border border-primary/30 bg-bg px-2.5 py-1 font-semibold text-text">
              Assigned Scope: {s.scope} — {s.label || s.targetId}
            </span>
          ))}
        </div>
      )}

      {access.delegations.length > 0 && (
        <div className="rounded-lg border border-border bg-bg p-3 text-xs">
          <strong>Temporary Delegations:</strong>{' '}
          {access.delegations.map((d) => `${d.roleCode} (${d.reason || 'Active'})`).join(', ')}
        </div>
      )}

      <DataTable
        rows={access.permissions.map((p, idx) => ({
          id: `${p.module}-${p.action}-${idx}`,
          bucket: ['VIEW', 'EXPORT', 'AUDIT'].includes(p.action) ? 'VIEW' : ['CREATE', 'EDIT', 'EDIT_DRAFT', 'SUBMIT'].includes(p.action) ? 'EDIT' : 'APPROVE / CONFIG',
          ...p,
        }))}
        columns={[
          { key: 'bucket', label: 'Access Type' },
          { key: 'module', label: 'Module' },
          { key: 'action', label: 'Action' },
          { key: 'scope', label: 'Data Scope', render: (r) => <StatusBadge label={String(r.scope)} tone="primary" /> },
        ]}
      />
    </div>
  );
}

export function GlobalSearchPanel() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ category: string; id: string; title: string; subtitle: string; route: string }>>([]);
  const [loading, setLoading] = useState(false);

  async function runSearch(q: string) {
    setLoading(true);
    try {
      const data = await apiFetch<typeof results>(`/services/search?q=${encodeURIComponent(q)}`);
      setResults(data);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void runSearch('');
  }, []);

  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runSearch(query);
        }}
        className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-surface p-4"
      >
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search role-permitted students, enquiries, or fee receipts..."
            className="w-full rounded-lg border border-border bg-bg py-2 pl-9 pr-3 text-sm text-text"
          />
        </div>
        <Button type="submit">{loading ? 'Searching...' : 'Search'}</Button>
      </form>

      <DataTable
        rows={results}
        columns={[
          { key: 'category', label: 'Category', render: (r) => <StatusBadge label={String(r.category)} tone="primary" /> },
          { key: 'title', label: 'Record' },
          { key: 'subtitle', label: 'Details' },
        ]}
      />
    </div>
  );
}

export function AdmissionsSourceReportPanel() {
  const [rows, setRows] = useState<Array<{ source: string; stage: string; _count: number }>>([]);
  useEffect(() => {
    apiFetch<typeof rows>('/crm/reports/sources').then(setRows).catch(() => {});
  }, []);

  const bySource = rows.reduce<Record<string, number>>((acc, r) => {
    acc[r.source] = (acc[r.source] ?? 0) + r._count;
    return acc;
  }, {});
  const series = Object.entries(bySource).map(([label, value]) => ({ label, value }));

  return (
    <div className="space-y-6">
      <ChartWithTable
        title="Live Admissions Enquiries by Source (PostgreSQL)"
        series={series.length > 0 ? series : [{ label: 'No data yet', value: 0 }]}
      />
      <DataTable
        rows={rows.map((r, i) => ({ id: `${r.source}-${r.stage}-${i}`, source: r.source, stage: r.stage, count: r._count }))}
        columns={[
          { key: 'source', label: 'Source' },
          { key: 'stage', label: 'Stage' },
          { key: 'count', label: 'Applicants', numeric: true },
        ]}
      />
    </div>
  );
}

