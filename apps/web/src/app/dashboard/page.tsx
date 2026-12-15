'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CreditCard,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Shield,
  Users,
  Utensils,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { StatCard, StateBanner } from '../../components/ui';
import { CrmView } from '../../components/modules/CrmView';
import { PeopleSetupView } from '../../components/modules/PeopleSetupView';
import { AttendanceView } from '../../components/modules/AttendanceView';
import { MarksView } from '../../components/modules/MarksView';
import { ServicesView } from '../../components/modules/ServicesView';
import { FoundationView } from '../../components/modules/FoundationView';

interface MeUser {
  sub: string;
  institutionId: string;
  role: string;
  availableRoles?: string[];
  email: string;
  fullName: string;
}

type NavId = 'overview' | 'super-admin' | 'accounts' | 'crm' | 'people' | 'attendance' | 'marks' | 'fees' | 'complaints' | 'mess' | 'audit' | 'security';

interface NavItem {
  id: NavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

const ALL = ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'MANAGEMENT', 'PRINCIPAL', 'HOD', 'FACULTY', 'EXAM_CELL', 'ADMISSION_STAFF', 'ACCOUNTS_STAFF', 'MESS_STAFF', 'STUDENT', 'PARENT'];

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: LayoutDashboard, roles: ALL },
  { id: 'super-admin', label: 'Platform & Modules', icon: Shield, roles: ['SUPER_ADMIN'] },
  { id: 'accounts', label: 'Accounts & Resets', icon: Users, roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN'] },
  { id: 'crm', label: 'Admissions CRM', icon: Users, roles: ['COLLEGE_ADMIN', 'ADMISSION_STAFF', 'PRINCIPAL', 'MANAGEMENT'] },
  { id: 'people', label: 'Setup & People', icon: Building2, roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'PRINCIPAL', 'HOD', 'FACULTY', 'EXAM_CELL', 'ADMISSION_STAFF', 'PARENT'] },
  { id: 'attendance', label: 'Attendance', icon: CalendarCheck, roles: ['COLLEGE_ADMIN', 'PRINCIPAL', 'HOD', 'FACULTY', 'STUDENT', 'PARENT'] },
  { id: 'marks', label: 'Marks & AI Review', icon: BookOpen, roles: ['COLLEGE_ADMIN', 'PRINCIPAL', 'HOD', 'FACULTY', 'EXAM_CELL', 'STUDENT', 'PARENT'] },
  { id: 'fees', label: 'Fees & Receipts', icon: CreditCard, roles: ['COLLEGE_ADMIN', 'ACCOUNTS_STAFF', 'PRINCIPAL', 'STUDENT', 'PARENT'] },
  { id: 'complaints', label: 'Complaints', icon: MessageSquareWarning, roles: ALL },
  { id: 'mess', label: 'Mess Feedback', icon: Utensils, roles: ['COLLEGE_ADMIN', 'MESS_STAFF', 'STUDENT', 'PRINCIPAL', 'FACULTY'] },
  { id: 'audit', label: 'Audit Logs', icon: FileSpreadsheet, roles: ['SUPER_ADMIN', 'COLLEGE_ADMIN', 'PRINCIPAL'] },
  { id: 'security', label: 'Security & MFA', icon: Shield, roles: ALL },
];

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<MeUser | null>(null);
  const [active, setActive] = useState<NavId>('overview');
  const [stats, setStats] = useState<{ students: number; enquiries: number; openComplaints: number; pendingFees: number } | null>(null);
  const [notifications, setNotifications] = useState<Array<{ id: string; title: string; body: string }>>([]);
  const [notifOpen, setNotifOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function init() {
      try {
        const me = await apiFetch<MeUser>('/auth/me');
        setUser(me);
        const [dash, notifs] = await Promise.all([
          apiFetch<{ students: number; enquiries: number; openComplaints: number; pendingFees: number }>('/services/dashboard'),
          apiFetch<Array<{ id: string; title: string; body: string }>>('/services/notifications'),
        ]);
        setStats(dash);
        setNotifications(notifs);
      } catch {
        router.push('/');
      } finally {
        setLoading(false);
      }
    }
    void init();
  }, [router]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }

  async function handleLogout() {
    await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
    router.push('/');
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg p-6">
        <StateBanner state="loading" title="Loading CampusOne workspace..." />
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user.role));
  const currentItem = visibleNav.find((n) => n.id === active) ?? visibleNav[0];

  return (
    <div className="flex min-h-screen bg-bg text-text">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 border-r border-border bg-surface transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-14 items-center gap-2 border-b border-border px-4">
          <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
          <span className="font-semibold text-text">CampusOne</span>
        </div>
        <nav aria-label="Main navigation" className="space-y-1 p-3">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = item.id === currentItem.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActive(item.id);
                  setSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium ${
                  isActive ? 'bg-primary text-white' : 'text-muted hover:bg-bg hover:text-text'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        <header className="flex h-14 items-center justify-between border-b border-border bg-surface px-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              aria-label="Toggle menu"
              className="rounded p-1.5 text-muted hover:bg-bg lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs text-muted">
              CampusOne / <span className="font-medium text-text">{currentItem.label}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen(!notifOpen)}
                aria-label="Notifications"
                className="relative rounded-md border border-border p-2 text-muted hover:text-text"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-danger text-[10px] text-white">
                    {notifications.length}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 z-50 mt-2 w-72 rounded-lg border border-border bg-surface p-3 shadow-sm">
                  <div className="text-xs font-semibold text-text">Notifications</div>
                  {notifications.length === 0 ? (
                    <div className="mt-2 text-xs text-muted">All caught up</div>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {notifications.map((n) => (
                        <li key={n.id} className="rounded border border-border bg-bg p-2 text-xs">
                          <div className="font-medium text-text">{n.title}</div>
                          <div className="text-muted">{n.body}</div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium text-text">{user.fullName}</div>
              <div className="text-[11px] text-muted">{user.role}</div>
            </div>
            {user.availableRoles && user.availableRoles.length > 1 && (
              <select
                aria-label="Switch active role"
                value={user.role}
                onChange={async (e) => {
                  const res = await apiFetch<{ user: MeUser }>('/auth/switch-role', {
                    method: 'POST',
                    body: JSON.stringify({ targetRole: e.target.value }),
                  });
                  setUser(res.user);
                  setActive('overview');
                  showToast(`Switched active role to ${res.user.role}`);
                }}
                className="rounded border border-border bg-bg px-2 py-1 text-xs font-medium"
              >
                {user.availableRoles.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={handleLogout}
              aria-label="Sign out"
              className="rounded-md border border-border p-2 text-muted hover:text-danger"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-text">{currentItem.label}</h1>
          </div>

          {currentItem.id === 'overview' && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <StatCard label="Enrolled Students" value={stats?.students ?? 0} hint="Active across sections" />
                <StatCard label="Admissions Enquiries" value={stats?.enquiries ?? 0} hint="Pipeline leads" />
                <StatCard label="Pending Fee Invoices" value={stats?.pendingFees ?? 0} hint="Accounts counter" />
                <StatCard label="Open Complaints" value={stats?.openComplaints ?? 0} hint="Campus & hostel tickets" />
              </div>
              <div className="rounded-lg border border-border bg-surface p-5">
                <h2 className="text-base font-semibold text-text">Welcome, {user.fullName}</h2>
                <p className="mt-1 text-sm text-muted">
                  Signed in as <strong>{user.role}</strong>. All data is isolated to your institution via API guards and PostgreSQL Row-Level Security.
                </p>
              </div>
            </div>
          )}

          {currentItem.id === 'super-admin' && <FoundationView mode="super-admin" onToast={showToast} />}
          {currentItem.id === 'accounts' && <FoundationView mode="accounts" onToast={showToast} />}
          {currentItem.id === 'security' && <FoundationView mode="profile" onToast={showToast} />}
          {currentItem.id === 'crm' && <CrmView onToast={showToast} />}
          {currentItem.id === 'people' && <PeopleSetupView role={user.role} onToast={showToast} />}
          {currentItem.id === 'attendance' && <AttendanceView role={user.role} onToast={showToast} />}
          {currentItem.id === 'marks' && <MarksView role={user.role} onToast={showToast} />}
          {['fees', 'complaints', 'mess', 'audit'].includes(currentItem.id) && (
            <ServicesView section={currentItem.id as 'fees' | 'complaints' | 'mess' | 'audit'} role={user.role} onToast={showToast} />
          )}
        </main>
      </div>

      {toast && (
        <div role="status" className="fixed bottom-4 right-4 z-50 rounded-md border border-border bg-text px-4 py-2.5 text-xs font-medium text-surface">
          {toast}
        </div>
      )}
    </div>
  );
}
