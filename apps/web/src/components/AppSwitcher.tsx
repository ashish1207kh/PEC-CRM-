'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, Building2, GraduationCap, HelpCircle, LayoutGrid, Shield } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { AuthorizedApp, ApplicationId } from '@campusone/permissions';
import { apiFetch } from '../lib/api';

const APP_ICONS: Record<ApplicationId, React.ComponentType<{ className?: string }>> = {
  ERP: GraduationCap,
  CRM: Building2,
  ANALYTICS: BarChart3,
  SUPPORT: HelpCircle,
  PLATFORM: Shield,
};

export function AppSwitcher({
  institutionCode,
  currentApp,
}: {
  institutionCode?: string;
  currentApp?: ApplicationId;
}) {
  const router = useRouter();
  const [apps, setApps] = useState<AuthorizedApp[]>([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let active = true;
    apiFetch<AuthorizedApp[]>('/auth/applications')
      .then((list) => {
        if (active && Array.isArray(list)) setApps(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  if (apps.length <= 1) return null;

  function resolveTarget(app: AuthorizedApp) {
    const code = (institutionCode || '').trim().toUpperCase();
    if (app.id === 'ERP' && code) return `/college/${code}/erp`;
    if (app.id === 'CRM' && code) return `/college/${code}/crm`;
    return app.defaultPath;
  }

  async function switchTo(app: AuthorizedApp) {
    setOpen(false);
    try {
      sessionStorage.removeItem('campusone_workspace_filter_cache');
      await apiFetch('/auth/me', { cache: 'no-store' });
    } catch {
      router.replace('/login');
      return;
    }
    router.push(resolveTarget(app));
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-label="Switch Campusone application"
        aria-expanded={open}
        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] border border-border bg-surface px-2.5 text-xs font-semibold text-text transition hover:border-primary hover:bg-hover"
      >
        <LayoutGrid className="h-4 w-4 text-primary" aria-hidden="true" />
        <span className="hidden md:inline">Apps</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute right-0 z-40 mt-2 w-72 rounded-[10px] border border-border bg-surface p-2 shadow-lg"
          >
            <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted">
              Authorized Applications
            </div>
            <div className="space-y-1">
              {apps.map((app) => {
                const Icon = APP_ICONS[app.id] || GraduationCap;
                const active = app.id === currentApp;
                return (
                  <button
                    key={app.id}
                    type="button"
                    role="menuitem"
                    onClick={() => void switchTo(app)}
                    className={`flex w-full items-start gap-3 rounded-[8px] px-2.5 py-2 text-left transition ${
                      active ? 'bg-selected text-primary' : 'hover:bg-hover text-text'
                    }`}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold">{app.name}</div>
                      <div className="text-[11px] text-muted">{app.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
