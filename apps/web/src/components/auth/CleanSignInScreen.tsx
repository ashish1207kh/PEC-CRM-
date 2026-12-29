'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Accessibility, Eye, EyeOff, KeyRound, Lock, Mail, Phone } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { useAccessibility } from '../a11y/AccessibilityProvider';
import { apiFetch } from '../../lib/api';
import { usePublicInstitutionProfile } from '../../lib/institution';
import { ROLE_HOME_ROUTES } from '../../registry/screens';
import { AuthUser, setCachedPortalUser } from '../portal/PortalShell';
import { useTenantBrand } from '../TenantBrandProvider';

export function CleanSignInScreen({ initialCode = 'PEC01' }: { initialCode?: string }) {
  const router = useRouter();
  const { openPanel } = useAccessibility();
  const [institutionCode, setInstitutionCode] = useState(initialCode.trim().toUpperCase() || 'PEC01');
  const [showCodeField, setShowCodeField] = useState(false);
  const { institution } = usePublicInstitutionProfile(institutionCode);
  const { brand, cssVars } = useTenantBrand(institutionCode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const displayName = brand?.institutionName || institution.name || 'Campus Sign In';
  const welcomeMessage = brand?.welcomeMessage || institution.subtitle || 'Sign in with your institutional account.';
  const logoSrc = brand?.logoDataUrl || (institutionCode === 'PEC01' ? '/pec-logo.png' : '');
  const supportEmail = brand?.supportEmail || institution.email;
  const supportPhone = brand?.supportPhone || institution.phone;

  useEffect(() => {
    let active = true;
    apiFetch<AuthUser>('/auth/me')
      .then((me) => {
        if (!active || !me?.role) return;
        setCachedPortalUser(me);
        if (me.availableRoles && me.availableRoles.length > 1) {
          router.replace('/workspaces');
        } else {
          router.replace(ROLE_HOME_ROUTES[me.role] ?? '/student');
        }
      })
      .catch(() => {
        // Not signed in
      });
    return () => {
      active = false;
    };
  }, [router]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    const activeCode = institutionCode.trim().toUpperCase() || 'PEC01';
    try {
      const res = await apiFetch<{ user: Omit<AuthUser, 'sub'> & { id: string } }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
          institutionCode: activeCode,
          email: email.trim(),
          password,
          rememberDevice,
          ...(totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      setCachedPortalUser({ ...res.user, sub: res.user.id });
      try {
        localStorage.setItem(
          'campusone_recent_institution',
          JSON.stringify({ code: res.user.institutionCode || activeCode, name: res.user.institutionName || displayName }),
        );
      } catch {
        // Ignore storage errors
      }

      if (res.user.availableRoles && res.user.availableRoles.length > 1) {
        router.replace('/workspaces');
      } else {
        router.replace(ROLE_HOME_ROUTES[res.user.role] ?? '/student');
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in. Check your email and password.';
      if (msg.toLowerCase().includes('totp') || msg.toLowerCase().includes('mfa')) {
        setNeedsMfa(true);
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main style={cssVars as React.CSSProperties} className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#signin-email"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary px-4 py-2 text-sm font-semibold text-white"
      >
        Skip to sign in
      </a>

      {/* Institutional Header Only (Zero company sales or pricing banners) */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {logoSrc ? (
              <img src={logoSrc} alt={displayName} className="h-9 w-9 shrink-0 rounded-[8px] object-contain" />
            ) : (
              <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-white">
                {institutionCode.slice(0, 3)}
              </span>
            )}
            <div>
              <div className="text-sm font-bold text-text">{displayName}</div>
              <div className="hidden text-[11px] text-muted sm:block">Campus Code: {institutionCode}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openPanel}
              aria-label="Accessibility settings"
              className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-bg px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text"
            >
              <Accessibility className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Accessibility</span>
            </button>
            <Link
              href="/login"
              className="whitespace-nowrap rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text"
            >
              Switch Institution
            </Link>
          </div>
        </div>
      </header>

      {/* College Branded Hero Backdrop + Sign In Card */}
      <div
        className="flex flex-1 items-center justify-center px-4 py-10"
        style={
          brand?.loginBgStyle
            ? { background: brand.loginBgStyle }
            : { backgroundImage: 'linear-gradient(180deg, var(--selected) 0%, var(--bg) 220px)' }
        }
      >
        <section className="w-full max-w-[430px] space-y-5">
          <div className="rounded-[10px] border border-border bg-surface p-7 shadow-sm">
            <div className="mb-5 space-y-2 border-b border-border pb-4">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{brand?.shortName || institutionCode} Portal Sign-In</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-text">{needsMfa ? 'Verify your sign-in' : 'Sign in'}</h1>
              <p className="text-xs leading-relaxed text-muted">{welcomeMessage}</p>
            </div>

            {error && (
              <div role="alert" className="mb-4 rounded-[10px] border border-danger/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {showCodeField && (
                <div>
                  <label htmlFor="signin-inst" className="block text-xs font-medium text-muted">
                    Institution code
                  </label>
                  <input
                    id="signin-inst"
                    required
                    value={institutionCode}
                    onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text"
                  />
                </div>
              )}

              <div>
                <label htmlFor="signin-email" className="block text-xs font-medium text-text">
                  Email or institutional ID
                </label>
                <input
                  id="signin-email"
                  type="text"
                  required
                  autoFocus={!needsMfa}
                  autoComplete="username"
                  placeholder={`user@${institutionCode.toLowerCase()}.edu`}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3.5 py-2.5 text-sm text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="signin-pwd" className="block text-xs font-medium text-text">
                    Password
                  </label>
                  <Link href="/forgot-password" className="text-xs font-medium text-primary hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1">
                  <input
                    id="signin-pwd"
                    type={showPwd ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full rounded-[10px] border border-border bg-bg py-2.5 pl-3.5 pr-11 text-sm text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd(!showPwd)}
                    aria-label={showPwd ? 'Hide password' : 'Show password'}
                    className="absolute right-1.5 top-1.5 inline-flex h-8 w-8 items-center justify-center rounded-md text-muted transition hover:bg-hover hover:text-text"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {needsMfa && (
                <div>
                  <label htmlFor="signin-totp" className="block text-xs font-medium text-text">
                    Verification code (TOTP or recovery)
                  </label>
                  <div className="relative mt-1">
                    <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
                    <input
                      id="signin-totp"
                      autoComplete="one-time-code"
                      autoFocus
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="6-digit authenticator or recovery code"
                      className="w-full rounded-[10px] border border-border bg-bg py-2 pl-9 pr-3 text-sm text-text"
                    />
                  </div>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={rememberDevice}
                  onChange={(e) => setRememberDevice(e.target.checked)}
                  className="h-4 w-4 rounded border-border accent-primary"
                />
                <span>Keep me signed in on this device for 7 days</span>
              </label>

              <button
                type="submit"
                aria-busy={loading}
                disabled={loading}
                className="flex min-h-[44px] w-full items-center justify-center rounded-[10px] bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              >
                {loading ? 'Signing in...' : `Sign in to ${brand?.shortName || institutionCode}`}
              </button>

              <button
                type="button"
                onClick={() =>
                  setError(
                    'Google SSO is not enabled by this college IT office yet. Use your institutional email and password.',
                  )
                }
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-text transition hover:border-primary"
              >
                Continue with Google
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4 text-xs text-muted">
              <Link href="/activate" className="font-semibold text-primary hover:underline">
                Activate account
              </Link>
              <button
                type="button"
                onClick={() => setShowCodeField(!showCodeField)}
                className="text-muted hover:text-text hover:underline"
              >
                {showCodeField ? 'Hide code' : 'Change college code'}
              </button>
            </div>

            {(supportEmail || supportPhone) && (
              <div className="mt-4 rounded-[10px] border border-border bg-bg/70 p-3 text-[11px] text-muted space-y-1">
                <div className="font-semibold text-text">College Support Contact</div>
                {supportEmail && (
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>{supportEmail}</span>
                  </div>
                )}
                {supportPhone && (
                  <div className="flex items-center gap-1.5">
                    <Phone className="h-3 w-3 text-primary" aria-hidden="true" />
                    <span>{supportPhone}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          <footer className="flex items-center justify-between px-1 text-[11px] text-muted">
            <span>Powered by Campusone</span>
            <Link href="/help" className="hover:text-primary hover:underline">
              Help &amp; Security
            </Link>
          </footer>
        </section>
      </div>
    </main>
  );
}
