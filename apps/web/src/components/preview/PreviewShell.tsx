'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Bell,
  HelpCircle,
  Menu,
  MoreHorizontal,
  Search,
  Shield,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { en } from '../../lib/i18n/en';
import { COLLEGE_SETTINGS } from '../../data/repos';
import { ScreenStateKind } from '../../data/types';
import { SCREEN_REGISTRY } from '../../registry/screens';
import { IconButton, ScreenState } from '../DesignSystemComponents';
import { FacultyPreview, HodPreview, SharedScreens, StudentPreview } from './RoleScreensPart1';
import { AdminAndExecPreview, OpsRolesPreview } from './RoleScreensPart2';

const ROLE_LABELS: Record<Role, string> = ROLE_DISPLAY_NAMES;

const ALL_STATES: ScreenStateKind[] = [
  'normal',
  'loading',
  'empty',
  'error',
  'success',
  'no-permission',
  'not-on-campus',
  'server-unreachable',
  'session-expired',
  'unsaved-changes',
  'record-locked',
  'changed-by-someone-else',
  'partial-import-failure',
];

const BOTTOM_NAV_ROLES: Role[] = [Role.STUDENT, Role.PARENT, Role.FACULTY, Role.MESS_MANAGER];

function extractScreenSlug(route: string): string {
  const m = route.match(/screen=([^&]+)/);
  return m ? m[1] : 'dashboard';
}

