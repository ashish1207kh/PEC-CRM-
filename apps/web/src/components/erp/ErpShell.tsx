'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Bell, LogOut, Menu, X } from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { canRoleOpenApplication } from '@campusone/permissions';
import { ERP_NAVIGATION_BLUEPRINT } from '@campusone/ui';
import { apiFetch } from '../../lib/api';
import { AuthUser, PortalContext, setCachedPortalUser } from '../portal/PortalShell';
import { usePublicInstitutionProfile } from '../../lib/institution';
import { useTenantBrand } from '../TenantBrandProvider';
import { AppSwitcher } from '../AppSwitcher';
import { BetaFeedbackWidget } from '../BetaFeedbackWidget';

const ROLE_ERP_ALLOWED_IDS: Record<Role, Set<string>> = {
  [Role.STUDENT]: new Set(['erp-dashboard', 'erp-academics', 'erp-timetable', 'erp-attendance', 'erp-results', 'erp-finance', 'erp-library', 'erp-hostel', 'erp-transport', 'erp-mess', 'erp-placement', 'erp-grievances', 'erp-notifications']),
  [Role.PARENT]: new Set(['erp-dashboard', 'erp-attendance', 'erp-results', 'erp-finance', 'erp-notifications']),
  [Role.FACULTY]: new Set(['erp-dashboard', 'erp-academics', 'erp-students', 'erp-timetable', 'erp-attendance', 'erp-examinations', 'erp-results', 'erp-notifications']),
  [Role.CLASS_ADVISOR]: new Set(['erp-dashboard', 'erp-academics', 'erp-students', 'erp-parents', 'erp-timetable', 'erp-attendance', 'erp-results', 'erp-grievances', 'erp-notifications']),
  [Role.HOD]: new Set(['erp-dashboard', 'erp-academics', 'erp-students', 'erp-faculty', 'erp-departments', 'erp-timetable', 'erp-attendance', 'erp-examinations', 'erp-results', 'erp-reports', 'erp-notifications']),
  [Role.PROGRAMME_COORDINATOR]: new Set(['erp-dashboard', 'erp-academics', 'erp-departments', 'erp-timetable', 'erp-reports', 'erp-notifications']),
  [Role.EXAM_CONTROLLER]: new Set(['erp-dashboard', 'erp-academics', 'erp-students', 'erp-examinations', 'erp-results', 'erp-documents', 'erp-reports', 'erp-notifications']),
  [Role.EXAM_CELL_STAFF]: new Set(['erp-dashboard', 'erp-examinations', 'erp-results', 'erp-documents', 'erp-notifications']),
  [Role.ACCOUNTS_MANAGER]: new Set(['erp-dashboard', 'erp-students', 'erp-finance', 'erp-reports', 'erp-notifications']),
  [Role.ACCOUNTS_STAFF]: new Set(['erp-dashboard', 'erp-students', 'erp-finance', 'erp-notifications']),
  [Role.LIBRARIAN]: new Set(['erp-dashboard', 'erp-students', 'erp-library', 'erp-notifications']),
  [Role.HOSTEL_WARDEN]: new Set(['erp-dashboard', 'erp-students', 'erp-hostel', 'erp-grievances', 'erp-notifications']),
  [Role.TRANSPORT_MANAGER]: new Set(['erp-dashboard', 'erp-students', 'erp-transport', 'erp-notifications']),
  [Role.MESS_MANAGER]: new Set(['erp-dashboard', 'erp-mess', 'erp-notifications']),
  [Role.PLACEMENT_OFFICER]: new Set(['erp-dashboard', 'erp-students', 'erp-placement', 'erp-reports', 'erp-notifications']),
  [Role.GRIEVANCE_OFFICER]: new Set(['erp-dashboard', 'erp-grievances', 'erp-notifications']),
  [Role.ATTENDANCE_OPERATOR]: new Set(['erp-dashboard', 'erp-attendance', 'erp-notifications']),
  [Role.IT_ADMINISTRATOR]: new Set(['erp-dashboard', 'erp-attendance', 'erp-documents', 'erp-settings', 'erp-notifications']),
  [Role.INTERNAL_AUDITOR]: new Set(['erp-dashboard', 'erp-academics', 'erp-students', 'erp-attendance', 'erp-examinations', 'erp-results', 'erp-finance', 'erp-reports']),
  [Role.INSTITUTION_SUPER_ADMIN]: new Set(ERP_NAVIGATION_BLUEPRINT.map((i) => i.id)),
  [Role.PRINCIPAL]: new Set(ERP_NAVIGATION_BLUEPRINT.map((i) => i.id)),
  [Role.VICE_PRINCIPAL]: new Set(ERP_NAVIGATION_BLUEPRINT.map((i) => i.id)),
  [Role.DEAN]: new Set(['erp-dashboard', 'erp-academics', 'erp-faculty', 'erp-departments', 'erp-examinations', 'erp-results', 'erp-reports']),
  [Role.REGISTRAR]: new Set(['erp-dashboard', 'erp-students', 'erp-parents', 'erp-departments', 'erp-documents', 'erp-reports']),
  [Role.ADMIN_OFFICER]: new Set(['erp-dashboard', 'erp-students', 'erp-faculty', 'erp-documents', 'erp-grievances', 'erp-notifications']),
  [Role.MANAGEMENT_ADMIN]: new Set(['erp-dashboard', 'erp-academics', 'erp-finance', 'erp-reports', 'erp-notifications']),
  [Role.ADMISSION_OFFICER]: new Set(['erp-dashboard']),
  [Role.ADMISSION_COUNSELLOR]: new Set(['erp-dashboard']),
  [Role.DIGITAL_MARKETING]: new Set(['erp-dashboard']),
  [Role.PLATFORM_OWNER]: new Set([]),
};

