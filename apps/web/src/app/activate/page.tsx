'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck } from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';

interface VerifiedInviteInfo {
  institutionCode: string;
  institutionName: string;
  fullName: string;
  maskedEmail: string;
  assignedRoles: Role[];
  expiresAt: string;
}

export default function ActivatePage() {
  const router = useRouter();
  const [inviteToken, setInviteToken] = useState('');
  const [inviteMeta, setInviteMeta] = useState<VerifiedInviteInfo | null>(null);
  const [form, setForm] = useState({
    institutionCode: 'PEC01',
    email: 'pending@prathyusha.edu',
    activationToken: 'ACTIVATE-PEC-01',
    newPassword: '',
    dpdpConsent: true,
    isMinor: false,
    guardianName: '',
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const tok = new URLSearchParams(window.location.search).get('token');
    if (tok) {
      setInviteToken(tok);
      apiFetch<VerifiedInviteInfo>(`/identity/invitations/verify/${encodeURIComponent(tok)}`)
        .then(setInviteMeta)
        .catch((err) => setError(err instanceof Error ? err.message : 'Invitation link is invalid or expired'));
    }
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      if (inviteToken) {
        await apiFetch('/identity/invitations/accept', {
          method: 'POST',
          body: JSON.stringify({
            token: inviteToken,
            newPassword: form.newPassword,
            dpdpConsent: form.dpdpConsent,
            isMinor: form.isMinor,
            guardianName: form.guardianName || undefined,
          }),
        });
      } else {
        await apiFetch('/auth/activate', { method: 'POST', body: JSON.stringify(form) });
      }
      setMsg('Account activated cleanly! Redirecting to sign in...');
      setTimeout(
        () =>
          router.push(
            inviteToken
              ? '/login'
              : `/college/${encodeURIComponent(form.institutionCode.trim().toUpperCase())}/login`,
          ),
        1200,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md rounded-[10px] border border-border bg-surface p-8 shadow-sm">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          CampusOne Account Activation
        </div>
        <h1 className="mt-1 text-xl font-bold text-text">Activate your account</h1>
        <p className="mt-1 text-xs text-muted">
          {inviteMeta
            ? `Verified invitation for ${inviteMeta.fullName} (${inviteMeta.maskedEmail}) at ${inviteMeta.institutionName}.`
            : 'Use your invitation link or the activation code issued by your college office.'}
        </p>

        {inviteMeta && (
          <div className="mt-3 rounded-[10px] border border-border bg-bg p-3 text-xs text-text">
            <strong>Assigned Role(s):</strong>{' '}
            {inviteMeta.assignedRoles.map((r) => ROLE_DISPLAY_NAMES[r] || r).join(', ')}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-3">
          {!inviteToken && (
            <>
              <div>
                <label htmlFor="act-inst" className="block text-xs font-medium text-muted">College code</label>
                <input id="act-inst" required value={form.institutionCode} onChange={(e) => setForm({ ...form, institutionCode: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="act-email" className="block text-xs font-medium text-muted">Email</label>
                <input id="act-email" autoComplete="email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
              </div>
              <div>
                <label htmlFor="act-token" className="block text-xs font-medium text-muted">Activation code</label>
                <input id="act-token" required value={form.activationToken} onChange={(e) => setForm({ ...form, activationToken: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
              </div>
            </>
          )}
          <div>
            <label htmlFor="act-pass" className="block text-xs font-medium text-muted">
              Create password (8+ chars, uppercase, lowercase &amp; number)
            </label>
            <input id="act-pass" autoComplete="new-password" type="password" minLength={8} required value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <label className="flex items-start gap-2 text-xs text-muted">
            <input type="checkbox" checked={form.isMinor} onChange={(e) => setForm({ ...form, isMinor: e.target.checked })} className="mt-0.5" />
            <span>Student is under 18 (requires guardian verification per DPDP Rule 10)</span>
          </label>
          {form.isMinor && (
            <div>
              <label htmlFor="act-guard" className="block text-xs font-medium text-muted">Parent / Guardian Full Name</label>
              <input id="act-guard" required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
          )}
          <label className="flex items-start gap-2 text-xs text-text">
            <input type="checkbox" required checked={form.dpdpConsent} onChange={(e) => setForm({ ...form, dpdpConsent: e.target.checked })} className="mt-0.5" />
            <span>I acknowledge the DPDP privacy notice for on-campus academic processing.</span>
          </label>
          {error && <div role="alert" className="rounded-[10px] border border-danger/40 bg-danger/10 p-2 text-xs text-danger">{error}</div>}
          {msg && <div role="status" className="rounded-[10px] border border-success/40 bg-success/10 p-2 text-xs text-success">{msg}</div>}
          <button type="submit" className="w-full rounded-[10px] bg-primary py-2.5 text-sm font-medium text-white">Activate Account</button>
        </form>
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
        </div>
      </div>
    </main>
  );
}