export function PreviewShell() {
  const [role, setRole] = useState<Role>(Role.FACULTY);
  const [screen, setScreen] = useState<string>('today');
  const [sharedScreen, setSharedScreen] = useState<string | null>(null);
  const [state, setState] = useState<ScreenStateKind>('normal');
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.removeItem('campusone_theme');
    const savedRole = localStorage.getItem('campusone_preview_role') as Role | null;
    const params = new URLSearchParams(window.location.search);
    const qRole = params.get('role') as Role | null;
    const qScreen = params.get('screen');
    const initialRole = qRole && Object.values(Role).includes(qRole) ? qRole : savedRole && Object.values(Role).includes(savedRole) ? savedRole : Role.FACULTY;
    setRole(initialRole);
    const roleScreens = SCREEN_REGISTRY.filter((s) => s.role === initialRole);
    setScreen(qScreen || extractScreenSlug(roleScreens[0]?.route ?? ''));
  }, []);

  const roleScreens = SCREEN_REGISTRY.filter((s) => s.role === role);
  const currentEntry = roleScreens.find((s) => extractScreenSlug(s.route) === screen) ?? roleScreens[0];
  const hasBottomNav = BOTTOM_NAV_ROLES.includes(role);
  const bottomItems = roleScreens.filter((s) => s.bottomNav).slice(0, 4);

  function switchRole(nextRole: Role) {
    setRole(nextRole);
    localStorage.setItem('campusone_preview_role', nextRole);
    setSharedScreen(null);
    const first = SCREEN_REGISTRY.find((s) => s.role === nextRole);
    setScreen(first ? extractScreenSlug(first.route) : 'dashboard');
    setState('normal');
  }

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  }

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      {/* Persistent Design Preview Banner */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-warning/40 bg-warning/10 px-4 py-1.5 text-xs">
        <span className="font-semibold text-text">{en.previewBanner}</span>
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/flows" className="rounded border border-border bg-surface px-2 py-0.5 font-medium hover:bg-hover">
            /flows
          </Link>
          <Link href="/design-system" className="rounded border border-border bg-surface px-2 py-0.5 font-medium hover:bg-hover">
            /design-system
          </Link>
        </div>
      </div>

      <div className="flex flex-1">
        {/* Sidebar generated from SCREEN_REGISTRY */}
        <aside
          className={`no-print fixed inset-y-0 left-0 z-30 border-r border-border bg-surface transition-all md:static md:block ${
            mobileMenuOpen ? 'block w-60' : 'hidden'
          } ${railCollapsed ? 'md:w-16' : 'md:w-60'}`}
        >
          <div className="flex h-14 items-center justify-between border-b border-border px-3">
            <div className="flex items-center gap-2 overflow-hidden">
              {railCollapsed ? (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-primary text-xs font-bold text-white">
                  {COLLEGE_SETTINGS.monogram}
                </div>
              ) : (
                <img
                  src={COLLEGE_SETTINGS.logoPath}
                  alt={COLLEGE_SETTINGS.name}
                  className="h-8 w-auto max-w-[168px] rounded bg-white object-contain px-1"
                />
              )}
            </div>
            <IconButton label="Collapse sidebar" onClick={() => setRailCollapsed(!railCollapsed)} className="hidden md:inline-flex">
              <Menu className="h-4 w-4" />
            </IconButton>
          </div>

          <nav aria-label="Registry navigation" className="space-y-1 p-2">
            {roleScreens.map((item) => {
              const slug = extractScreenSlug(item.route);
              const active = !sharedScreen && slug === extractScreenSlug(currentEntry.route);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSharedScreen(null);
                    setScreen(slug);
                    setMobileMenuOpen(false);
                  }}
                  title={item.title}
                  className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium ${
                    active ? 'bg-primary text-white' : 'text-muted hover:bg-hover hover:text-text'
                  }`}
                >
                  <span className="tabular-nums text-[10px] opacity-75">{item.id.split('-')[1]}</span>
                  {!railCollapsed && <span className="truncate">{item.title}</span>}
                </button>
              );
            })}

            <div className="my-2 border-t border-border pt-2">
              {[
                { id: 'profile', label: 'Profile & MFA', icon: User },
                { id: 'notifications', label: 'Notifications', icon: Bell },
                { id: 'privacy', label: 'DPDP Privacy', icon: Shield },
                { id: 'help', label: 'Help & CA / APK', icon: HelpCircle },
              ].map((sh) => {
                const Icon = sh.icon;
                return (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => {
                      setSharedScreen(sh.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-xs font-medium ${
                      sharedScreen === sh.id ? 'bg-selected text-primary' : 'text-muted hover:bg-hover'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!railCollapsed && <span>{sh.label}</span>}
                  </button>
                );
              })}
            </div>
          </nav>
        </aside>

        {/* Main Viewport */}
        <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
          <header className="no-print flex h-14 items-center justify-between gap-2 border-b border-border bg-surface px-4">
            <div className="flex items-center gap-2">
              <IconButton label="Open menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="md:hidden">
                <Menu className="h-4 w-4" />
              </IconButton>
              <nav aria-label="Breadcrumb" className="text-xs text-muted">
                <span>{ROLE_LABELS[role]}</span> / <span className="font-medium text-text">{sharedScreen ?? currentEntry.title}</span>
              </nav>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSharedScreen('search')}
                aria-label="Global search"
                className="hidden items-center gap-1.5 rounded-md border border-border bg-bg px-2.5 py-1.5 text-xs text-muted hover:text-text sm:inline-flex"
              >
                <Search className="h-3.5 w-3.5" /> Search...
              </button>

              <select
                aria-label="Top bar profile role switcher"
                value={role}
                onChange={(e) => switchRole(e.target.value as Role)}
                className="rounded border border-border bg-bg px-2 py-1.5 text-xs font-medium text-text"
              >
                {Object.values(Role).map((r) => (
                  <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                ))}
              </select>

              <IconButton label="Notifications" onClick={() => setSharedScreen('notifications')}>
                <Bell className="h-4 w-4" />
              </IconButton>
            </div>
          </header>

          <main className="flex-1 space-y-4 p-4 md:p-6">
            <div>
              <h1 className="text-xl font-semibold text-text">
                {sharedScreen ? sharedScreen.toUpperCase() : currentEntry.title}
              </h1>
              <p className="text-xs text-muted">
                {sharedScreen ? 'All Users Screen' : `${currentEntry.id} • ${currentEntry.purpose}`}
              </p>
            </div>

            <ScreenState state={state} onReset={() => setState('normal')}>
              {sharedScreen ? (
                <SharedScreens screen={sharedScreen} onToast={showToast} />
              ) : role === Role.FACULTY ? (
                <FacultyPreview screen={extractScreenSlug(currentEntry.route)} onToast={showToast} />
              ) : role === Role.STUDENT ? (
                <StudentPreview screen={extractScreenSlug(currentEntry.route)} onToast={showToast} />
              ) : role === Role.HOD ? (
                <HodPreview screen={extractScreenSlug(currentEntry.route)} onToast={showToast} />
              ) : [Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.MANAGEMENT_ADMIN, Role.PRINCIPAL].includes(role) ? (
                <AdminAndExecPreview role={role} screen={extractScreenSlug(currentEntry.route)} onToast={showToast} />
              ) : (
                <OpsRolesPreview role={role} screen={extractScreenSlug(currentEntry.route)} onToast={showToast} />
              )}
            </ScreenState>
          </main>
        </div>
      </div>

      {/* Mobile Bottom Nav (max 5 items: 4 + More) for Student, Parent, Faculty, Mess Staff */}
      {hasBottomNav && (
        <nav
          aria-label="Mobile bottom navigation"
          className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-border bg-surface py-1 md:hidden"
        >
          {bottomItems.map((item) => {
            const slug = extractScreenSlug(item.route);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSharedScreen(null);
                  setScreen(slug);
                }}
                className={`flex flex-col items-center px-2 py-1 text-[11px] font-medium ${
                  !sharedScreen && extractScreenSlug(currentEntry.route) === slug ? 'text-primary' : 'text-muted'
                }`}
              >
                <span>{item.title.split(/[\s,]+/)[0]}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="flex flex-col items-center px-2 py-1 text-[11px] font-medium text-muted"
          >
            <MoreHorizontal className="h-4 w-4" />
            <span>More</span>
          </button>
        </nav>
      )}

      {/* Floating Bottom-Right Collapsible Preview Panel */}
      <div className="no-print fixed bottom-16 right-4 z-50 md:bottom-4">
        {!panelOpen ? (
          <button
            type="button"
            onClick={() => setPanelOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 py-2 text-xs font-semibold text-text shadow-sm hover:border-primary"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-primary" /> Preview
          </button>
        ) : (
          <div className="w-72 rounded-lg border border-border bg-surface p-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-semibold text-text">Preview Controls</span>
              <IconButton label="Close preview panel" onClick={() => setPanelOpen(false)}>
                <X className="h-3.5 w-3.5" />
              </IconButton>
            </div>
            <div className="mt-3 space-y-2.5 text-xs">
              <div>
                <label className="block font-medium text-muted">Role ({Object.values(Role).length})</label>
                <select
                  aria-label="Floating preview role"
                  value={role}
                  onChange={(e) => switchRole(e.target.value as Role)}
                  className="mt-1 w-full rounded border border-border bg-bg px-2 py-1.5"
                >
                  {Object.values(Role).map((r) => (
                    <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-medium text-muted">Screen State</label>
                <select
                  aria-label="Floating preview state"
                  value={state}
                  onChange={(e) => setState(e.target.value as ScreenStateKind)}
                  className="mt-1 w-full rounded border border-border bg-bg px-2 py-1.5"
                >
                  {ALL_STATES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div role="status" className="fixed bottom-28 right-4 z-50 rounded-md bg-text px-4 py-2 text-xs font-medium text-surface md:bottom-16">
          {toast}
        </div>
      )}
    </div>
  );
}
