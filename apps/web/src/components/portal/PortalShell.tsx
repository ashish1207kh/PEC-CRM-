'use client';

import Loading from '../../app/loading';
import { CampChamp, TaskFinder } from '../../campchamp/CampChamp';
import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Accessibility,
  Activity,
  AlertTriangle,
  Award,
  BarChart2,
  Bell,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  CheckSquare,
  ClipboardCheck,
  Clock,
  Columns,
  CreditCard,
  Download,
  FileText,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Home,
  IndianRupee,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  MessageSquareWarning,
  MoreHorizontal,
  PhoneCall,
  Printer,
  Receipt,
  ScanLine,
  Search,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  TrendingUp,
  Upload,
  User,
  UserCheck,
  UserCog,
  UserPlus,
  FolderOpen,
  Ticket,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { Role, ROLE_DISPLAY_NAMES, ROLE_PROFILES } from '@campusone/shared-types';
import { COLLEGE_SETTINGS } from '../../data/repos';
import { apiFetch } from '../../lib/api';
import { PublicInstitutionProfile, usePublicInstitutionProfile } from '../../lib/institution';
import { ROLE_HOME_ROUTES, ROLE_SLUGS, SCREEN_REGISTRY } from '../../registry/screens';
import { IconButton } from '../DesignSystemComponents';
import { useAccessibility } from '../a11y/AccessibilityProvider';

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Activity, AlertTriangle, Award, BarChart2, Bell, BookOpen, Building2, Calendar, CalendarCheck,
  CalendarDays, CheckCircle2, CheckSquare, ClipboardCheck, Clock, Columns, CreditCard, Download,
  FileText, GraduationCap, HardDrive, HelpCircle, Home, IndianRupee, KeyRound, LayoutDashboard,
  Lock, Megaphone, MessageSquare, MessageSquareWarning, PhoneCall, Printer, Receipt, ScanLine,
  Search, Shield, ShieldCheck, SlidersHorizontal, Star, TrendingUp, Upload, User, UserCheck,
  UserCog, UserPlus, Users, Utensils,
};

export const ROLE_LABELS: Record<Role, string> = ROLE_DISPLAY_NAMES;

function AccessibilityHeaderButton() {
  const { openPanel } = useAccessibility();
  return (
    <button
      type="button"
      onClick={openPanel}
      aria-label="Accessibility settings"
      title="Accessibility settings"
      className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border bg-surface text-muted transition hover:border-primary hover:bg-hover hover:text-text"
    >
      <Accessibility className="h-4 w-4" />
    </button>
  );
}

export interface AuthUser {
  sub: string;
  institutionId: string;
  institutionCode?: string;
  institutionName?: string;
  role: Role;
  availableRoles?: Role[];
  customRoles?: Array<{
    id: string;
    code: string;
    name: string;
    landingRoute: string;
    scopeType: string;
    scopeLabel?: string | null;
  }>;
  policyRevision?: number;
  email: string;
  fullName: string;
}

const BOTTOM_NAV_ROLES: Role[] = [Role.STUDENT, Role.PARENT, Role.FACULTY, Role.MESS_MANAGER];

export const PortalContext = React.createContext<{
  user: AuthUser | null;
  role: Role;
  toast: (msg: string) => void;
  institutionProfile: PublicInstitutionProfile | null;
  reloadInstitution: () => Promise<void>;
}>({
  user: null,
  role: Role.STUDENT,
  toast: () => {},
  institutionProfile: null,
  reloadInstitution: async () => {},
});

let cachedPortalUser: AuthUser | null = null;

