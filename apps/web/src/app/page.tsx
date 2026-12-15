'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../lib/api';
import { usePublicInstitutionProfile } from '../lib/institution';
import { ROLE_HOME_ROUTES } from '../registry/screens';
import { AuthUser, setCachedPortalUser } from '../components/portal/PortalShell';

export default function UnifiedLoginPage() {
  const router = useRouter();
  const [institutionCode, setInstitutionCode] = useState('PEC01');
  const [showCodeField, setShowCodeField] = useState(false);
  const { institution } = usePublicInstitutionProfile(institutionCode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<AuthUser>('/auth/me')
      .then((me) => {
        if (active && me?.role) {
          setCachedPortalUser(me);
          router.replace(ROLE_HOME_ROUTES[me.role] ?? '/student');
        }
      })
      .catch(() => {
        // Not signed in yet
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: Omit<AuthUser, 'sub'> & { id: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          institutionCode: institutionCode.trim() || 'PEC01',
          email: email.trim(),
          password,
          ...(totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      setCachedPortalUser({ ...res.user, sub: res.user.id });
      const target = ROLE_HOME_ROUTES[res.user.role] ?? '/student';
      router.replace(target);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed';
      if (msg.toLowerCase().includes('totp')) setNeedsMfa(true);
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <img
              src="/pec-logo.png"
              alt={institution.name}
              className="h-10 w-auto object-contain"
            />
            <div>
              <div className="text-sm font-bold text-text">{institution.name}</div>
              <div className="text-xs text-muted">
                CampusOne{institution.tneaCode ? ` • TNEA Code ${institution.tneaCode}` : ''}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowCodeField(!showCodeField)}
            className="rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-muted hover:border-primary hover:text-text"
          >
            Code: <strong className="text-text">{institutionCode}</strong>
          </button>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-10">
        <section className="w-full max-w-md rounded-xl border border-border bg-surface p-7 shadow-sm">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              CampusOne Sign In
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-text">Welcome back</h1>
            <p className="mt-1 text-xs text-muted">
              Enter your campus credentials to open your portal automatically.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="mb-4 rounded-lg border border-danger/30 bg-red-50 px-3.5 py-2.5 text-xs text-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {showCodeField && (
              <div>
                <label htmlFor="inst" className="block text-xs font-semibold text-muted">
                  Institution Code
                </label>
                <input
                  id="inst"
                  required
                  value={institutionCode}
                  onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
                />
              </div>
            )}

            <div>
              <label htmlFor="email" className="block text-xs font-semibold text-muted">
                Username or Campus Email
              </label>
              <input
                id="email"
                type="text"
                required
                autoFocus
                placeholder="e.g. student or student@prathyusha.edu"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2.5 text-sm text-text"
              />
            </div>

            <div>
              <label htmlFor="pwd" className="block text-xs font-semibold text-muted">
                Password
              </label>
              <div className="relative mt-1">
                <input
                  id="pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-border bg-bg px-3 py-2.5 pr-10 text-sm text-text"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  aria-label={showPwd ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-2.5 text-muted hover:text-text"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {needsMfa && (
              <div>
                <label htmlFor="totp" className="block text-xs font-semibold text-muted">
                  6-Digit Authenticator Code
                </label>
                <input
                  id="totp"
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-primary py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-border pt-4 text-xs">
            <Link href="/activate" className="font-medium text-primary hover:underline">
              First-time activation
            </Link>
            <Link href="/forgot-password" className="font-medium text-muted hover:text-text hover:underline">
              Forgot password?
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
