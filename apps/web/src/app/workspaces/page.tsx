'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Layers, LogOut, ShieldCheck } from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES, ROLE_PROFILES } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { ROLE_HOME_ROUTES } from '../../registry/screens';
import { AuthUser, setCachedPortalUser } from '../../components/portal/PortalShell';
import { SkeletonLoader } from '../../components/DesignSystemComponents';

interface ScopeItem {
  roleCode?: string;
  scope: string;
  targetId: string;
  label?: string | null;
}

interface CustomWorkspaceItem {
  id: string;
  code: string;
  name: string;
  landingRoute: string;
  scopeType: string;
  scopeLabel?: string | null;
}

interface MyAccessPayload {
  activeRole?: Role;
  availableRoles?: Role[];
  customRoles?: CustomWorkspaceItem[];
  scopes?: ScopeItem[];
  assignedScopes?: ScopeItem[];
}

interface NormalizedAccess {
  activeRole: Role;
  availableRoles: Role[];
  customRoles: CustomWorkspaceItem[];
  scopes: ScopeItem[];
}

export default function WorkspacesPage() {
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [access, setAccess] = useState<NormalizedAccess | null>(null);
  const [switchingRole, setSwitchingRole] = useState<Role | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [me, myAccess] = await Promise.all([
          apiFetch<AuthUser>('/auth/me'),
          apiFetch<MyAccessPayload>('/auth/my-access').catch(() => null),
        ]);
        if (!active) return;
        setCachedPortalUser(me);
        const roles =
          Array.isArray(myAccess?.availableRoles) && myAccess.availableRoles.length > 0
            ? myAccess.availableRoles
            : Array.isArray(me.availableRoles) && me.availableRoles.length > 0
              ? me.availableRoles
              : [me.role];
        const customRoles = Array.isArray(myAccess?.customRoles)
          ? myAccess.customRoles
          : Array.isArray(me.customRoles)
            ? me.customRoles
            : [];
        if (roles.length + customRoles.length <= 1) {
          router.replace(ROLE_HOME_ROUTES[roles[0] ?? me.role] ?? '/student');
          return;
        }
        const normalizedScopes = Array.isArray(myAccess?.scopes)
          ? myAccess.scopes
          : Array.isArray(myAccess?.assignedScopes)
            ? myAccess.assignedScopes
            : [];
        setUser(me);
        setAccess({
          activeRole: myAccess?.activeRole ?? me.role,
          availableRoles: roles,
          customRoles,
          scopes: normalizedScopes,
        });
      } catch {
        if (active) router.replace('/login');
      }
    }
    void init();
    return () => {
      active = false;
    };
  }, [router]);

  async function enterWorkspace(role: Role) {
    setError(null);
    setSwitchingRole(role);
    try {
      await apiFetch('/auth/switch-role', {
        method: 'POST',
        body: JSON.stringify({ targetRole: role }),
      });
      if (user) {
        setCachedPortalUser({ ...user, role });
      }
      router.replace(ROLE_HOME_ROUTES[role] ?? '/student');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch workspace');
      setSwitchingRole(null);
    }
  }

  async function signOut() {
    setCachedPortalUser(null);
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/login');
  }

  if (!user || !access) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-6">
        <div className="w-full max-w-md space-y-3">
          <div className="text-center text-sm font-medium text-muted">Loading your assigned workspaces...</div>
          <SkeletonLoader rows={3} />
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen flex-col bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            {user.institutionCode === 'PEC01' && (
              <img src="/pec-logo.png" alt={user.institutionName || 'Prathyusha Engineering College'} className="h-9 w-auto object-contain" />
            )}
            <div>
              <div className="text-sm font-semibold text-text">Campusone Workspaces</div>
              <div className="text-xs text-muted">{user.fullName} • {user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={signOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-muted transition hover:border-danger hover:text-danger"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </header>

      <div className="campus-page-enter mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6">
        <div className="mb-6">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Your roles
          </div>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-text">Choose your role</h1>
          <p className="mt-1 text-sm text-muted">
            Pick the one you need now. Each role has its own tools.
          </p>
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-lg border border-danger/30 bg-red-50 px-4 py-2.5 text-xs font-medium text-danger">
            {error}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          {access.availableRoles.map((role) => {
            const prof = ROLE_PROFILES[role];
            const roleScopes = access.scopes.filter((s) => s.roleCode === role);
            const busy = switchingRole === role;
            return (
              <button
                key={role}
                type="button"
                disabled={Boolean(switchingRole)}
                onClick={() => void enterWorkspace(role)}
                className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5 text-left transition hover:border-primary hover:shadow-sm disabled:opacity-60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-base font-semibold text-text">{ROLE_DISPLAY_NAMES[role]}</span>
                    {role === access.activeRole && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-selected px-2.5 py-0.5 text-[11px] font-medium text-primary">
                        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                        Current
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{prof.headline}</p>
                  <div className="mt-3 text-[11px] text-muted">
                    <strong className="text-text">Access:</strong>{' '}
                    {roleScopes.length > 0
                      ? roleScopes.map((s) => s.label || `${s.scope}:${s.targetId}`).join(', ')
                      : prof.scopeLabel}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-primary">
                  <span>{busy ? 'Opening…' : 'Open'}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </div>
              </button>
            );
          })}
          {access.customRoles.map((cr) => (
            <button
              key={cr.id}
              type="button"
              onClick={() => router.replace(cr.landingRoute || '/profile')}
              className="flex flex-col justify-between rounded-xl border border-primary/40 bg-surface p-5 text-left transition hover:border-primary hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-text">{cr.name}</span>
                  <span className="rounded-full bg-bg px-2.5 py-0.5 text-[11px] font-medium text-muted">Custom</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">Role code: {cr.code}</p>
                <div className="mt-3 text-[11px] text-muted">
                  <strong className="text-text">Access:</strong> {cr.scopeLabel || cr.scopeType}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs font-semibold text-primary">
                <span>Open {cr.name}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