export function setCachedPortalUser(u: AuthUser | null) {
  cachedPortalUser = u;
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/student';
  const router = useRouter();
  const [user, setUser] = useState<AuthUser | null>(() => cachedPortalUser);
  const [authChecked, setAuthChecked] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [railCollapsed, setRailCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const liveInstitution = usePublicInstitutionProfile(user?.institutionCode || 'UNSELECTED');

  const firstSeg = pathname.split('/').filter(Boolean)[0] ?? '';
  const routeRole = ROLE_SLUGS[firstSeg] ?? null;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', 'light');
    localStorage.removeItem('campusone_theme');
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

  useEffect(() => {
    let active = true;
    const check = new AbortController();
    const deadline = setTimeout(() => check.abort(), 12000);
    async function verifySession() {
      try {
        const me = await apiFetch<AuthUser>('/auth/me', { cache: 'no-store', signal: check.signal });
        if (active) {
          cachedPortalUser = me;
          setUser(me);
          setAuthChecked(true);
        }
      } catch {
        if (active) {
          cachedPortalUser = null;
          setUser(null);
          setAuthChecked(true);
          router.replace('/login');
        }
      }
    }
    void verifySession().finally(() => clearTimeout(deadline));
    return () => {
      active = false;
      check.abort();
    };
  }, [router]);

  function toast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  }

  async function handleLogout() {
    cachedPortalUser = null;
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    router.replace('/login');
  }

  if (!authChecked || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg p-6">
        <div className="w-full max-w-md space-y-3">
          <Loading />
        </div>
      </div>
    );
  }

  // Strict RBAC route enforcement: user CANNOT view or enter another role's portal
  if (routeRole && user.role !== routeRole) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg p-6 text-center">
        <div className="max-w-md rounded-xl border border-border bg-surface p-8 shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-semibold text-text">403 — Access Restricted</h1>
          <p className="mt-2 text-sm text-muted">
            Signed in as <strong>{user.fullName}</strong> ({ROLE_LABELS[user.role]}). You do not have permission to open the <strong>{ROLE_LABELS[routeRole]}</strong> portal.
          </p>
          <div className="mt-6 flex justify-center">
            <Link
              href={ROLE_HOME_ROUTES[user.role]}
              className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-white"
            >
              Return to {ROLE_LABELS[user.role]} Portal
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const activeRole = user.role;
  const roleProfile = ROLE_PROFILES[activeRole];
  const roleScreens = SCREEN_REGISTRY.filter((s) => s.role === activeRole);
  const SHARED_PAGE_META: Record<string, { title: string; friendlyHint: string }> = {
    '/storage': {
      title: 'Campus File Storage',
      friendlyHint: 'Simple folders for admissions, students, tickets, exams, and college docs.',
    },
    '/tickets': {
      title: 'Tickets & Setup Rules',
      friendlyHint: 'Raise help or correction tickets, track progress, and configure routing rules.',
    },
    '/requests': {
      title: 'Tickets & Change Requests',
      friendlyHint: 'Submit data fixes, access requests, or support tickets to the right office.',
    },
    '/profile': {
      title: 'My Access & Profile',
      friendlyHint: 'Check what you can View, Edit, and Approve in Campusone.',
    },
    '/notifications': {
      title: 'Alerts & Updates',
      friendlyHint: 'Recent updates on your tickets, marks, and approvals.',
    },
    '/search': {
      title: 'Search Campusone',
      friendlyHint: 'Find students, pages, and records allowed by your role.',
    },
    '/privacy': {
      title: 'Privacy & Consent',
      friendlyHint: 'Privacy notice and consent preferences.',
    },
    '/help': {
      title: 'Help & Guide',
      friendlyHint: 'Quick guides and campus app instructions.',
    },
    '/admin': {
      title: 'Administration Portal',
      friendlyHint: 'Governance, roles, permissions, academic structure, policies & audit.',
    },
    '/reports': {
      title: 'Governance Reports',
      friendlyHint: 'Role-scoped attendance, academic, admission and fee reports with CSV export.',
    },
  };
  const ADMIN_TITLES: Record<string, string> = {
    '/admin': 'Admin Overview',
    '/admin/dashboard': 'Admin Overview',
    '/admin/roles': 'Roles & Permissions',
    '/admin/permissions': 'Permissions Matrix',
    '/admin/users': 'Users & Accounts',
    '/admin/departments': 'Departments',
    '/admin/programmes': 'Programmes',
    '/admin/academic-years': 'Academic Years',
    '/admin/semesters': 'Semesters',
    '/admin/sections': 'Sections',
    '/admin/policies': 'Policy Center',
    '/admin/workflows': 'Approval Workflows',
    '/admin/approvals': 'Approvals Queue',
    '/admin/grc': 'Governance & Risk (GRC)',
    '/admin/integrations': 'System Integrations',
    '/admin/audit-logs': 'Audit Logs',
    '/admin/security': 'Security & MFA',
    '/admin/system-settings': 'System Settings',
  };
  const sharedMeta = pathname.startsWith('/admin')
    ? {
        title:
          ADMIN_TITLES[pathname] ??
          pathname.replace('/admin/', '').replace(/(^|-)([a-z])/g, (_m, p, c: string) => (p ? ' ' : '') + c.toUpperCase()),
        friendlyHint: 'Role, permission, scope, policy, and academic structure administration.',
      }
    : SHARED_PAGE_META[pathname];
  const currentEntry =
    SCREEN_REGISTRY.find((s) => s.route === pathname) ??
    (sharedMeta
      ? {
          id: 'SHARED',
          role: activeRole,
          route: pathname,
          title: sharedMeta.title,
          purpose: sharedMeta.friendlyHint,
          friendlyHint: sharedMeta.friendlyHint,
          navGroup: 'Shared',
          phase: 'P1',
          icon: 'FileText',
        }
      : roleScreens[0] ?? SCREEN_REGISTRY[0]);
  const tools = [
                  ...([
                    Role.INSTITUTION_SUPER_ADMIN,
                    Role.MANAGEMENT_ADMIN,
                    Role.PRINCIPAL,
                    Role.VICE_PRINCIPAL,
                    Role.DEAN,
                    Role.REGISTRAR,
                    Role.HOD,
                    Role.PROGRAMME_COORDINATOR,
                    Role.EXAM_CONTROLLER,
                    Role.ADMISSION_OFFICER,
                    Role.ACCOUNTS_MANAGER,
                    Role.INTERNAL_AUDITOR,
                  ].includes(activeRole)
                    ? [{ href: '/reports', label: 'Reports', icon: FileText }]
                    : []),
                  ...([
                    Role.PLATFORM_OWNER,
                    Role.INSTITUTION_SUPER_ADMIN,
                    Role.PRINCIPAL,
                    Role.IT_ADMINISTRATOR,
                    Role.INTERNAL_AUDITOR,
                    Role.DEAN,
                    Role.REGISTRAR,
                  ].includes(activeRole)
                    ? [{ href: '/admin/dashboard', label: 'Administration', icon: Lock }]
                    : []),
                  ...(activeRole !== Role.PLATFORM_OWNER
                    ? [
                        { href: '/tickets', label: 'Help & Requests', icon: Ticket },
                        { href: '/storage', label: 'Documents', icon: FolderOpen },
                      ]
                    : []),
                  { href: '/notifications', label: 'Notifications', icon: Bell },
                  { href: '/profile', label: 'Profile & Security', icon: User },
                  { href: '/help', label: 'Guide', icon: HelpCircle },
                ];
  const guidePages = [
    ...roleScreens,
    ...tools.map(({href,label}) => ({route:href, title:label, friendlyHint:SHARED_PAGE_META[href]?.friendlyHint || 'Open this page to continue.'})),
    ...(activeRole === Role.INSTITUTION_SUPER_ADMIN ? [{route:'/admin/roles',title:'Manage roles',friendlyHint:'Choose a role to review or copy.'}] : []),
  ];
  const hasBottomNav = BOTTOM_NAV_ROLES.includes(activeRole);
  const bottomItems = roleScreens.filter((s) => s.bottomNav).slice(0, 4);

  return (
    <PortalContext.Provider
      value={{
        user,
        role: activeRole,
        toast,
        institutionProfile: liveInstitution,
        reloadInstitution: liveInstitution.reload,
      }}
    >
      <div className="flex min-h-screen flex-col bg-bg text-text">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-md"
        >
          Skip to main content
        </a>
        {/* Role-Adapted Top Accent Bar */}
        <div className="no-print h-1 w-full" style={{ backgroundColor: roleProfile.accentHex }} aria-hidden="true" />

        {mobileMenuOpen && (
          <div
            role="presentation"
            onClick={() => setMobileMenuOpen(false)}
            className="no-print fixed inset-0 z-30 bg-text/30 backdrop-blur-[1px] md:hidden"
          />
        )}

        <div className="flex flex-1">
          {/* Role-Scoped Left Sidebar */}
          <aside
            aria-label="Primary sidebar"
            className={`no-print fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-surface transition-[width,transform] duration-200 md:static md:z-auto md:flex ${
              mobileMenuOpen ? 'w-64 shadow-xl md:shadow-none' : 'hidden'
            } ${railCollapsed ? 'md:w-[68px]' : 'md:w-64'}`}
          >
            <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
              <Link href={ROLE_HOME_ROUTES[activeRole]} className="flex items-center gap-2.5 overflow-hidden">
                {railCollapsed ? (
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-xs font-bold text-white"
                    style={{ backgroundColor: roleProfile.accentHex }}
                  >
                    {user?.institutionCode === 'PEC01' ? COLLEGE_SETTINGS.monogram : 'C'}
                  </div>
                ) : user?.institutionCode === 'PEC01' ? (
                  <img
                    src={COLLEGE_SETTINGS.logoPath}
                    alt={user?.institutionName || liveInstitution.institution.name}
                    className="h-9 w-auto max-w-[170px] rounded bg-white object-contain"
                  />
                ) : (
                  <span className="block max-w-[175px] font-bold text-primary">
                    Campusone
                    <span className="block truncate text-xs font-normal text-muted" title={user?.institutionName}>
                      {user?.institutionName || liveInstitution.institution.name}
                    </span>
                  </span>
                )}
              </Link>
              <IconButton label="Close menu" onClick={() => setMobileMenuOpen(false)} className="md:hidden">
                <X className="h-4 w-4" />
              </IconButton>
              <IconButton label="Collapse sidebar" onClick={() => setRailCollapsed(!railCollapsed)} className="hidden md:inline-flex">
                <Menu className="h-4 w-4" />
              </IconButton>
            </div>

            <nav aria-label="Portal navigation" className="flex-1 space-y-1 overflow-y-auto p-3">
              {!railCollapsed && (
                <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Workspace
                </div>
              )}
              {roleScreens.map((item) => {
                const Icon = ICON_MAP[item.icon] ?? FileText;
                const active = pathname === item.route;
                return (
                  <Link
                    key={item.id}
                    href={item.route}
                    title={item.title}
                    style={active ? { backgroundColor: roleProfile.accentHex, color: '#ffffff' } : undefined}
                    className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${
                      active ? 'text-white shadow-sm' : 'text-text hover:bg-hover'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!railCollapsed && <span className="truncate">{item.title}</span>}
                  </Link>
                );
              })}

              <div className="my-3 border-t border-border pt-3">
                {!railCollapsed && (
                  <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                    Tools &amp; Help
                  </div>
                )}
                {tools.map((sh) => {
                  const Icon = sh.icon;
                  const active = pathname === sh.href || (sh.href === '/admin/dashboard' && pathname.startsWith('/admin'));
                  return (
                    <Link
                      key={sh.href}
                      href={sh.href}
                      title={sh.label}
                      className={`flex min-h-[40px] items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active ? 'bg-selected text-primary' : 'text-muted hover:bg-hover hover:text-text'
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      {!railCollapsed && <span className="truncate">{sh.label}</span>}
                    </Link>
                  );
                })}
              </div>
            </nav>
          </aside>

          {/* Main Content Area */}
          <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
            <header className="no-print sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur md:px-6">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <IconButton label="Open menu" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="shrink-0 md:hidden">
                  <Menu className="h-4 w-4" />
                </IconButton>
                <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm text-muted">
                  <Link href={ROLE_HOME_ROUTES[activeRole]} className="hidden whitespace-nowrap font-medium hover:text-text md:inline">
                    {ROLE_LABELS[activeRole]}
                  </Link>
                  <span className="hidden md:inline" aria-hidden="true">/</span>
                  <span className="truncate font-semibold text-text">{currentEntry.title}</span>
                </nav>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <Link
                  href="/search"
                  aria-label="Search records"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-bg text-muted transition hover:border-primary hover:text-text sm:w-auto sm:gap-2 sm:px-3 sm:text-xs sm:font-medium"
                >
                  <Search className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Search</span>
                </Link>

                {user.availableRoles && user.availableRoles.length > 1 ? (
                  <select
                    aria-label="Switch active role"
                    value={activeRole}
                    onChange={async (e) => {
                      const nextRole = e.target.value as Role;
                      try {
                        await apiFetch('/auth/switch-role', {
                          method: 'POST',
                          body: JSON.stringify({ targetRole: nextRole }),
                        });
                        if (user) {
                          const nextUser = { ...user, role: nextRole };
                          cachedPortalUser = nextUser;
                          setUser(nextUser);
                        }
                        router.push(ROLE_HOME_ROUTES[nextRole]);
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Unable to switch role');
                      }
                    }}
                    className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs font-semibold text-primary"
                  >
                    {user.availableRoles.map((r) => (
                      <option key={r} value={r}>{ROLE_LABELS[r]}</option>
                    ))}
                  </select>
                ) : (
                  <span
                    className="hidden whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold text-white sm:inline-block"
                    style={{ backgroundColor: roleProfile.accentHex }}
                  >
                    {ROLE_LABELS[activeRole]}
                  </span>
                )}

                <AccessibilityHeaderButton />

                <Link
                  href="/notifications"
                  aria-label="Notifications"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-muted transition hover:bg-hover hover:text-text"
                >
                  <Bell className="h-4 w-4" />
                </Link>

                <Link
                  href="/profile"
                  className="hidden items-center gap-2 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-left transition hover:border-primary lg:flex"
                >
                  <User className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span className="max-w-[150px] truncate text-xs font-medium text-text">{user.fullName}</span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Sign out"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-muted transition hover:border-danger hover:bg-red-50 hover:text-danger"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden md:inline">Sign out</span>
                </button>
              </div>
            </header>

            <main id="main-content" tabIndex={-1} data-tips={showTips ? "on" : "off"} className="campus-page-enter mx-auto w-full max-w-6xl flex-1 space-y-6 p-4 outline-none md:p-8">
              <div className="border-b border-border pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h1 className="text-xl font-semibold tracking-tight text-text">{currentEntry.title}</h1>
                  <button type="button" className="min-h-10 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-primary hover:bg-selected" aria-expanded={showTips} onClick={() => setShowTips(value => !value)}>
                    {showTips ? 'Hide tips' : 'Show tips'}
                  </button>
                </div>
                <p className="campus-tip mt-1 text-sm text-muted">{currentEntry.friendlyHint}</p>
              </div>
              {pathname === ROLE_HOME_ROUTES[activeRole] && <TaskFinder key={activeRole} pages={guidePages} />}
              {children}
            </main>
          </div>
        </div>

        {/* Clean Mobile Bottom Nav */}
        {hasBottomNav && (
          <nav
            aria-label="Mobile bottom navigation"
            className="no-print fixed inset-x-0 bottom-0 z-20 flex items-center justify-around border-t border-border bg-surface py-1.5 md:hidden"
          >
            {bottomItems.map((item) => {
              const Icon = ICON_MAP[item.icon] ?? Home;
              const active = pathname === item.route;
              return (
                <Link
                  key={item.id}
                  href={item.route}
                  className={`flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium ${
                    active ? 'text-primary' : 'text-muted'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{item.title.split(/[\s&]+/)[0]}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="flex flex-col items-center gap-0.5 px-2 py-1 text-[11px] font-medium text-muted"
            >
              <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
              <span>More</span>
            </button>
          </nav>
        )}

        {!mobileMenuOpen && <CampChamp key={pathname + activeRole + user.sub + user.institutionId} viewer={user} pages={guidePages} bottom={hasBottomNav} />}
        {toastMsg && (
          <div role="status" className="pointer-events-none fixed bottom-36 right-4 z-50 rounded-lg bg-text px-4 py-2.5 text-sm font-medium text-surface shadow-sm md:bottom-20">
            {toastMsg}
          </div>
        )}
      </div>
    </PortalContext.Provider>
  );
}