export function ErpShell({
  institutionCode,
  children,
}: {
  institutionCode?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname() || '/erp';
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
        Loading College ERP Workspace...
      </div>
    );
  }

  if (!canRoleOpenApplication(user.role, 'ERP', user.availableRoles)) {
    return (
      <main style={cssVars as React.CSSProperties} className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
        <div className="max-w-md rounded-[10px] border border-border bg-surface p-8 space-y-3">
          <h1 className="text-lg font-bold text-text">403 — ERP Workspace Restricted</h1>
          <p className="text-xs text-muted">
            Your account role ({ROLE_DISPLAY_NAMES[user.role]}) is scoped outside the Institution ERP application.
          </p>
          <Link href="/workspaces" className="inline-block rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
            Open My Workspace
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
            You are authenticated to <strong>{user.institutionCode}</strong> and cannot open <strong>{institutionCode.toUpperCase()}</strong>.
          </p>
          <Link href={`/college/${user.institutionCode}/erp`} className="inline-block rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white">
            Go to {user.institutionCode} ERP
          </Link>
        </div>
      </main>
    );
  }

  const allowedIds = ROLE_ERP_ALLOWED_IDS[user.role] || new Set(['erp-dashboard']);
  const navItems = ERP_NAVIGATION_BLUEPRINT.filter((item) => allowedIds.has(item.id));
  const prefix = effectiveCode ? `/college/${effectiveCode}` : '';
  const mapHref = (href: string) => (href.startsWith('/erp') && prefix ? `${prefix}${href}` : href);

  const instName = brand?.institutionName || user.institutionName || 'Institution ERP';
  const logoSrc = brand?.logoDataUrl || (effectiveCode === 'PEC01' ? '/pec-logo.png' : '');

  return (
    <div style={cssVars as React.CSSProperties} className="flex min-h-screen bg-bg text-text">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface md:flex md:flex-col">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-4">
          {logoSrc ? (
            <img src={logoSrc} alt={instName} className="h-9 w-9 shrink-0 rounded-[8px] object-contain" />
          ) : (
            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-primary text-xs font-bold text-white">
              {effectiveCode.slice(0, 3) || 'ERP'}
            </span>
          )}
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-text">{brand?.shortName || effectiveCode} ERP</div>
            <div className="truncate text-[11px] text-muted">{ROLE_DISPLAY_NAMES[user.role]}</div>
          </div>
        </div>

        <nav aria-label="ERP navigation" className="flex-1 space-y-1 overflow-y-auto p-3 text-xs">
          {navItems.map((item) => {
            const target = mapHref(item.href);
            const active = pathname === target || (item.href !== '/erp' && pathname.startsWith(target));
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
          Powered by Campusone
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle ERP menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border md:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="truncate text-sm font-bold text-text">{instName}</div>
          </div>

          <div className="flex items-center gap-2">
            <AppSwitcher institutionCode={effectiveCode} currentApp="ERP" />
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-surface text-muted hover:border-primary hover:text-text"
            >
              <Bell className="h-4 w-4" />
            </Link>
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
              {navItems.map((item) => (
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

      <BetaFeedbackWidget surface="ERP" institutionCode={effectiveCode} actorRole={user.role} />
    </div>
  );
}
