'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch } from '../../lib/api';

export default function ActivatePage() {
  const router = useRouter();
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

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      await apiFetch('/auth/activate', { method: 'POST', body: JSON.stringify(form) });
      setMsg('Account activated! Redirecting to login...');
      setTimeout(() => router.push('/login'), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Activation failed');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-8">
        <h1 className="text-xl font-semibold text-text">Activate your account</h1>
        <p className="mt-1 text-xs text-muted">Use the code from your college office.</p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-3">
          <div>
            <label htmlFor="act-inst" className="block text-xs font-medium text-muted">College code</label>
            <input id="act-inst" required value={form.institutionCode} onChange={(e) => setForm({ ...form, institutionCode: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="act-email" className="block text-xs font-medium text-muted">Email</label>
            <input id="act-email" autoComplete="email" type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="act-token" className="block text-xs font-medium text-muted">Activation code</label>
            <input id="act-token" required value={form.activationToken} onChange={(e) => setForm({ ...form, activationToken: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <div>
            <label htmlFor="act-pass" className="block text-xs font-medium text-muted">New password (at least 8 characters)</label>
            <input id="act-pass" autoComplete="new-password" type="password" minLength={8} required value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <label className="flex items-start gap-2 text-xs text-muted">
            <input type="checkbox" checked={form.isMinor} onChange={(e) => setForm({ ...form, isMinor: e.target.checked })} className="mt-0.5" />
            <span>Student is under 18 (requires guardian verification per DPDP Rule 10)</span>
          </label>
          {form.isMinor && (
            <div>
              <label htmlFor="act-guard" className="block text-xs font-medium text-muted">Parent / Guardian Full Name</label>
              <input id="act-guard" required value={form.guardianName} onChange={(e) => setForm({ ...form, guardianName: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
          )}
          <label className="flex items-start gap-2 text-xs text-text">
            <input type="checkbox" required checked={form.dpdpConsent} onChange={(e) => setForm({ ...form, dpdpConsent: e.target.checked })} className="mt-0.5" />
            <span>I acknowledge the DPDP privacy notice for on-campus academic processing.</span>
          </label>
          {error && <div role="alert" className="rounded border border-danger/40 bg-danger/10 p-2 text-xs text-danger">{error}</div>}
          {msg && <div role="status" className="rounded border border-success/40 bg-success/10 p-2 text-xs text-success">{msg}</div>}
          <button type="submit" className="w-full rounded-md bg-primary py-2.5 text-sm font-medium text-white">Activate Account</button>
        </form>
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
        </div>
      </div>
    </main>
  );
}
