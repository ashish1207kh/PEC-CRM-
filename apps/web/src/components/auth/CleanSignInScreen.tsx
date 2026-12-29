'use client';

import { CollegeBrand } from '../CollegeBrand';
import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Accessibility, ChevronDown, Eye, EyeOff, KeyRound, Lock } from 'lucide-react';
import { APP_VERSION, Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { useAccessibility } from '../a11y/AccessibilityProvider';
import { apiFetch } from '../../lib/api';
import { usePublicInstitutionProfile } from '../../lib/institution';
import { ROLE_HOME_ROUTES } from '../../registry/screens';
import { AuthUser, setCachedPortalUser } from '../portal/PortalShell';

const ENABLE_DEV_ROLE_SELECTOR = process.env.NODE_ENV === 'development' && process.env.NEXT_PUBLIC_ENABLE_ROLE_SELECTOR === 'true';

interface RoleCategoryGroup {
  id: string;
  label: string;
  roles: Role[];
}

const LOGIN_TEST_CATEGORIES: RoleCategoryGroup[] = [
  { id: 'student', label: 'Student', roles: [Role.STUDENT] },
  { id: 'faculty', label: 'Faculty', roles: [Role.FACULTY, Role.CLASS_ADVISOR] },
  { id: 'parent', label: 'Parent', roles: [Role.PARENT] },
  {
    id: 'admissions',
    label: 'Admissions & Marketing',
    roles: [Role.ADMISSION_OFFICER, Role.ADMISSION_COUNSELLOR, Role.DIGITAL_MARKETING],
  },
  { id: 'department', label: 'Department', roles: [Role.HOD, Role.PROGRAMME_COORDINATOR] },
  { id: 'examination', label: 'Examination', roles: [Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF] },
  { id: 'accounts', label: 'Accounts', roles: [Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF] },
  {
    id: 'administration',
    label: 'Administration',
    roles: [
      Role.INSTITUTION_SUPER_ADMIN,
      Role.REGISTRAR,
      Role.ADMIN_OFFICER,
      Role.LIBRARIAN,
      Role.HOSTEL_WARDEN,
      Role.TRANSPORT_MANAGER,
      Role.MESS_MANAGER,
      Role.PLACEMENT_OFFICER,
      Role.GRIEVANCE_OFFICER,
      Role.IT_ADMINISTRATOR,
      Role.ATTENDANCE_OPERATOR,
    ],
  },
  {
    id: 'management',
    label: 'Management',
    roles: [Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR, Role.PLATFORM_OWNER],
  },
];

export function CleanSignInScreen({ initialCode = 'PEC01' }: { initialCode?: string }) {
  const router = useRouter();
  const { openPanel } = useAccessibility();
  const [institutionCode, setInstitutionCode] = useState(initialCode);
  const [showCodeField, setShowCodeField] = useState(false);
  const { institution } = usePublicInstitutionProfile(institutionCode);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [rememberDevice, setRememberDevice] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [needsMfa, setNeedsMfa] = useState(false);

  // Configurable dev/test portal selector (never grants permissions on its own)
  const [showRoleSelector, setShowRoleSelector] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('student');
  const [testRole, setTestRole] = useState<Role | ''>('');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

  const currentCategoryRoles =
    LOGIN_TEST_CATEGORIES.find((c) => c.id === selectedCategory)?.roles ?? [Role.STUDENT];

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
          rememberDevice,
          ...(testRole ? { expectedRole: testRole } : {}),
          ...(totpCode.trim() ? { totpCode: totpCode.trim() } : {}),
        }),
      });
      setCachedPortalUser({ ...res.user, sub: res.user.id });

      // Multi-role accounts choose from their genuinely assigned workspaces unless testing an explicit role
      if (!testRole && res.user.availableRoles && res.user.availableRoles.length > 1) {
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
    <main className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#signin-email"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-md"
      >
        Skip to sign in
      </a>
      {/* Clean Minimal Institutional Top Bar */}
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {institutionCode.trim().toUpperCase() === 'PEC01' && (
              <img src="/pec-logo.png" alt={institution.name} className="h-9 w-auto shrink-0 object-contain" />
            )}
            <div>
              <div className="text-sm font-semibold text-text">Campusone</div>
              <div className="hidden text-xs text-muted sm:block">{institution.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/about"
              className="hidden whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text sm:inline-flex"
            >
              College Website
            </Link>
            <Link
              href="/admissions"
              className="whitespace-nowrap rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text"
            >
              Admissions Enquiry
            </Link>
            <button
              type="button"
              onClick={openPanel}
              aria-label="Accessibility settings"
              className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-bg px-2.5 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text"
            >
              <Accessibility className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              <span className="hidden sm:inline">Accessibility</span>
            </button>
            <button
              type="button"
              onClick={() => setShowCodeField(!showCodeField)}
              className="whitespace-nowrap rounded-lg border border-border bg-bg px-3 py-1.5 text-xs font-medium text-muted transition hover:border-primary hover:text-text"
            >
              Campus: <strong className="text-text">{institutionCode}</strong>
            </button>
          </div>
        </div>
      </header>

      {/* Balanced Centered Enterprise Sign-In */}
      <div className="campus-page-enter flex flex-1 items-center justify-center px-4 py-10">
        <section className="w-full max-w-[420px] space-y-5">
          <div className="rounded-xl border border-border bg-surface p-7 shadow-sm">
            <div className="mb-6">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                <CollegeBrand code={institutionCode} name={institution.name || 'Campusone'} />
              </div>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-text">{needsMfa ? 'Verify your sign-in' : 'Sign in'}</h1>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                {needsMfa ? 'Enter your app code or a recovery code.' : 'Use your college account.'}
              </p>
            </div>

            {error && (
              <div role="alert" className="mb-4 rounded-lg border border-danger/30 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {showCodeField && (
                <div>
                  <label htmlFor="signin-inst" className="block text-xs font-medium text-muted">
                    College code
                  </label>
                  <input
                    id="signin-inst"
                    required
                    value={institutionCode}
                    onChange={(e) => setInstitutionCode(e.target.value.toUpperCase())}
                    className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
                  />
                </div>
              )}

              <div>
                <label htmlFor="signin-email" className="block text-xs font-medium text-text">
                  Email or username
                </label>
                <input
                  id="signin-email"
                  type="text"
                  required
                  autoFocus={!needsMfa}
                  autoComplete="username"
                  placeholder="name@prathyusha.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-border bg-bg px-3.5 py-2.5 text-sm text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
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
                    className="w-full rounded-lg border border-border bg-bg py-2.5 pl-3.5 pr-11 text-sm text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15"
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
                    Verification code
                  </label>
                  <div className="relative mt-1">
                    <KeyRound className="absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
                    <input
                      id="signin-totp" autoComplete="one-time-code" autoFocus
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="App or recovery code"
                      className="w-full rounded-lg border border-border bg-bg py-2 pl-9 pr-3 text-sm text-text"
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
                <span>Keep me signed in for 7 days</span>
              </label>

              {/* Configurable Testing Portal Selector (Disabled cleanly via NEXT_PUBLIC_ENABLE_ROLE_SELECTOR=false in prod) */}
              {ENABLE_DEV_ROLE_SELECTOR && (
                <div className="rounded-lg border border-border bg-bg/70 p-3">
                  <button
                    type="button"
                    onClick={() => setShowRoleSelector(!showRoleSelector)}
                    className="flex w-full items-center justify-between text-xs font-medium text-muted hover:text-text"
                  >
                    <span>
                      {testRole
                        ? `Testing portal: ${ROLE_DISPLAY_NAMES[testRole]}`
                        : 'Test a role'}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform duration-150 ${showRoleSelector ? 'rotate-180' : ''}`}
                      aria-hidden="true"
                    />
                  </button>

                  {showRoleSelector && (
                    <div className="campus-panel-enter mt-3 space-y-2.5 border-t border-border pt-3">
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <label htmlFor="dev-cat" className="block text-[11px] font-medium text-muted">
                            Category
                          </label>
                          <select
                            id="dev-cat"
                            value={selectedCategory}
                            onChange={(e) => {
                              const nextCat = e.target.value;
                              setSelectedCategory(nextCat);
                              const grp = LOGIN_TEST_CATEGORIES.find((c) => c.id === nextCat);
                              setTestRole(grp?.roles[0] ?? '');
                            }}
                            className="mt-1 w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-text"
                          >
                            {LOGIN_TEST_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label htmlFor="dev-role" className="block text-[11px] font-medium text-muted">
                            Portal Role
                          </label>
                          <select
                            id="dev-role"
                            value={testRole}
                            onChange={(e) => setTestRole(e.target.value as Role | '')}
                            className="mt-1 w-full rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-text"
                          >
                            <option value="">Auto-detect from account</option>
                            {currentCategoryRoles.map((r) => (
                              <option key={r} value={r}>
                                {ROLE_DISPLAY_NAMES[r]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <p className="text-[11px] text-muted">
                        Testing helper only. Actual access is always verified by the server from your credentials.
                      </p>
                    </div>
                  )}
                </div>
              )}

              <button
                type="submit"
                aria-busy={loading} disabled={loading}
                className="flex min-h-[44px] w-full items-center justify-center rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
              >
                {loading
                  ? 'Signing in...'
                  : testRole
                    ? `Sign in to ${ROLE_DISPLAY_NAMES[testRole]}`
                    : 'Sign in'}
              </button>

              <button
                type="button"
                onClick={() => setError('Google OAuth client credentials are not yet configured by the college IT administrator. Sign in with your campus email and password.')}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-text transition hover:border-primary"
              >
                Continue with Google
              </button>
            </form>

            <div className="mt-5 flex items-center justify-between border-t border-border pt-4 text-xs text-muted">
              <span>New to Campusone?</span>
              <Link href="/activate" className="font-semibold text-primary hover:underline">
                First time? Activate your account
              </Link>
            </div>
          </div>

          <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-muted">
            <span>Campusone Enterprise ERP &bull; v{APP_VERSION}</span>
            <div className="flex items-center gap-3">
              <Link href="/welcome" className="hover:text-primary hover:underline">Welcome</Link>
              <Link href="/help" className="hover:text-primary hover:underline">Help</Link>
            </div>
          </footer>
        </section>
      </div>
    </main>
  );
}
