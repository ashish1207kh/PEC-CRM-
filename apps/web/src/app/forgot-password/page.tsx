'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { apiFetch } from '../../lib/api';

export default function ForgotPasswordPage() {
  const [institutionCode, setInstitutionCode] = useState('PEC01');
  const [email, setEmail] = useState('');
  const [reason, setReason] = useState('');
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ institutionCode, email, reason }) });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md rounded-lg border border-border bg-surface p-8">
        <h1 className="text-xl font-semibold text-text">Request Password Reset</h1>
        <p className="mt-1 text-xs text-muted">
          Because CampusOne runs offline without external email/SMS, your College Admin fulfills password reset requests.
        </p>
        {done ? (
          <div role="status" className="mt-6 rounded border border-success/40 bg-success/10 p-4 text-sm text-success">
            Reset request logged! Contact the College Admin office with your campus ID card to receive a temporary password.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <div>
              <label htmlFor="fp-inst" className="block text-xs font-medium text-muted">Institution Code</label>
              <input id="fp-inst" required value={institutionCode} onChange={(e) => setInstitutionCode(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-email" className="block text-xs font-medium text-muted">Campus Email</label>
              <input id="fp-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-reason" className="block text-xs font-medium text-muted">Note (Register No / Dept)</label>
              <input id="fp-reason" value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            {error && <div role="alert" className="text-xs text-danger">{error}</div>}
            <button type="submit" className="w-full rounded-md bg-primary py-2.5 text-sm font-medium text-white">Submit Request to Admin</button>
          </form>
        )}
        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="text-primary hover:underline">Back to Sign in</Link>
        </div>
      </div>
    </main>
  );
}
