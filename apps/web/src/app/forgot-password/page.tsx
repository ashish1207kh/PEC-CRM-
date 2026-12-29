'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { KeyRound } from 'lucide-react';
import { apiFetch } from '../../lib/api';

export default function ForgotPasswordPage() {
  const [mode, setMode] = useState<'token' | 'office'>('token');
  const [institutionCode, setInstitutionCode] = useState('PEC01');
  const [identifier, setIdentifier] = useState('');
  const [channel, setChannel] = useState<'EMAIL' | 'SMS'>('EMAIL');
  const [step, setStep] = useState<'request' | 'reset' | 'done'>('request');
  const [token, setToken] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [officeNote, setOfficeNote] = useState('');
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function requestTokenReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMsg(null);
    try {
      const res = await apiFetch<{ message: string }>('/identity/recovery/request', {
        method: 'POST',
        body: JSON.stringify({ institutionCode, identifier, channel }),
      });
      setMsg(res.message);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request password recovery');
    }
  }

  async function submitNewPassword(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Password and confirmation do not match.');
      return;
    }
    try {
      await apiFetch('/identity/recovery/reset', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword, otpCode: otpCode.trim() || undefined }),
      });
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset verification failed');
    }
  }

  async function requestOfficeReset(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ institutionCode, email: identifier, reason: officeNote }) });
      setStep('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit office request');
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-bg p-4">
      <div className="w-full max-w-md rounded-[10px] border border-border bg-surface p-8 shadow-sm">
        <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
          <KeyRound className="h-4 w-4" aria-hidden="true" />
          Account Recovery
        </div>
        <h1 className="mt-1 text-xl font-bold text-text">Reset your password</h1>

        <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-[10px] border border-border bg-bg p-1 text-xs">
          <button type="button" onClick={() => { setMode('token'); setStep('request'); setError(null); }} className={`rounded-[10px] py-1.5 font-semibold ${mode === 'token' ? 'bg-primary text-white' : 'text-muted'}`}>
            Recovery Link / OTP
          </button>
          <button type="button" onClick={() => { setMode('office'); setStep('request'); setError(null); }} className={`rounded-[10px] py-1.5 font-semibold ${mode === 'office' ? 'bg-primary text-white' : 'text-muted'}`}>
            IT Office Assisted
          </button>
        </div>

        {step === 'done' ? (
          <div role="status" className="mt-6 rounded-[10px] border border-success/40 bg-success/10 p-4 text-sm text-success">
            {mode === 'token'
              ? 'Password updated cleanly. All prior sessions were revoked for security. You may now sign in.'
              : 'IT / Admin recovery request logged. Present your college ID at the campus IT helpdesk.'}
          </div>
        ) : mode === 'token' && step === 'request' ? (
          <form onSubmit={requestTokenReset} className="mt-5 space-y-3">
            <div>
              <label htmlFor="fp-inst" className="block text-xs font-medium text-muted">College code</label>
              <input id="fp-inst" required value={institutionCode} onChange={(e) => setInstitutionCode(e.target.value)} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-id" className="block text-xs font-medium text-muted">Registered Email or Mobile</label>
              <input id="fp-id" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="name@prathyusha.edu" className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-ch" className="block text-xs font-medium text-muted">Delivery channel</label>
              <select id="fp-ch" value={channel} onChange={(e) => setChannel(e.target.value as 'EMAIL' | 'SMS')} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm">
                <option value="EMAIL">Institutional Email</option>
                <option value="SMS">SMS OTP (Where Configured)</option>
              </select>
            </div>
            {error && <div role="alert" className="text-xs text-danger">{error}</div>}
            <button type="submit" className="w-full rounded-[10px] bg-primary py-2.5 text-sm font-medium text-white">Send Recovery Verification</button>
          </form>
        ) : mode === 'token' && step === 'reset' ? (
          <form onSubmit={submitNewPassword} className="mt-5 space-y-3">
            {msg && <div role="status" className="rounded-[10px] border border-border bg-bg p-2.5 text-xs text-text">{msg}</div>}
            <div>
              <label htmlFor="fp-tok" className="block text-xs font-medium text-muted">Recovery Token</label>
              <input id="fp-tok" required value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste single-use token" className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-otp" className="block text-xs font-medium text-muted">6-Digit OTP (Mandatory if MFA is enabled)</label>
              <input id="fp-otp" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} placeholder="Optional unless MFA enabled" className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-np" className="block text-xs font-medium text-muted">New Password</label>
              <input id="fp-np" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fp-cp" className="block text-xs font-medium text-muted">Confirm New Password</label>
              <input id="fp-cp" type="password" required minLength={8} value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            {error && <div role="alert" className="text-xs text-danger">{error}</div>}
            <button type="submit" className="w-full rounded-[10px] bg-primary py-2.5 text-sm font-medium text-white">Complete Password Reset</button>
          </form>
        ) : (
          <form onSubmit={requestOfficeReset} className="mt-5 space-y-3">
            <div>
              <label htmlFor="fpo-email" className="block text-xs font-medium text-muted">College Email</label>
              <input id="fpo-email" type="email" required value={identifier} onChange={(e) => setIdentifier(e.target.value)} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label htmlFor="fpo-reason" className="block text-xs font-medium text-muted">Note (Register No / Dept)</label>
              <input id="fpo-reason" value={officeNote} onChange={(e) => setOfficeNote(e.target.value)} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            {error && <div role="alert" className="text-xs text-danger">{error}</div>}
            <button type="submit" className="w-full rounded-[10px] bg-primary py-2.5 text-sm font-medium text-white">Submit Request to Admin</button>
          </form>
        )}

        <div className="mt-4 text-center text-xs">
          <Link href="/login" className="text-primary hover:underline">Back to sign in</Link>
        </div>
      </div>
    </main>
  );
}
