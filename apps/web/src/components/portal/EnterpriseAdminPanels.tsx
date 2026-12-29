'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  Bell,
  Copy,
  Database,
  Download,
  FileText,
  Image as ImageIcon,
  Lock,
  MailPlus,
  RefreshCw,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import { APP_VERSION, Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { apiFetch, exportToCsv } from '../../lib/api';
import { useAccessibility } from '../a11y/AccessibilityProvider';
import { GlobalImageCropper } from '../media/GlobalImageCropper';
import { InstitutionBrandingPanel } from './InstitutionBrandingPanel';

/* ---------------- 1. INVITATIONS ADMIN PANEL (PHASE 05) ---------------- */
export function InvitationsAdminPanel({ onToast }: { onToast: (m: string) => void }) {
  const [invites, setInvites] = useState<Array<{ id: string; fullName: string; email: string; assignedRoles: Role[]; status: string; deliveryChannel: string; expiresAt: string }>>([]);
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    mobileNumber: '',
    departmentCode: 'CSE',
    designation: '',
    role: Role.STUDENT as Role,
    deliveryChannel: 'LINK',
    expiryDays: 7,
  });
  const [bulkCsv, setBulkCsv] = useState('fullName,email,role,departmentCode,mobileNumber\n');
  const [lastLink, setLastLink] = useState<string | null>(null);

  const load = useCallback(() => {
    apiFetch<typeof invites>('/identity/invitations').then(setInvites).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submitSingle(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ invitePath: string }>('/identity/invitations', {
        method: 'POST',
        body: JSON.stringify({
          fullName: form.fullName,
          email: form.email,
          mobileNumber: form.mobileNumber || undefined,
          departmentCode: form.departmentCode || undefined,
          designation: form.designation || undefined,
          assignedRoles: [form.role],
          deliveryChannel: form.deliveryChannel,
          expiryDays: Number(form.expiryDays) || 7,
        }),
      });
      const absUrl = `${window.location.origin}${res.invitePath}`;
      setLastLink(absUrl);
      setForm({ ...form, fullName: '', email: '', mobileNumber: '', designation: '' });
      onToast('Secure single-use invitation created');
      load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invitation creation failed');
    }
  }

  async function submitBulk(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await apiFetch<{ createdCount: number; errorCount: number }>('/identity/invitations/bulk', {
        method: 'POST',
        body: JSON.stringify({ csvText: bulkCsv }),
      });
      onToast(`Bulk invitations processed: ${res.createdCount} created, ${res.errorCount} skipped`);
      load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Bulk invite failed');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={submitSingle} className="space-y-3 rounded-[10px] border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-text">
            <UserPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            Send Secure User Invitation
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="inv-name" className="block text-xs font-medium text-text">Full Name</label>
              <input id="inv-name" required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="inv-email" className="block text-xs font-medium text-text">Email</label>
              <input id="inv-email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="inv-role" className="block text-xs font-medium text-text">Assigned Role</label>
              <select id="inv-role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as Role })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm">
                {Object.values(Role).filter((r) => r !== Role.PLATFORM_OWNER).map((r) => (
                  <option key={r} value={r}>{ROLE_DISPLAY_NAMES[r] || r}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="inv-ch" className="block text-xs font-medium text-text">Delivery Channel</label>
              <select id="inv-ch" value={form.deliveryChannel} onChange={(e) => setForm({ ...form, deliveryChannel: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm">
                <option value="LINK">Copy Secure Activation Link</option>
                <option value="EMAIL">Institutional Email</option>
                <option value="SMS">SMS Alert</option>
                <option value="WHATSAPP">WhatsApp Business</option>
              </select>
            </div>
          </div>
          <button type="submit" className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
            Create &amp; Issue Invitation
          </button>

          {lastLink && (
            <div className="rounded-[10px] border border-success/40 bg-green-50 p-3 text-xs">
              <div className="font-semibold text-success">Secure Single-Use Link Ready (SHA-256 hashed in DB):</div>
              <div className="mt-1 flex items-center gap-2">
                <input readOnly value={lastLink} aria-label="Invitation URL" className="flex-1 rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs" />
                <button
                  type="button"
                  onClick={() => { void navigator.clipboard?.writeText(lastLink); onToast('Secure invitation link copied'); }}
                  className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-surface px-2.5 py-1.5 font-semibold text-text"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" /> Copy
                </button>
              </div>
            </div>
          )}
        </form>

        <form onSubmit={submitBulk} className="space-y-3 rounded-[10px] border border-border bg-surface p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-text">
            <MailPlus className="h-4 w-4 text-primary" aria-hidden="true" />
            Bulk Invite via Authorized CSV
          </div>
          <label htmlFor="inv-bulk" className="block text-xs text-muted">Format: <span className="font-mono">fullName,email,role,departmentCode,mobileNumber</span></label>
          <textarea id="inv-bulk" rows={5} value={bulkCsv} onChange={(e) => setBulkCsv(e.target.value)} className="w-full rounded-[10px] border border-border bg-bg p-3 font-mono text-xs" />
          <button type="submit" className="rounded-[10px] border border-primary bg-selected px-4 py-2 text-xs font-semibold text-primary hover:bg-primary hover:text-white">
            Process Bulk Invitations
          </button>
        </form>
      </div>

      <div className="overflow-x-auto rounded-[10px] border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-bg text-muted">
            <tr>
              <th className="px-4 py-2.5">Invitee</th>
              <th className="px-4 py-2.5">Role(s)</th>
              <th className="px-4 py-2.5">Channel</th>
              <th className="px-4 py-2.5">Status</th>
              <th className="px-4 py-2.5">Expires</th>
              <th className="px-4 py-2.5">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {invites.map((inv) => (
              <tr key={inv.id}>
                <td className="px-4 py-2.5"><div className="font-semibold text-text">{inv.fullName}</div><div className="text-muted">{inv.email}</div></td>
                <td className="px-4 py-2.5">{inv.assignedRoles.join(', ')}</td>
                <td className="px-4 py-2.5">{inv.deliveryChannel}</td>
                <td className="px-4 py-2.5"><span className="rounded-[10px] border border-border bg-bg px-2 py-0.5 font-semibold">{inv.status}</span></td>
                <td className="px-4 py-2.5">{new Date(inv.expiresAt).toLocaleDateString('en-IN')}</td>
                <td className="px-4 py-2.5">
                  <div className="flex gap-1.5">
                    {inv.status !== 'ACTIVATED' && inv.status !== 'REVOKED' && (
                      <>
                        <button type="button" onClick={() => void apiFetch(`/identity/invitations/${inv.id}/resend`, { method: 'POST' }).then(() => { onToast('Invitation re-issued'); load(); })} className="rounded-[10px] border border-border px-2 py-1 hover:bg-hover">Resend</button>
                        <button type="button" onClick={() => void apiFetch(`/identity/invitations/${inv.id}/revoke`, { method: 'POST' }).then(() => { onToast('Invitation revoked'); load(); })} className="rounded-[10px] border border-danger px-2 py-1 text-danger hover:bg-red-50">Revoke</button>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 2. COMMUNICATIONS & COST ADMIN (PHASES 08 & 09) ---------------- */
export function CommunicationsAdminPanel({ onToast }: { onToast: (m: string) => void }) {
  const [overview, setOverview] = useState<{
    monthKey: string;
    providers: Array<{ key: string; name: string; status: string; unitCostInr: number }>;
    budgets: Array<{ departmentCode: string; monthlyLimitInr: number; spentInrEst: number }>;
    logs: Array<{ id: string; category: string; channel: string; recipientMasked: string; status: string; costPaiseEst: number; provider: string; errorReason?: string | null; createdAt: string }>;
  } | null>(null);
  const [limitInr, setLimitInr] = useState('10000');

  const load = useCallback(() => {
    apiFetch<typeof overview>('/communications/admin/overview').then((res) => {
      setOverview(res);
      if (res?.budgets?.[0]) setLimitInr(String(res.budgets[0].monthlyLimitInr));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function saveBudget(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/communications/admin/budget', {
        method: 'PUT',
        body: JSON.stringify({ departmentCode: 'ALL', monthlyLimitInr: Number(limitInr) || 10000 }),
      });
      onToast('Monthly communication budget updated');
      load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save budget');
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {(overview?.providers ?? []).map((p) => (
          <div key={p.key} className="rounded-[10px] border border-border bg-surface p-4">
            <div className="text-xs font-bold text-text">{p.name}</div>
            <div className="mt-1 text-[11px] font-semibold text-primary">{p.status}</div>
            <div className="mt-1 text-[11px] text-muted">Est. Cost: ₹{p.unitCostInr}/msg</div>
          </div>
        ))}
      </div>

      <form onSubmit={saveBudget} className="flex flex-wrap items-end gap-3 rounded-[10px] border border-border bg-surface p-4">
        <div>
          <label htmlFor="comm-budget" className="block text-xs font-semibold text-text">Monthly Institutional Budget ({overview?.monthKey || 'Current'}) INR</label>
          <input id="comm-budget" type="number" min={0} value={limitInr} onChange={(e) => setLimitInr(e.target.value)} className="mt-1 w-48 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-sm" />
        </div>
        <button type="submit" className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">Update Budget Cap</button>
        <div className="ml-auto text-xs text-muted">
          Priority Route: <strong className="text-text">In-App &rarr; Push &rarr; Email &rarr; WhatsApp &rarr; SMS</strong>
        </div>
      </form>

      <div className="overflow-x-auto rounded-[10px] border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-bg text-muted">
            <tr>
              <th className="px-4 py-2">Category</th>
              <th className="px-4 py-2">Channel</th>
              <th className="px-4 py-2">Recipient</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Est. Cost</th>
              <th className="px-4 py-2">Provider / Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {(overview?.logs ?? []).map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2 font-semibold">{l.category}</td>
                <td className="px-4 py-2">{l.channel}</td>
                <td className="px-4 py-2 font-mono">{l.recipientMasked}</td>
                <td className="px-4 py-2 font-semibold">{l.status}</td>
                <td className="px-4 py-2 tabular-nums">₹{(l.costPaiseEst / 100).toFixed(2)}</td>
                <td className="px-4 py-2 text-muted">{l.errorReason || l.provider}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 3. MEDIA & CLOUDINARY STORAGE GOVERNANCE (PHASES 10-12) ---------------- */
export function MediaStorageGovernancePanel({ institutionId }: { institutionId: string }) {
  const [summary, setSummary] = useState<{
    cloudinaryStatus: string;
    mediaConversionsCount: number;
    originalImageBytes: number;
    optimizedWebpBytes: number;
    webpSavingsPct: number;
    privateVaultDocCount: number;
    privatePdfCount: number;
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof summary>('/media-docs/storage-summary').then(setSummary).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-[10px] border border-border bg-surface p-4">
          <div className="text-xs text-muted">WebP Conversions</div>
          <div className="mt-1 text-xl font-bold text-text">{summary?.mediaConversionsCount ?? 0}</div>
        </div>
        <div className="rounded-[10px] border border-border bg-surface p-4">
          <div className="text-xs text-muted">Bandwidth Saved (WebP)</div>
          <div className="mt-1 text-xl font-bold text-success">{summary?.webpSavingsPct ?? 0}%</div>
        </div>
        <div className="rounded-[10px] border border-border bg-surface p-4">
          <div className="text-xs text-muted">Private PDF Invoices</div>
          <div className="mt-1 text-xl font-bold text-primary">{summary?.privatePdfCount ?? 0}</div>
        </div>
        <div className="rounded-[10px] border border-border bg-surface p-4">
          <div className="text-xs text-muted">Cloudinary Adapter</div>
          <div className="mt-1 text-sm font-bold text-text">{summary?.cloudinaryStatus ?? 'LOCAL_VAULT_FALLBACK'}</div>
        </div>
      </div>

      <GlobalImageCropper entityType="CAMPUS_BANNER" entityId={institutionId} defaultAspect="16:9" circularPreview={false} allowCloudinary />
    </div>
  );
}

/* ---------------- 4. ENHANCED AUDIT EXPLORER (PHASE 18) ---------------- */
export function AuditExplorerPanel() {
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<Array<{ id: string; actorId?: string | null; action: string; entity: string; entityId: string; metadata?: Record<string, unknown> | null; createdAt: string }>>([]);

  const load = useCallback(() => {
    const qs = new URLSearchParams();
    if (action.trim()) qs.set('action', action.trim());
    if (entity.trim()) qs.set('entity', entity.trim());
    if (q.trim()) qs.set('q', q.trim());
    apiFetch<typeof rows>(`/system/audit-explorer?${qs.toString()}`).then(setRows).catch(() => {});
  }, [action, entity, q]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-[10px] border border-border bg-surface p-4">
        <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="Filter action (e.g. LOGIN, PDF)" aria-label="Filter by action" className="rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs" />
        <input value={entity} onChange={(e) => setEntity(e.target.value)} placeholder="Entity (e.g. PdfDocumentRecord)" aria-label="Filter by entity" className="rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs" />
        <div className="relative">
          <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-muted" aria-hidden="true" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Keyword..." aria-label="Keyword filter" className="rounded-[10px] border border-border bg-bg py-1.5 pl-8 pr-3 text-xs" />
        </div>
        <button type="button" onClick={load} className="inline-flex items-center gap-1 rounded-[10px] bg-primary px-3 py-1.5 text-xs font-semibold text-white">
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Apply
        </button>
        <button
          type="button"
          onClick={() => exportToCsv('campusone-audit-explorer.csv', rows.map((r) => ({ id: r.id, action: r.action, entity: r.entity, entityId: r.entityId, createdAt: r.createdAt })))}
          className="ml-auto inline-flex items-center gap-1 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-text"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
        </button>
      </div>

      <div className="overflow-x-auto rounded-[10px] border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-bg text-muted">
            <tr>
              <th className="px-4 py-2">Timestamp</th>
              <th className="px-4 py-2">Action</th>
              <th className="px-4 py-2">Entity</th>
              <th className="px-4 py-2">Entity ID</th>
              <th className="px-4 py-2">Sanitized Metadata</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-2 whitespace-nowrap">{new Date(r.createdAt).toLocaleString('en-IN')}</td>
                <td className="px-4 py-2 font-bold text-primary">{r.action}</td>
                <td className="px-4 py-2">{r.entity}</td>
                <td className="px-4 py-2 font-mono text-[11px]">{r.entityId}</td>
                <td className="px-4 py-2 font-mono text-[11px] text-muted">{r.metadata ? JSON.stringify(r.metadata) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ---------------- 5. CENTRALIZED SUPER ADMIN SETTINGS CENTRE (PHASE 17) ---------------- */
const SETTING_CATS = [
  { id: 'GENERAL', label: 'General & Branding', icon: Settings },
  { id: 'ACCESS', label: 'User Access & Invites', icon: UserPlus },
  { id: 'AUTH', label: 'Authentication & Google', icon: Lock },
  { id: 'COMM', label: 'Communications & Budgets', icon: Bell },
  { id: 'MEDIA', label: 'Media, WebP & Cloudinary', icon: ImageIcon },
  { id: 'DOCS', label: 'PDF Invoices & Documents', icon: FileText },
  { id: 'SECURITY', label: 'Security & Audit Logs', icon: Shield },
  { id: 'A11Y', label: 'Accessibility Defaults', icon: SlidersHorizontal },
  { id: 'SYSTEM', label: 'System & Version Info', icon: Activity },
] as const;

export function SuperAdminSettingsCentre({
  institutionId,
  onToast,
}: {
  institutionId: string;
  onToast: (m: string) => void;
}) {
  const [cat, setCat] = useState<(typeof SETTING_CATS)[number]['id']>('GENERAL');
  const { openPanel } = useAccessibility();
  const [health, setHealth] = useState<{
    version: string;
    databaseEngine: string;
    laravelCompatibilityService: string;
    activeUsers: number;
    mfaEnabledUsers: number;
    integrations: Array<{ key: string; label: string; status: string }>;
  } | null>(null);
  const [googleCfg, setGoogleCfg] = useState<{
    config: { enabled: boolean; allowedDomains: string[]; allowPersonalForParentsApplicants: boolean };
    status: string;
    redirectUri: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<typeof health>('/system/health-summary').then(setHealth).catch(() => {});
    apiFetch<typeof googleCfg>('/identity/google/config').then(setGoogleCfg).catch(() => {});
  }, []);

  async function saveGooglePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!googleCfg) return;
    try {
      await apiFetch('/identity/google/config', { method: 'PUT', body: JSON.stringify(googleCfg.config) });
      onToast('Google Sign-In domain policy saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save Google policy');
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <aside className="space-y-1 rounded-[10px] border border-border bg-surface p-3 lg:col-span-3">
        {SETTING_CATS.map((c) => {
          const Icon = c.icon;
          const active = cat === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2 text-left text-xs font-semibold ${
                active ? 'bg-primary text-white' : 'text-text hover:bg-hover'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              {c.label}
            </button>
          );
        })}
      </aside>

      <div className="space-y-4 lg:col-span-9">
        {cat === 'GENERAL' && <InstitutionBrandingPanel onToast={onToast} />}
        {cat === 'ACCESS' && <InvitationsAdminPanel onToast={onToast} />}
        {cat === 'AUTH' && googleCfg && (
          <form onSubmit={saveGooglePolicy} className="space-y-4 rounded-[10px] border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-text">Google Sign-In &amp; Authentication Policy</h2>
              <span className="rounded-[10px] border border-border bg-bg px-2.5 py-1 text-xs font-semibold">{googleCfg.status}</span>
            </div>
            <p className="text-xs text-muted">OAuth Redirect URI: <span className="font-mono text-text">{googleCfg.redirectUri}</span></p>
            <label className="flex items-center gap-2 text-xs font-medium text-text">
              <input
                type="checkbox"
                checked={googleCfg.config.enabled}
                onChange={(e) => setGoogleCfg({ ...googleCfg, config: { ...googleCfg.config, enabled: e.target.checked } })}
                className="h-4 w-4 accent-primary"
              />
              <span>Enable Continue with Google (requires institutional OIDC credentials; never auto-grants roles)</span>
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-text">
              <input
                type="checkbox"
                checked={googleCfg.config.allowPersonalForParentsApplicants}
                onChange={(e) => setGoogleCfg({ ...googleCfg, config: { ...googleCfg.config, allowPersonalForParentsApplicants: e.target.checked } })}
                className="h-4 w-4 accent-primary"
              />
              <span>Allow verified personal Gmail accounts for linked Parents and Applicants</span>
            </label>
            <div>
              <label htmlFor="g-dom" className="block text-xs font-medium text-text">Allowed Workspace Domains (comma separated)</label>
              <input
                id="g-dom"
                value={googleCfg.config.allowedDomains.join(', ')}
                onChange={(e) => setGoogleCfg({ ...googleCfg, config: { ...googleCfg.config, allowedDomains: e.target.value.split(',').map((s) => s.trim()) } })}
                className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm"
              />
            </div>
            <button type="submit" className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">Save OAuth Policy</button>
          </form>
        )}
        {cat === 'COMM' && <CommunicationsAdminPanel onToast={onToast} />}
        {cat === 'MEDIA' && <MediaStorageGovernancePanel institutionId={institutionId} />}
        {cat === 'DOCS' && (
          <div className="rounded-[10px] border border-border bg-surface p-5 text-xs text-text">
            <h2 className="text-base font-bold">Secure PDF Invoices &amp; Certificates</h2>
            <p className="mt-2 text-muted">All financial fee invoices, counter payment receipts, and certificates are generated server-side as searchable `%PDF-1.4` files stored strictly inside the tenant-isolated private vault (`Cache-Control: private, no-store`) with SHA-256 checksums and download audit trails.</p>
            <Link href="/storage" className="mt-4 inline-block rounded-[10px] bg-primary px-4 py-2 font-semibold text-white">Open Campus File Vault</Link>
          </div>
        )}
        {cat === 'SECURITY' && <AuditExplorerPanel />}
        {cat === 'A11Y' && (
          <div className="rounded-[10px] border border-border bg-surface p-5">
            <h2 className="text-base font-bold text-text">Institutional WCAG 2.2 AA Accessibility Center</h2>
            <p className="mt-1 text-xs text-muted">Configure high-contrast surfaces, larger text scale, relaxed line spacing, keyboard focus rings, and screen-reader preferences.</p>
            <button type="button" onClick={openPanel} className="mt-4 rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">Open Accessibility Panel</button>
          </div>
        )}
        {cat === 'SYSTEM' && (
          <div className="space-y-4 rounded-[10px] border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base font-bold text-text">
                <Database className="h-5 w-5 text-primary" aria-hidden="true" />
                CampusOne System Information
              </div>
              <span className="rounded-[10px] bg-selected px-3 py-1 text-xs font-bold text-primary">v{health?.version || APP_VERSION}</span>
            </div>
            <dl className="grid gap-3 text-xs sm:grid-cols-2">
              <div className="rounded-[10px] border border-border bg-bg p-3"><dt className="text-muted">Primary Database Engine</dt><dd className="font-bold text-text">{health?.databaseEngine || 'PostgreSQL 16 (FORCE RLS)'}</dd></div>
              <div className="rounded-[10px] border border-border bg-bg p-3"><dt className="text-muted">Laravel Migration Layer</dt><dd className="font-bold text-text">{health?.laravelCompatibilityService || 'services/laravel-api'}</dd></div>
              <div className="rounded-[10px] border border-border bg-bg p-3"><dt className="text-muted">Active Accounts / MFA</dt><dd className="font-bold text-text">{health?.activeUsers ?? 0} active / {health?.mfaEnabledUsers ?? 0} MFA</dd></div>
              <div className="rounded-[10px] border border-border bg-bg p-3"><dt className="text-muted">Audit &amp; Version Policy</dt><dd className="font-bold text-text">Semantic v{APP_VERSION}</dd></div>
            </dl>
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-text">External Integration Readiness</div>
              {(health?.integrations ?? []).map((i) => (
                <div key={i.key} className="flex items-center justify-between rounded-[10px] border border-border bg-bg px-3 py-2 text-xs">
                  <span className="font-medium text-text">{i.label}</span>
                  <span className="font-mono font-semibold text-primary">{i.status}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
