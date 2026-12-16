'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { DataTable, Modal, StateBanner, StatusBadge } from '../ui';

export function FoundationView({
  mode,
  onToast,
}: {
  mode: 'profile' | 'accounts' | 'super-admin';
  onToast: (msg: string) => void;
}) {
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);
  const [history, setHistory] = useState<Array<Record<string, unknown>>>([]);
  const [consents, setConsents] = useState<Array<Record<string, unknown>>>([]);
  const [users, setUsers] = useState<Array<Record<string, unknown>>>([]);
  const [resets, setResets] = useState<Array<Record<string, unknown>>>([]);
  const [institutions, setInstitutions] = useState<Array<Record<string, unknown>>>([]);
  const [modules, setModules] = useState<Array<{ id: string; moduleKey: string; enabled: boolean }>>([]);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [newUser, setNewUser] = useState({ email: '', fullName: '', role: 'FACULTY' });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      if (mode === 'profile') {
        const [s, h, c] = await Promise.all([
          apiFetch<Array<Record<string, unknown>>>('/auth/sessions'),
          apiFetch<Array<Record<string, unknown>>>('/auth/login-history'),
          apiFetch<Array<Record<string, unknown>>>('/auth/privacy/consents'),
        ]);
        setSessions(s);
        setHistory(h);
        setConsents(c);
      } else if (mode === 'accounts') {
        const [u, r] = await Promise.all([
          apiFetch<Array<Record<string, unknown>>>('/auth/users'),
          apiFetch<Array<Record<string, unknown>>>('/auth/reset-requests'),
        ]);
        setUsers(u);
        setResets(r);
      } else {
        const [inst, mods] = await Promise.all([
          apiFetch<Array<Record<string, unknown>>>('/auth/super-admin/institutions'),
          apiFetch<Array<{ id: string; moduleKey: string; enabled: boolean }>>('/auth/super-admin/modules'),
        ]);
        setInstitutions(inst);
        setModules(mods);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Could not load account security details.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [mode]);

  if (loading) return <StateBanner state="loading" title="Loading..." />;
  if (loadError) return <StateBanner state="error" title="Could not load settings" message={loadError} />;

  if (mode === 'profile') {
    return (
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/auth/change-password', { method: 'POST', body: JSON.stringify(pwdForm) });
                setPwdForm({ currentPassword: '', newPassword: '' });
                onToast('Password changed');
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Password change failed');
              }
            }}
            className="space-y-3 rounded-lg border border-border bg-surface p-5"
          >
            <h2 className="text-base font-semibold">Change Password</h2>
            <input type="password" required placeholder="Current password" value={pwdForm.currentPassword} onChange={(e) => setPwdForm({ ...pwdForm, currentPassword: e.target.value })} className="w-full rounded border border-border bg-bg px-3 py-2 text-sm" />
            <input type="password" required minLength={8} placeholder="New password (8+ chars, upper/lower/number)" value={pwdForm.newPassword} onChange={(e) => setPwdForm({ ...pwdForm, newPassword: e.target.value })} className="w-full rounded border border-border bg-bg px-3 py-2 text-sm" />
            <button type="submit" className="rounded bg-primary px-4 py-2 text-xs font-medium text-white">Update Password</button>
          </form>

          <div className="space-y-3 rounded-lg border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold">TOTP MFA & Recovery Codes</h2>
                <p className="text-xs text-muted">Generates single-use recovery codes on activation.</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  try {
                    setMfaSetup(await apiFetch('/auth/mfa/setup', { method: 'POST' }));
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'MFA setup failed');
                  }
                }}
                className="inline-flex items-center gap-1 rounded bg-primary px-3 py-2 text-xs font-medium text-white"
              >
                <ShieldCheck className="h-4 w-4" /> Setup TOTP
              </button>
            </div>
            {mfaSetup && (
              <div className="space-y-2 rounded border border-border bg-bg p-3 text-xs">
                <div><strong>Secret:</strong> <code>{mfaSetup.secret}</code></div>
                <div className="flex gap-2">
                  <input placeholder="6-digit code" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="rounded border border-border bg-surface px-3 py-1.5" />
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await apiFetch<{ recoveryCodes: string[] }>('/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ code: mfaCode }) });
                        setRecoveryCodes(res.recoveryCodes);
                        setMfaSetup(null);
                        setMfaCode('');
                        onToast('MFA enabled! Save your recovery codes.');
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Invalid TOTP code');
                      }
                    }}
                    className="rounded bg-accent px-3 py-1.5 font-medium text-white"
                  >
                    Verify
                  </button>
                </div>
              </div>
            )}
            {recoveryCodes && (
              <div className="rounded border border-warning bg-warning/10 p-3 font-mono text-xs">
                <strong>Save Recovery Codes:</strong> {recoveryCodes.join(', ')}
              </div>
            )}
          </div>
        </div>

        <DataTable
          rows={sessions}
          columns={[
            { key: 'id', label: 'Session ID' },
            { key: 'ipAddress', label: 'IP' },
            { key: 'createdAt', label: 'Started' },
            {
              key: 'revoke',
              label: 'Action',
              render: (r) => (
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch(`/auth/sessions/${String(r.id)}/revoke`, { method: 'POST' });
                    onToast('Session revoked');
                    await load();
                  }}
                  className="rounded border border-danger px-2 py-1 text-xs text-danger"
                >
                  Revoke
                </button>
              ),
            },
          ]}
        />

        <div className="grid gap-4 md:grid-cols-2">
          <DataTable rows={history} columns={[{ key: 'success', label: 'Success' }, { key: 'ipAddress', label: 'IP' }, { key: 'createdAt', label: 'Time' }]} />
          <DataTable rows={consents} columns={[{ key: 'purpose', label: 'DPDP Purpose' }, { key: 'isMinor', label: 'Minor' }, { key: 'createdAt', label: 'Logged' }]} />
        </div>
      </div>
    );
  }

  if (mode === 'accounts') {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">User Accounts ({users.length}) & Reset Requests ({resets.length})</h2>
          <button type="button" onClick={() => setCreateUserOpen(true)} className="rounded bg-primary px-4 py-2 text-xs font-medium text-white">
            + Create User (With Activation Token)
          </button>
        </div>
        <DataTable
          rows={users}
          exportName="users.csv"
          columns={[
            { key: 'fullName', label: 'Name' },
            { key: 'email', label: 'Email' },
            { key: 'role', label: 'Primary Role' },
            { key: 'isActive', label: 'Active', render: (r) => <StatusBadge label={r.isActive ? 'Active' : 'Pending'} tone={r.isActive ? 'success' : 'warning'} /> },
            {
              key: 'reset',
              label: 'Actions',
              render: (r) => (
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await apiFetch<{ temporaryPassword?: string }>(`/auth/users/${String(r.id)}/reset-password`, { method: 'POST', body: JSON.stringify({}) });
                        onToast(res.temporaryPassword ? `Temporary password set: ${res.temporaryPassword}` : 'Temporary password updated');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Password reset failed');
                      }
                    }}
                    className="rounded border border-border px-2.5 py-1 text-xs"
                  >
                    Reset Password
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiFetch(`/auth/users/${String(r.id)}/status`, {
                          method: 'PATCH',
                          body: JSON.stringify({ isActive: !r.isActive }),
                        });
                        onToast(r.isActive ? 'Account deactivated' : 'Account activated');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Could not change status');
                      }
                    }}
                    className="rounded border border-border px-2.5 py-1 text-xs text-primary"
                  >
                    {r.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              ),
            },
          ]}
        />
        <DataTable rows={resets} columns={[{ key: 'email', label: 'Requested Email' }, { key: 'reason', label: 'Note' }, { key: 'status', label: 'Status' }]} />
        <Modal open={createUserOpen} title="Create User Account" onClose={() => setCreateUserOpen(false)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const created = await apiFetch<{ activationToken: string }>('/auth/users', { method: 'POST', body: JSON.stringify(newUser) });
                onToast(`User created! Activation Token: ${created.activationToken}`);
                setNewUser({ email: '', fullName: '', role: 'FACULTY' });
                setCreateUserOpen(false);
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Could not create user');
              }
            }}
            className="space-y-3"
          >
            <input required placeholder="Full Name" value={newUser.fullName} onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })} className="w-full rounded border border-border bg-bg px-3 py-2 text-sm" />
            <input type="email" required placeholder="Email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} className="w-full rounded border border-border bg-bg px-3 py-2 text-sm" />
            <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value })} className="w-full rounded border border-border bg-bg px-3 py-2 text-sm">
              <option value="FACULTY">Faculty</option>
              <option value="STUDENT">Student</option>
              <option value="PARENT">Parent / Guardian</option>
              <option value="HOD">HOD</option>
              <option value="ADMISSION_OFFICER">Admission Officer</option>
              <option value="ACCOUNTS_STAFF">Accounts Staff</option>
              <option value="EXAM_CELL_STAFF">Exam Cell Staff</option>
              <option value="LIBRARIAN">Librarian</option>
            </select>
            <button type="submit" className="w-full rounded bg-primary py-2 text-sm font-medium text-white">Create Pending Account</button>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold">Module Pilot Switches</h2>
        <div className="mt-3 space-y-2">
          {modules.map((m) => (
            <label key={m.id} className="flex items-center justify-between rounded border border-border bg-bg p-3 text-sm">
              <span className="font-medium">{m.moduleKey}</span>
              <input
                type="checkbox"
                checked={m.enabled}
                onChange={async (e) => {
                  await apiFetch('/auth/super-admin/modules', { method: 'POST', body: JSON.stringify({ moduleKey: m.moduleKey, enabled: e.target.checked }) });
                  onToast(`${m.moduleKey} updated`);
                  await load();
                }}
              />
            </label>
          ))}
        </div>
      </div>
      <DataTable rows={institutions} columns={[{ key: 'code', label: 'Code' }, { key: 'name', label: 'Institution' }, { key: 'isActive', label: 'Active' }]} />
    </div>
  );
}
