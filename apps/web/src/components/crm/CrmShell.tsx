'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Building2, LogOut, Menu, X } from 'lucide-react';
import { ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { canRoleOpenApplication } from '@campusone/permissions';
import { CRM_NAVIGATION_BLUEPRINT } from '@campusone/ui';
import { apiFetch } from '../../lib/api';
import { AuthUser, PortalContext, setCachedPortalUser } from '../portal/PortalShell';
import { usePublicInstitutionProfile } from '../../lib/institution';
import { useTenantBrand } from '../TenantBrandProvider';
import { AppSwitcher } from '../AppSwitcher';
import { BetaFeedbackWidget } from '../BetaFeedbackWidget';

export function CrmShell({
  institutionCode,
  children,
}: {
  institutionCode?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/crm';
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  const effectiveCode = (institutionCode || user?.institutionCode || '').trim().toUpperCase();
  const { brand, cssVars } = useTenantBrand(effectiveCode);
  const liveInstitution = usePublicInstitutionProfile(effectiveCode || 'PEC01');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  function toast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }

  useEffect(() => {
    let active = true;
    apiFetch<AuthUser>('/auth/me', { cache: 'no-store' })
      .then((me) => {
        if (!active) return;
        setCachedPortalUser(me);
        setUser(me);
        setLoading(false);
      })
      .catch(() => {
        if (active) router.replace(institutionCode ? `/college/${institutionCode.toUpperCase()}/login` : '/login');
      });
    return () => {
      active = false;
    };
  }, [router, institutionCode]);

  async function signOut() {
    setCachedPortalUser(null);
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace(effectiveCode ? `/college/${effectiveCode}/login` : '/login');
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg text-sm text-muted">
        Loading Admissions CRM Workspace...
      </div>
    );
  }

  if (!canRoleOpenApplication(user.role, 'CRM', user.availableRoles)) {
    return (
      <main style={cssVars as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
        <div className="max-w-md rounded-[10px] border border-border bg-surface p-8 space-y-3">
          <h1 className="text-lg font-bold text-text">403 — Admissions CRM Access Restricted</h1>
          <p className="text-xs text-muted">
            Your active role ({ROLE_DISPLAY_NAMES[user.role]}) does not have permission to open the Admissions CRM workspace.
          </p>
          <Link href={`/college/${effectiveCode}/erp`} className="inline-block rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
            Return to College ERP
          </Link>
        </div>
      </main>
    );
  }

  if (institutionCode && user.institutionCode && institutionCode.toUpperCase() !== user.institutionCode.toUpperCase()) {
    return (
      <main style={cssVars as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
        <div className="max-w-md rounded-[10px] border border-border bg-surface p-8 space-y-3">
          <h1 className="text-lg font-bold text-text">403 — Institution Isolation Enforced</h1>
          <p className="text-xs text-muted">
            Authenticated to <strong>{user.institutionCode}</strong>; cross-college CRM access is blocked.
          </p>
          <Link href={`/college/${user.institutionCode}/crm`} className="inline-block rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
            Go to {user.institutionCode} CRM
          </Link>
        </div>
      </main>
    );
  }

  const prefix = effectiveCode ? `/college/${effectiveCode}` : '';
  const mapHref = (href: string) => (prefix ? `${prefix}${href}` : href);
  const instName = brand?.institutionName || user.institutionName || 'Admissions CRM';
  const logoSrc = brand?.logoDataUrl || (effectiveCode === 'PEC01' ? '/pec-logo.png' : '');

  return (
    <div style={cssVars as React.CSSProperties} className="flex min-h-screen bg-bg text-text">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface md:flex md:flex-col">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
          {logoSrc ? (
            <img src={logoSrc} alt={instName} className="h-9 w-9 shrink-0 rounded-[8px] object-contain" />
          ) : (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-white">
              <Building2 className="h-4 w-4" />
            </span>
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-text">{brand?.shortName || effectiveCode} CRM</div>
            <div className="truncate text-[11px] text-muted">Admissions &amp; Growth</div>
          </div>
        </div>

        <nav aria-label="CRM navigation" className="flex-1 space-y-1 overflow-y-auto p-3 text-xs">
          {CRM_NAVIGATION_BLUEPRINT.map((item) => {
            const target = mapHref(item.href);
            const active = pathname === target || (item.href !== '/crm' && pathname.startsWith(target));
            return (
              <Link
                key={item.id}
                href={target}
                className={`block rounded-[10px] px-3 py-2 font-medium transition ${
                  active ? 'bg-primary text-white' : 'text-muted hover:bg-hover hover:text-text'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-border p-3 text-[11px] text-muted">
          Powered by Campusone CRM
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle CRM menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="truncate text-sm font-bold text-text">{instName} · Admissions CRM</div>
          </div>

          <div className="flex items-center gap-2">
            <AppSwitcher institutionCode={effectiveCode} currentApp="CRM" />
            <Link
              href="/profile"
              className="hidden rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-text sm:inline-flex"
            >
              {user.fullName}
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="inline-flex h-9 items-center gap-1 rounded-[10px] border border-border bg-surface px-2.5 text-xs font-semibold text-danger hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </header>

        {mobileOpen && (
          <div className="border-b border-border bg-surface p-3 md:hidden">
            <div className="grid grid-cols-2 gap-1 text-xs">
              {CRM_NAVIGATION_BLUEPRINT.map((item) => (
                <Link
                  key={item.id}
                  href={mapHref(item.href)}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[8px] px-3 py-2 font-medium text-text hover:bg-hover"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6 pb-20 md:pb-8">
          <PortalContext.Provider
            value={{
              user,
              role: user.role,
              toast,
              institutionProfile: liveInstitution,
              reloadInstitution: liveInstitution.reload,
            }}
          >
            {children}
          </PortalContext.Provider>
        </main>
        {toastMsg && (
          <div className="fixed bottom-4 right-4 z-50 rounded-[10px] border border-border bg-text px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
            {toastMsg}
          </div>
        )}
      </div>

      <BetaFeedbackWidget surface="CRM" institutionCode={effectiveCode} actorRole={user.role} />
    </div>
  );
}
