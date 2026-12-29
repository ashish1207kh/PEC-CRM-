'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { APP_VERSION, Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';

interface PlatformAuthUser {
  sub: string;
  institutionId: string;
  fullName: string;
  email: string;
  role: Role;
}

const NAV_GROUPS = [
  {
    group: 'SaaS Operations',
    items: [
      { href: '/platform/dashboard', label: 'Dashboard' },
      { href: '/platform/colleges', label: 'Colleges & Lifecycle' },
      { href: '/platform/colleges/new', label: '+ Onboard College' },
      { href: '/platform/subscriptions', label: 'Subscriptions & Modules' },
      { href: '/platform/plans', label: 'Commercial Plans' },
      { href: '/platform/domains', label: 'Custom Domains' },
    ],
  },
  {
    group: 'Billing & Revenue',
    items: [
      { href: '/platform/billing', label: 'Billing Overview' },
      { href: '/platform/invoices', label: 'GST Invoices (PDF)' },
      { href: '/platform/payments', label: 'Payments & Credit Notes' },
      { href: '/platform/profitability', label: 'Profitability Engine' },
      { href: '/platform/revenue', label: 'Revenue & Add-Ons' },
      { href: '/platform/expenses', label: 'Company Expenses' },
      { href: '/platform/unit-economics', label: 'Cost-Based Pricing' },
      { href: '/platform/customer-profitability', label: 'Customer Margins' },
      { href: '/platform/forecasting', label: '3–5 Yr Forecasting' },
    ],
  },
  {
    group: 'Growth, Usage & Trust',
    items: [
      { href: '/platform/analytics', label: 'Sales CRM Pipeline' },
      { href: '/platform/renewals', label: 'Renewals' },
      { href: '/platform/usage', label: 'Usage Metering' },
      { href: '/platform/storage', label: 'Storage Quotas' },
      { href: '/platform/communications', label: 'Comms Usage' },
      { href: '/platform/support', label: 'Support Tickets' },
      { href: '/platform/security', label: 'Security & Isolation' },
      { href: '/platform/audit', label: 'Platform Audit' },
      { href: '/platform/health', label: 'Service Health' },
      { href: '/platform/releases', label: 'Releases' },
      { href: '/platform/settings', label: 'Company Settings' },
    ],
  },
];

export function PlatformShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/platform/dashboard';
  const router = useRouter();
  const [user, setUser] = useState<PlatformAuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<PlatformAuthUser>('/auth/me', { cache: 'no-store' })
      .then((me) => {
        if (active) {
          setUser(me);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) router.replace('/login');
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm text-[#555555]">
        Loading Campusone Platform Console...
      </main>
    );
  }

  if (!user || user.role !== Role.PLATFORM_OWNER) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
        <div className="max-w-md rounded-[10px] border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-lg font-bold text-[#0F172A]">Platform Owner Access Restricted (403)</h1>
          <p className="mt-2 text-xs text-[#555555]">
            Only authorized Campusone company Platform Owner accounts may open /platform consoles.
          </p>
          <Link href="/workspaces" className="mt-4 inline-block rounded-[10px] bg-[#981A1E] px-4 py-2 text-xs font-semibold text-white">
            Return to My Workspace
          </Link>
        </div>
      </main>
    );
  }

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#0F172A]">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white md:flex md:flex-col">
        <div className="border-b border-slate-200 px-5 py-4">
          <Link href="/platform/dashboard" className="text-lg font-bold text-[#981A1E]">
            Campusone SaaS
          </Link>
          <div className="text-[11px] text-[#555555]">Platform Admin • v{APP_VERSION}</div>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto p-3 text-xs">
          {NAV_GROUPS.map((g) => (
            <div key={g.group} className="space-y-1">
              <div className="px-3 text-[10px] font-bold uppercase tracking-wider text-[#555555]">{g.group}</div>
              {g.items.map((it) => {
                const active = pathname === it.href;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    className={`block rounded-[10px] px-3 py-2 font-medium transition ${
                      active ? 'bg-[#981A1E] text-white' : 'text-[#0F172A] hover:bg-slate-100'
                    }`}
                  >
                    {it.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
          <div className="text-sm font-semibold text-[#0F172A]">
            Campusone Platform Control Plane
          </div>
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#555555]">{user.fullName}</span>
            <Link href="/super-admin" className="rounded-[10px] border border-slate-300 px-3 py-1.5 font-medium">
              Legacy /super-admin
            </Link>
            <button
              type="button"
              onClick={async () => {
                await apiFetch('/auth/logout', { method: 'POST' }).catch(() => {});
                router.replace('/login');
              }}
              className="rounded-[10px] border border-red-200 px-3 py-1.5 font-medium text-red-700"
            >
              Sign out
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 p-6">{children}</main>
      </div>
    </div>
  );
}
