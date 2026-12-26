'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  History,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  CATALOG_ACTIONS,
  CatalogAction,
  LOCKED_PROTECTED_MODULES,
} from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { Button, Modal, StatCard, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

interface GrantRecord {
  moduleCode: string;
  scopeCode: string;
  revision?: number;
  canView: boolean;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canExport: boolean;
  explicitDeny?: boolean;
}

interface PredicateSpec {
  field: 'departmentId' | 'programmeId' | 'sectionId' | 'leadAssignment' | 'caseAssignment' | 'recordState' | 'mfaVerified';
  operator: 'EQUALS' | 'MATCHES_ACTOR' | 'TRUE';
  value: string | boolean;
}

interface ConditionRuleRecord {
  id?: string;
  moduleCode: string;
  actionKey: string;
  effect: 'ALLOW' | 'DENY';
  combinator: 'ALL' | 'ANY';
  predicates?: PredicateSpec[];
  predicatesJson?: PredicateSpec[];
  revision?: number;
}

interface CustomRoleItem {
  id: string;
  code: string;
  name: string;
  purpose: string;
  workspaceTemplate: string;
  landingRoute: string;
  status: string;
  version: number;
  isProtected: boolean;
  grants: GrantRecord[];
  conditions: ConditionRuleRecord[];
  bindings: Array<{ id: string }>;
}

interface OverviewResponse {
  institution: { id: string; code: string; name: string; policyRevision: number };
  modules: Array<{ code: string; group: string; name: string }>;
  scopes: Record<string, { label: string; enumValue: string }>;
  protectedModules: string[];
  builtInTemplates: Array<{
    index: number;
    roleCode: string;
    name: string;
    path: string;
    grants: Record<string, string>;
  }>;
  customRoles: CustomRoleItem[];
  changeRequests: Array<{
    id: string;
    customRoleId: string | null;
    changeType: string;
    diffJson: Record<string, unknown>;
    reason: string;
    status: string;
    submittedBy: string;
    reviewedBy: string | null;
    reviewRemarks: string | null;
    revision: number;
    createdAt: string;
  }>;
  bindings: Array<{
    id: string;
    userId: string;
    scopeType: string;
    scopeTargetId: string | null;
    scopeLabel: string | null;
    validTo: string | null;
    reason: string;
    customRole: { id: string; code: string; name: string; landingRoute: string; status: string };
  }>;
  directories: {
    users: Array<{ id: string; fullName: string; email: string; role: string }>;
    departments: Array<{ id: string; code: string; name: string }>;
    programmes: Array<{ id: string; code: string; name: string }>;
    sections: Array<{ id: string; name: string }>;
  };
}

const LOCKED_SET = new Set<string>(LOCKED_PROTECTED_MODULES as readonly string[]);

export function DynamicAccessManager({ onToast }: { onToast: (msg: string) => void }) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [roleSearch, setRoleSearch] = useState('');
  const [selectedKind, setSelectedKind] = useState<'custom' | 'builtin'>('builtin');
  const [selectedId, setSelectedId] = useState<string>('FACULTY');
  const [activeTab, setActiveTab] = useState<'permissions' | 'conditions' | 'people' | 'simulate' | 'review'>('permissions');

  // Module table filters
  const [modSearch, setModSearch] = useState('');
  const [modGroup, setModGroup] = useState('');
  const [grantedOnly, setGrantedOnly] = useState(true);

  // Draft editing state for custom role
  const [draftGrants, setDraftGrants] = useState<Record<string, GrantRecord>>({});
  const [draftConditions, setDraftConditions] = useState<ConditionRuleRecord[]>([]);
  const [dirtyDraft, setDirtyDraft] = useState(false);

  // Create / Copy modal
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '',
    purpose: '',
    workspaceTemplate: 'Operations',
    copyFromBuiltInRole: '',
  });

  // Condition modal
  const [condOpen, setCondOpen] = useState(false);
  const [condForm, setCondForm] = useState({
    moduleCode: 'A01',
    actionKey: 'All actions',
    effect: 'ALLOW' as 'ALLOW' | 'DENY',
    combinator: 'ALL' as 'ALL' | 'ANY',
    field: 'departmentId' as PredicateSpec['field'],
    value: '',
  });

  // Bindings form
  const [bindUserId, setBindUserId] = useState('');
  const [bindRoleId, setBindRoleId] = useState('');
  const [bindScope, setBindScope] = useState('DEPARTMENT');
  const [bindTargetId, setBindTargetId] = useState('');
  const [bindValidTo, setBindValidTo] = useState('');
  const [bindReason, setBindReason] = useState('Department semester coverage');

  // Simulator
  const [simUserId, setSimUserId] = useState('');
  const [simBuiltIn, setSimBuiltIn] = useState('');
  const [simCustomId, setSimCustomId] = useState('');
  const [simModule, setSimModule] = useState('A01');
  const [simAction, setSimAction] = useState<CatalogAction>('View');
  const [simDeptAttr, setSimDeptAttr] = useState('');
  const [simResult, setSimResult] = useState<{
    decision: string;
    allowed: boolean;
    effectiveScope?: string;
    reason: string;
    matchingRuleIds: string[];
    unmetConditions: string[];
  } | null>(null);

  // Review submit/reason
  const [submitReason, setSubmitReason] = useState('');

  async function load() {
    setLoading(true);
    try {
      const ov = await apiFetch<OverviewResponse>('/rbac/dynamic/overview');
      setData(ov);
      if (ov.directories.users[0] && !bindUserId) setBindUserId(ov.directories.users[0].id);
      if (ov.directories.users[0] && !simUserId) setSimUserId(ov.directories.users[0].id);
      if (ov.directories.departments[0] && !bindTargetId) setBindTargetId(ov.directories.departments[0].id);
      if (ov.customRoles[0] && !bindRoleId) setBindRoleId(ov.customRoles[0].id);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load Dynamic Access Manager');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const selectedCustom = useMemo(
    () => (selectedKind === 'custom' && data ? data.customRoles.find((r) => r.id === selectedId) ?? null : null),
    [data, selectedKind, selectedId],
  );
  const selectedBuiltIn = useMemo(
    () => (selectedKind === 'builtin' && data ? data.builtInTemplates.find((r) => r.roleCode === selectedId) ?? null : null),
    [data, selectedKind, selectedId],
  );

  useEffect(() => {
    if (!selectedCustom) {
      setDraftGrants({});
      setDraftConditions([]);
      setDirtyDraft(false);
      return;
    }
    const maxRev = selectedCustom.grants.reduce((m, g) => Math.max(m, g.revision ?? 1), selectedCustom.version);
    const map: Record<string, GrantRecord> = {};
    for (const g of selectedCustom.grants.filter((x) => (x.revision ?? 1) === maxRev)) {
      map[g.moduleCode] = { ...g };
    }
    setDraftGrants(map);
    setDraftConditions(
      selectedCustom.conditions
        .filter((x) => (x.revision ?? 1) === maxRev)
        .map((c) => ({ ...c, predicates: c.predicatesJson ?? c.predicates ?? [] })),
    );
    setDirtyDraft(false);
  }, [selectedCustom]);

  if (loading || !data) {
    return <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">Loading 30-Role &amp; Dynamic Policy Engine...</div>;
  }

  const filteredBuiltIn = data.builtInTemplates.filter(
    (r) =>
      r.name.toLowerCase().includes(roleSearch.toLowerCase()) ||
      r.roleCode.toLowerCase().includes(roleSearch.toLowerCase()),
  );
  const filteredCustom = data.customRoles.filter(
    (r) =>
      r.name.toLowerCase().includes(roleSearch.toLowerCase()) ||
      r.code.toLowerCase().includes(roleSearch.toLowerCase()),
  );

  const moduleGroups = Array.from(new Set(data.modules.map((m) => m.group)));

  function toggleGrantCell(modCode: string, actionKey: 'canView' | 'canAdd' | 'canEdit' | 'canDelete' | 'canApprove' | 'canExport') {
    if (!selectedCustom || LOCKED_SET.has(modCode)) return;
    setDraftGrants((prev) => {
      const existing: GrantRecord = prev[modCode] ?? {
        moduleCode: modCode,
        scopeCode: 'B',
        canView: false,
        canAdd: false,
        canEdit: false,
        canDelete: false,
        canApprove: false,
        canExport: false,
      };
      const next: GrantRecord = { ...existing, [actionKey]: !existing[actionKey] };
      if (actionKey === 'canView' && !next.canView) {
        next.canAdd = false;
        next.canEdit = false;
        next.canDelete = false;
        next.canApprove = false;
        next.canExport = false;
      } else if (actionKey !== 'canView' && next[actionKey]) {
        next.canView = true;
      }
      const anyChecked = next.canView || next.canAdd || next.canEdit || next.canDelete || next.canApprove || next.canExport;
      const copy = { ...prev };
      if (!anyChecked) delete copy[modCode];
      else copy[modCode] = next;
      return copy;
    });
    setDirtyDraft(true);
  }

  async function saveCustomDraft() {
    if (!selectedCustom) return;
    try {
      await apiFetch(`/rbac/dynamic/roles/${selectedCustom.id}/draft`, {
        method: 'PATCH',
        body: JSON.stringify({
          expectedVersion: selectedCustom.version,
          grants: Object.values(draftGrants),
          conditions: draftConditions.map((c) => ({
            moduleCode: c.moduleCode,
            actionKey: c.actionKey,
            effect: c.effect,
            combinator: c.combinator,
            predicates: c.predicates ?? c.predicatesJson ?? [],
          })),
        }),
      });
      onToast(`Saved draft changes for ${selectedCustom.name}`);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save draft');
    }
  }

  const visibleModules = data.modules.filter((m) => {
    if (modGroup && m.group !== modGroup) return false;
    if (modSearch.trim() && !`${m.code} ${m.name}`.toLowerCase().includes(modSearch.trim().toLowerCase())) return false;
    if (grantedOnly) {
      if (selectedBuiltIn) return Boolean(selectedBuiltIn.grants[m.code]);
      if (selectedCustom) return Boolean(draftGrants[m.code]);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header Stats & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-5">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-text">Roles and access</h2>
            <StatusBadge label={`Version ${data.institution.policyRevision}`} tone="primary" />
          </div>
          <p className="mt-1 text-xs text-muted">
            {data.institution.name} ({data.institution.code})
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => {
              setActiveTab('people');
            }}
          >
            <Users className="h-4 w-4" aria-hidden="true" /> Assign roles
          </Button>
          <Button
            onClick={() => {
              setCreateForm({ name: '', purpose: '', workspaceTemplate: 'Operations', copyFromBuiltInRole: '' });
              setCreateOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Create Role
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Built-in Templates" value={data.builtInTemplates.length} hint="30 institutional roles" />
        <StatCard label="Custom Roles" value={data.customRoles.length} hint="Created by your college" />
        <StatCard label="Pending Reviews" value={data.changeRequests.filter((c) => c.status === 'SUBMITTED').length} hint="Waiting for approval" />
        <StatCard label="Assigned roles" value={data.bindings.length} hint="Current assignments" />
      </div>

      {/* Main Split Layout: Responsive Role Directory + Detail Workspace */}
      <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Left Directory (Desktop/Tablet sidebar + compact select on phone) */}
        <aside className="rounded-xl border border-border bg-surface p-3 space-y-3 self-start">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Role Directory</span>
            <StatusBadge label={`${data.builtInTemplates.length + data.customRoles.length}`} tone="neutral" />
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <input
              type="search"
              aria-label="Find a role"
              placeholder="Search roles"
              value={roleSearch}
              onChange={(e) => setRoleSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-1.5 pl-8 pr-3 text-xs text-text"
            />
          </div>

          <div className="max-h-[540px] space-y-1 overflow-y-auto pr-1">
            {filteredCustom.length > 0 && (
              <div className="px-2 pt-1 text-[11px] font-semibold uppercase text-primary">Custom Tenant Roles</div>
            )}
            {filteredCustom.map((cr) => {
              const active = selectedKind === 'custom' && selectedId === cr.id;
              return (
                <button
                  key={cr.id}
                  type="button"
                  onClick={() => {
                    setSelectedKind('custom');
                    setSelectedId(cr.id);
                  }}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    active ? 'bg-selected font-semibold text-primary' : 'text-text hover:bg-hover'
                  }`}
                >
                  <span className="truncate">{cr.name}</span>
                  <StatusBadge label={cr.status} tone={cr.status === 'ACTIVE' ? 'success' : cr.status === 'SUBMITTED' ? 'warning' : 'neutral'} />
                </button>
              );
            })}

            <div className="px-2 pt-2 text-[11px] font-semibold uppercase text-muted">Built-In 30 Roles</div>
            {filteredBuiltIn.map((br) => {
              const active = selectedKind === 'builtin' && selectedId === br.roleCode;
              return (
                <button
                  key={br.roleCode}
                  type="button"
                  onClick={() => {
                    setSelectedKind('builtin');
                    setSelectedId(br.roleCode);
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    active ? 'bg-selected font-semibold text-primary' : 'text-text hover:bg-hover'
                  }`}
                >
                  <span className="rounded bg-bg px-1.5 py-0.5 text-[10px] font-mono text-muted">{String(br.index).padStart(2, '0')}</span>
                  <span className="truncate">{br.name}</span>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Detail Article */}
        <article className="min-w-0 rounded-xl border border-border bg-surface p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-lg font-bold text-text">
                  {selectedCustom ? selectedCustom.name : selectedBuiltIn?.name}
                </h3>
                <StatusBadge
                  label={selectedCustom ? `Custom (${selectedCustom.status}) v${selectedCustom.version}` : 'Built-in Template'}
                  tone={selectedCustom?.status === 'ACTIVE' ? 'success' : selectedCustom ? 'warning' : 'neutral'}
                />
                {dirtyDraft && <StatusBadge label="Unsaved Draft" tone="warning" />}
              </div>
              <p className="campus-tip mt-1 text-xs text-muted">
                {selectedCustom
                  ? `${selectedCustom.purpose} • Template: ${selectedCustom.workspaceTemplate} (${selectedCustom.landingRoute})`
                  : `${selectedBuiltIn?.roleCode} • Route: ${selectedBuiltIn?.path} • ${Object.keys(selectedBuiltIn?.grants ?? {}).length}/80 modules granted`}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {selectedBuiltIn && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCreateForm({
                      name: `${selectedBuiltIn.name} Coordinator`,
                      purpose: `Copied eligible permissions from ${selectedBuiltIn.name}`,
                      workspaceTemplate: 'Operations',
                      copyFromBuiltInRole: selectedBuiltIn.roleCode,
                    });
                    setCreateOpen(true);
                  }}
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy role
                </Button>
              )}
              {selectedCustom && dirtyDraft && (
                <Button onClick={() => void saveCustomDraft()}>Save draft</Button>
              )}
              {selectedCustom && (
                <Button variant="secondary" onClick={() => setActiveTab('review')}>
                  Send for review
                </Button>
              )}
            </div>
          </div>

          <Tabs
            tabs={[
              { id: 'permissions', label: 'Permissions' },
              { id: 'conditions', label: 'Rules' },
              { id: 'people', label: 'People' },
              { id: 'simulate', label: 'Check access' },
              { id: 'review', label: 'Review & history' },
            ]}
            active={activeTab}
            onChange={(t) => setActiveTab(t as typeof activeTab)}
          />

          {/* TAB 1: 80-Module Matrix */}
          {activeTab === 'permissions' && (
            <div className="space-y-4">
              {selectedBuiltIn && (
                <div className="rounded-lg border border-border bg-bg p-3 text-xs text-muted">
                  To change this built-in role, choose <strong>Copy role</strong>. A reviewer must approve the copy.
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="search"
                  placeholder="Filter modules..."
                  value={modSearch}
                  onChange={(e) => setModSearch(e.target.value)}
                  className="min-w-[180px] flex-1 rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-text"
                />
                <select
                  aria-label="Filter module category"
                  value={modGroup}
                  onChange={(e) => setModGroup(e.target.value)}
                  className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs text-text"
                >
                  <option value="">All Categories</option>
                  {moduleGroups.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
                <Button variant="secondary" onClick={() => setGrantedOnly(!grantedOnly)}>
                  {grantedOnly ? 'Show All 80 Modules' : 'Show Granted Only'}
                </Button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-border">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border bg-bg text-[11px] uppercase text-muted">
                    <tr>
                      <th className="px-3 py-2.5">Module &amp; Scope</th>
                      {CATALOG_ACTIONS.map((a) => (
                        <th key={a} className="px-2 py-2.5 text-center">{a}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {visibleModules.map((m) => {
                      const locked = LOCKED_SET.has(m.code);
                      const biStr = selectedBuiltIn?.grants[m.code] || '';
                      const biScope = biStr ? data.scopes[biStr[0]]?.label : 'Denied';
                      const crGrant = draftGrants[m.code];
                      const scopeText = selectedBuiltIn
                        ? biScope
                        : crGrant
                          ? data.scopes[crGrant.scopeCode]?.label ?? crGrant.scopeCode
                          : 'No access';

                      const checks: Record<CatalogAction, boolean> = {
                        View: selectedBuiltIn ? biStr.slice(1).includes('v') : Boolean(crGrant?.canView),
                        Add: selectedBuiltIn ? biStr.slice(1).includes('a') : Boolean(crGrant?.canAdd),
                        Edit: selectedBuiltIn ? biStr.slice(1).includes('e') : Boolean(crGrant?.canEdit),
                        Delete: selectedBuiltIn ? biStr.slice(1).includes('d') : Boolean(crGrant?.canDelete),
                        Approve: selectedBuiltIn ? biStr.slice(1).includes('p') : Boolean(crGrant?.canApprove),
                        Export: selectedBuiltIn ? biStr.slice(1).includes('x') : Boolean(crGrant?.canExport),
                      };

                      const actionFieldMap: Record<CatalogAction, 'canView' | 'canAdd' | 'canEdit' | 'canDelete' | 'canApprove' | 'canExport'> = {
                        View: 'canView',
                        Add: 'canAdd',
                        Edit: 'canEdit',
                        Delete: 'canDelete',
                        Approve: 'canApprove',
                        Export: 'canExport',
                      };

                      return (
                        <tr key={m.code} className="hover:bg-hover/60">
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-text">{m.name}</div>
                            <div className="text-[11px] text-muted">
                              {m.code} • {m.group} • <span className="text-primary">{scopeText}</span>
                              {locked && ' • Protected'}
                            </div>
                          </td>
                          {CATALOG_ACTIONS.map((a) => (
                            <td key={a} className="px-2 py-2.5 text-center">
                              <input
                                type="checkbox"
                                aria-label={`${a} ${m.name}`}
                                checked={checks[a]}
                                disabled={Boolean(selectedBuiltIn) || locked}
                                onChange={() => toggleGrantCell(m.code, actionFieldMap[a])}
                                className="h-4 w-4 accent-[#981A1E]"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                    {visibleModules.length === 0 && (
                      <tr>
                        <td colSpan={7} className="px-4 py-6 text-center text-muted">
                          No matches. Clear the filters or show all modules.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: ABAC Typed Conditions */}
          {activeTab === 'conditions' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-muted">
                  Rules limit access. If required details are missing, access is blocked.
                </p>
                {selectedCustom && (
                  <Button
                    onClick={() => {
                      const firstGranted = Object.keys(draftGrants)[0] || 'A01';
                      setCondForm({
                        moduleCode: firstGranted,
                        actionKey: 'All actions',
                        effect: 'ALLOW',
                        combinator: 'ALL',
                        field: 'departmentId',
                        value: data.directories.departments[0]?.id || '',
                      });
                      setCondOpen(true);
                    }}
                  >
                    <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" /> Add Condition
                  </Button>
                )}
              </div>

              {draftConditions.length === 0 ? (
                <div className="rounded-lg border border-border bg-bg p-4 text-xs text-muted">
                  {selectedBuiltIn
                    ? 'Select or create a custom role draft to configure custom ABAC conditions.'
                    : 'No extra attribute conditions attached to this draft yet.'}
                </div>
              ) : (
                <div className="space-y-2">
                  {draftConditions.map((c, idx) => {
                    const preds = c.predicates ?? c.predicatesJson ?? [];
                    return (
                      <div key={idx} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-bg p-3 text-xs">
                        <div>
                          <div className="font-semibold text-text">
                            {c.effect} {c.moduleCode} ({c.actionKey}) • Match {c.combinator}
                          </div>
                          <div className="mt-0.5 text-muted">
                            {preds.map((p) => `${p.field} ${p.operator} ${String(p.value)}`).join(' AND ')}
                          </div>
                        </div>
                        {selectedCustom && (
                          <Button
                            variant="secondary"
                            onClick={() => {
                              setDraftConditions((prev) => prev.filter((_, i) => i !== idx));
                              setDirtyDraft(true);
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: People & Scoped Bindings */}
          {activeTab === 'people' && (
            <div className="space-y-4">
              <div className="grid gap-3 rounded-lg border border-border bg-bg p-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="bind-user" className="text-xs font-medium text-muted">Staff member</label>
                  <select id="bind-user" value={bindUserId} onChange={(e) => setBindUserId(e.target.value)} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                    {data.directories.users.map((u) => (
                      <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bind-role" className="text-xs font-medium text-muted">Active Custom Role</label>
                  <select id="bind-role" value={bindRoleId} onChange={(e) => setBindRoleId(e.target.value)} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                    {data.customRoles.filter((r) => r.status === 'ACTIVE').map((r) => (
                      <option key={r.id} value={r.id}>{r.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="bind-scope" className="text-xs font-medium text-muted">Department / Target</label>
                  <select id="bind-scope" value={bindTargetId} onChange={(e) => { setBindScope('DEPARTMENT'); setBindTargetId(e.target.value); }} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                    {data.directories.departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <TextInput id="bind-exp" label="Expiry (optional)" type="date" value={bindValidTo} onChange={(e) => setBindValidTo(e.target.value)} />
                <TextInput id="bind-why" label="Reason" value={bindReason} onChange={(e) => setBindReason(e.target.value)} />
                <div className="flex items-end">
                  <Button
                    onClick={async () => {
                      if (!bindRoleId) return onToast('Approve/activate a custom role first');
                      try {
                        const dept = data.directories.departments.find((d) => d.id === bindTargetId);
                        await apiFetch('/rbac/dynamic/bindings', {
                          method: 'POST',
                          body: JSON.stringify({
                            userId: bindUserId,
                            customRoleId: bindRoleId,
                            action: 'ASSIGN',
                            scopeType: bindScope,
                            scopeTargetId: bindTargetId,
                            scopeLabel: dept ? `${dept.code} Department` : bindTargetId,
                            validTo: bindValidTo ? new Date(bindValidTo).toISOString() : undefined,
                            reason: bindReason,
                          }),
                        });
                        onToast('Role assigned');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Assignment failed');
                      }
                    }}
                  >
                    <UserPlus className="h-3.5 w-3.5" aria-hidden="true" /> Assign role
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase text-muted">Assigned custom roles ({data.bindings.length})</h4>
                {data.bindings.map((b) => {
                  const usr = data.directories.users.find((u) => u.id === b.userId);
                  return (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-3 text-xs">
                      <div>
                        <span className="font-semibold text-text">{usr?.fullName ?? b.userId}</span>
                        {' → '}
                        <span className="font-semibold text-primary">{b.customRole.name}</span>
                        <span className="text-muted"> • {b.scopeType}: {b.scopeLabel || b.scopeTargetId || 'Assigned'}</span>
                      </div>
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await apiFetch('/rbac/dynamic/bindings', {
                              method: 'POST',
                              body: JSON.stringify({
                                userId: b.userId,
                                customRoleId: b.customRole.id,
                                action: 'REVOKE',
                                scopeType: b.scopeType,
                                reason: 'Revoked from Role Manager UI',
                              }),
                            });
                            onToast('Role removed');
                            await load();
                          } catch (err) {
                            onToast(err instanceof Error ? err.message : 'Revocation failed');
                          }
                        }}
                      >
                        Revoke
                      </Button>
                    </div>
                  );
                })}
                {data.bindings.length === 0 && <p className="text-xs text-muted">No custom roles assigned yet.</p>}
              </div>
            </div>
          )}

          {/* TAB 4: Server-Side Read-Only Simulator */}
          {activeTab === 'simulate' && (
            <div className="space-y-4">
              <p className="text-xs text-muted">
                Choose a person and an action to check access. Nothing will change.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="sim-usr" className="text-xs font-medium text-muted">Subject User</label>
                  <select id="sim-usr" value={simUserId} onChange={(e) => setSimUserId(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                    {data.directories.users.map((u) => (
                      <option key={u.id} value={u.id}>{u.fullName} ({u.role})</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sim-role" className="text-xs font-medium text-muted">Evaluate Against Custom Role (Optional)</label>
                  <select id="sim-role" value={simCustomId} onChange={(e) => { setSimCustomId(e.target.value); setSimBuiltIn(''); }} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                    <option value="">Built-in User Role</option>
                    {data.customRoles.map((cr) => (
                      <option key={cr.id} value={cr.id}>{cr.name} ({cr.status})</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sim-mod" className="text-xs font-medium text-muted">Module</label>
                  <select id="sim-mod" value={simModule} onChange={(e) => setSimModule(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                    {data.modules.map((m) => (
                      <option key={m.code} value={m.code}>{m.code} — {m.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sim-act" className="text-xs font-medium text-muted">Action</label>
                  <select id="sim-act" value={simAction} onChange={(e) => setSimAction(e.target.value as CatalogAction)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                    {CATALOG_ACTIONS.map((a) => (
                      <option key={a} value={a}>{a}</option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="sim-dept" className="text-xs font-medium text-muted">Resource Department Context</label>
                  <select id="sim-dept" value={simDeptAttr} onChange={(e) => setSimDeptAttr(e.target.value)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                    <option value="">(Omit — test missing attribute fail-closed)</option>
                    {data.directories.departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end">
                  <Button
                    onClick={async () => {
                      try {
                        const res = await apiFetch<NonNullable<typeof simResult>>('/rbac/dynamic/simulate', {
                          method: 'POST',
                          body: JSON.stringify({
                            subjectUserId: simUserId,
                            ...(simCustomId ? { customRoleId: simCustomId } : {}),
                            ...(simBuiltIn ? { builtInRole: simBuiltIn } : {}),
                            moduleCode: simModule,
                            action: simAction,
                            resourceAttrs: simDeptAttr ? { departmentId: simDeptAttr } : {},
                          }),
                        });
                        setSimResult(res);
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Simulation failed');
                      }
                    }}
                  >
                    Check access
                  </Button>
                </div>
              </div>

              {simResult && (
                <div className={`rounded-lg border p-4 text-xs ${simResult.allowed ? 'border-success/40 bg-success/5' : 'border-danger/40 bg-danger/5'}`}>
                  <div className="flex items-center gap-2 font-bold">
                    {simResult.allowed ? <CheckCircle2 className="h-4 w-4 text-success" /> : <ShieldAlert className="h-4 w-4 text-danger" />}
                    Decision: {simResult.decision} {simResult.effectiveScope ? `(${simResult.effectiveScope})` : ''}
                  </div>
                  <p className="mt-1 text-text">{simResult.reason}</p>
                  {simResult.unmetConditions.length > 0 && (
                    <div className="mt-1 text-danger">Unmet: {simResult.unmetConditions.join(' • ')}</div>
                  )}
                  <div className="mt-1 text-muted">Matched Rule IDs: {simResult.matchingRuleIds.join(', ') || 'None'}</div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: Independent Review, Lifecycle & Diff History */}
          {activeTab === 'review' && (
            <div className="space-y-4">
              {selectedCustom && (
                <div className="rounded-lg border border-border bg-bg p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-text">Submit {selectedCustom.name} for Independent Review</div>
                      <div className="text-xs text-muted">Submits your current draft changes for verification by a separate Principal or Super Admin.</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {selectedCustom.status === 'ACTIVE' && (
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            try {
                              await apiFetch(`/rbac/dynamic/roles/${selectedCustom.id}/state`, {
                                method: 'POST',
                                body: JSON.stringify({ mode: 'ARCHIVE', reason: 'Archived via Role Manager' }),
                              });
                              onToast('Role archived');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Cannot archive role');
                            }
                          }}
                        >
                          <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Archive Role
                        </Button>
                      )}
                      {(selectedCustom.status === 'ARCHIVED' || selectedCustom.status === 'SUSPENDED') && (
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            await apiFetch(`/rbac/dynamic/roles/${selectedCustom.id}/state`, {
                              method: 'POST',
                              body: JSON.stringify({ mode: 'RESTORE', reason: 'Restored after review' }),
                            });
                            onToast('Role restored to ACTIVE');
                            await load();
                          }}
                        >
                          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" /> Restore
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[240px] flex-1">
                      <TextInput
                        id="rev-reason"
                        label="Reason for policy change"
                        placeholder="e.g. Enable scoped academic records for department coordinators"
                        value={submitReason}
                        onChange={(e) => setSubmitReason(e.target.value)}
                      />
                    </div>
                    <Button
                      onClick={async () => {
                        try {
                          if (dirtyDraft) await saveCustomDraft();
                          await apiFetch(`/rbac/dynamic/roles/${selectedCustom.id}/submit`, {
                            method: 'POST',
                            body: JSON.stringify({ reason: submitReason }),
                          });
                          onToast('Submitted change request for independent second-person approval');
                          setSubmitReason('');
                          await load();
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Submission failed');
                        }
                      }}
                    >
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" /> Submit Change Request
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted">
                  <History className="h-3.5 w-3.5" aria-hidden="true" /> Policy Review Queue &amp; Audit History
                </h4>
                {data.changeRequests.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-3 text-xs">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 font-semibold text-text">
                        <span>{req.changeType} (Rev {req.revision})</span>
                        <StatusBadge
                          label={req.status}
                          tone={req.status === 'APPLIED' ? 'success' : req.status === 'SUBMITTED' ? 'warning' : 'neutral'}
                        />
                      </div>
                      <p className="mt-0.5 text-muted">{req.reason}</p>
                    </div>
                    {req.status === 'SUBMITTED' && (
                      <div className="flex gap-2">
                        <Button
                          onClick={async () => {
                            try {
                              await apiFetch(`/rbac/dynamic/change-requests/${req.id}/decide`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'APPROVED', remarks: 'Approved independently' }),
                              });
                              onToast('Change request approved and policyRevision incremented');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Decision blocked');
                            }
                          }}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={async () => {
                            try {
                              await apiFetch(`/rbac/dynamic/change-requests/${req.id}/decide`, {
                                method: 'POST',
                                body: JSON.stringify({ decision: 'RETURNED', remarks: 'Clarify scope before approval' }),
                              });
                              onToast('Returned draft to submitter');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Return failed');
                            }
                          }}
                        >
                          Return
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                {data.changeRequests.length === 0 && <p className="text-xs text-muted">No policy change requests logged yet.</p>}
              </div>
            </div>
          )}
        </article>
      </div>

      {/* Create / Copy Role Modal */}
      <Modal open={createOpen} title={createForm.copyFromBuiltInRole ? 'Copy role' : 'Create Custom Role'} onClose={() => setCreateOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await apiFetch<{ role: CustomRoleItem; excludedProtectedModules: string[] }>('/rbac/dynamic/roles', {
                method: 'POST',
                body: JSON.stringify({
                  name: createForm.name,
                  purpose: createForm.purpose,
                  workspaceTemplate: createForm.workspaceTemplate,
                  ...(createForm.copyFromBuiltInRole ? { copyFromBuiltInRole: createForm.copyFromBuiltInRole } : {}),
                }),
              });
              setCreateOpen(false);
              setSelectedKind('custom');
              setSelectedId(res.role.id);
              onToast(
                res.excludedProtectedModules.length > 0
                  ? `Draft created (excluded protected modules: ${res.excludedProtectedModules.join(', ')})`
                  : `Draft role "${res.role.name}" created`,
              );
              await load();
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Could not create custom role');
            }
          }}
        >
          <TextInput
            id="cr-name"
            label="Unique Role Name"
            required
            placeholder="Department Exam Coordinator"
            value={createForm.name}
            onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
          />
          <TextInput
            id="cr-purpose"
            label="Purpose"
            placeholder="Scoped coordination within department"
            value={createForm.purpose}
            onChange={(e) => setCreateForm({ ...createForm, purpose: e.target.value })}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="cr-tpl" className="text-xs font-medium text-muted">Workspace Layout Template</label>
            <select
              id="cr-tpl"
              value={createForm.workspaceTemplate}
              onChange={(e) => setCreateForm({ ...createForm, workspaceTemplate: e.target.value })}
              className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
            >
              <option value="Academic">Academic</option>
              <option value="Admissions">Admissions</option>
              <option value="Operations">Operations</option>
              <option value="Governance">Governance</option>
            </select>
          </div>
          <div className="rounded-lg bg-bg p-3 text-xs text-muted">
            Protected system modules (W01, W02, W03, W06, W07, W12, G07) and existing staff bindings are excluded automatically. Approval by a separate reviewer is required before activation.
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit">Create Draft</Button>
          </div>
        </form>
      </Modal>

      {/* Add ABAC Condition Modal */}
      <Modal open={condOpen} title="Add a rule" onClose={() => setCondOpen(false)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            const newCond: ConditionRuleRecord = {
              moduleCode: condForm.moduleCode,
              actionKey: condForm.actionKey,
              effect: condForm.effect,
              combinator: condForm.combinator,
              predicates: [
                {
                  field: condForm.field,
                  operator: condForm.field === 'mfaVerified' ? 'TRUE' : condForm.field === 'leadAssignment' || condForm.field === 'caseAssignment' ? 'MATCHES_ACTOR' : 'EQUALS',
                  value: condForm.field === 'mfaVerified' || condForm.field === 'leadAssignment' || condForm.field === 'caseAssignment' ? true : condForm.value,
                },
              ],
            };
            setDraftConditions((prev) => [...prev, newCond]);
            setDirtyDraft(true);
            setCondOpen(false);
            onToast('Added condition to draft (click Save draft to persist)');
          }}
        >
          <div className="flex flex-col gap-1">
            <label htmlFor="cd-mod" className="text-xs font-medium text-muted">Module</label>
            <select
              id="cd-mod"
              value={condForm.moduleCode}
              onChange={(e) => setCondForm({ ...condForm, moduleCode: e.target.value })}
              className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
            >
              {Object.keys(draftGrants).map((mc) => (
                <option key={mc} value={mc}>{mc} — {data.modules.find((m) => m.code === mc)?.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="cd-field" className="text-xs font-medium text-muted">Attribute</label>
            <select
              id="cd-field"
              value={condForm.field}
              onChange={(e) => setCondForm({ ...condForm, field: e.target.value as PredicateSpec['field'] })}
              className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
            >
              <option value="departmentId">Department matches</option>
              <option value="programmeId">Programme matches</option>
              <option value="sectionId">Assigned Section matches</option>
              <option value="recordState">Record State equals</option>
              <option value="leadAssignment">Active Lead assigned to actor</option>
              <option value="mfaVerified">MFA Verified required</option>
            </select>
          </div>
          {condForm.field === 'departmentId' && (
            <div className="flex flex-col gap-1">
              <label htmlFor="cd-val" className="text-xs font-medium text-muted">Department</label>
              <select
                id="cd-val"
                value={condForm.value}
                onChange={(e) => setCondForm({ ...condForm, value: e.target.value })}
                className="rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
              >
                {data.directories.departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.code} — {d.name}</option>
                ))}
              </select>
            </div>
          )}
          {condForm.field === 'recordState' && (
            <TextInput id="cd-state" label="Allowed Record State" value={condForm.value} onChange={(e) => setCondForm({ ...condForm, value: e.target.value })} placeholder="DRAFT" />
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" type="button" onClick={() => setCondOpen(false)}>Cancel</Button>
            <Button type="submit">Add Condition</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
