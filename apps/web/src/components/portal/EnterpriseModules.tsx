'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, Lock, Award, Upload, RefreshCw, Search, Eye, Pencil, Ban, CheckCircle2, Ticket } from 'lucide-react';
import { Role, ROLE_PROFILES } from '@campusone/shared-types';
import { apiFetch, exportToCsv } from '../../lib/api';
import { Button, ChartWithTable, DataTable, StatCard, StatusBadge, TextInput } from '../DesignSystemComponents';

export function RbacMatrixPanel({ onToast }: { onToast: (m: string) => void }) {
  const [data, setData] = useState<{
    roles: Array<{ id: string; code: string; name: string; isPrivileged: boolean }>;
    rolePermissions: Array<{ id: string; scope: string; role: { code: string }; permission: { moduleKey: string; action: string } }>;
    userRoles: Array<{ id: string; isDelegated: boolean; expiresAt: string | null; revokedAt: string | null; user: { fullName: string; email: string }; role: { code: string } }>;
    history: Array<{ id: string; roleCode: string; event: string; reason: string; createdAt: string }>;
  } | null>(null);
  const [users, setUsers] = useState<Array<{ id: string; fullName: string; email: string }>>([]);
  const [inspectRole, setInspectRole] = useState<Role>(Role.FACULTY);
  const [bucketFilter, setBucketFilter] = useState<'ALL' | 'VIEW' | 'EDIT' | 'APPROVE'>('ALL');
  const [delegateUserId, setDelegateUserId] = useState('');
  const [delegateRole, setDelegateRole] = useState<string>(Role.HOD);
  const [delegateReason, setDelegateReason] = useState('Acting HOD sabbatical cover');

  async function load() {
    const [m, u] = await Promise.all([
      apiFetch<NonNullable<typeof data>>('/rbac/matrix'),
      apiFetch<Array<{ id: string; fullName: string; email: string }>>('/auth/users').catch(() => []),
    ]);
    setData(m);
    setUsers(u);
    if (u[0] && !delegateUserId) setDelegateUserId(u[0].id);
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
  const [telemetry, setTelemetry] = useState<{ status: string; uptimeSeconds: number; memoryMb: number } | null>(null);
  const [titleInput, setTitleInput] = useState('');
  const [subInput, setSubInput] = useState('');

  async function load() {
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
        <div className="rounded-xl border border-border bg-surface p-5 flex flex-wrap gap-3 items-end">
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
                .filter((k) => ['title', 'author', 'isbn', 'availCopies', 'hostelBlock', 'roomNumber', 'certType', 'purpose', 'status', 'deviceCode', 'deviceType', 'location', 'category', 'description'].includes(k))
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

