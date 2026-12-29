import React from 'react';
import Link from 'next/link';
import { APP_VERSION } from '@campusone/shared-types';

const NAV_LINKS = [
  { href: '/features', label: 'Features' },
  { href: '/solutions', label: 'Solutions' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/clients', label: 'Clients' },
  { href: '/security', label: 'Security' },
  { href: '/integrations', label: 'Integrations' },
  { href: '/support', label: 'Support' },
];

export function CompanyShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <a
        href="#company-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[10px] focus:bg-[#981A1E] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold tracking-tight text-[#981A1E] text-xl">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#981A1E] text-sm font-bold text-white">
              C
            </span>
            <span>Campusone</span>
          </Link>

          <nav aria-label="Company navigation" className="hidden items-center gap-1 lg:flex">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-[10px] px-3 py-2 text-xs font-semibold text-[#555555] transition hover:bg-slate-100 hover:text-[#981A1E]"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              href="/book-demo"
              className="hidden rounded-[10px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#981A1E] sm:inline-flex"
            >
              Book Demo
            </Link>
            <Link
              href="/login"
              className="rounded-[10px] bg-[#981A1E] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main id="company-main" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-[#0F172A] text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="space-y-2">
            <div className="text-base font-bold text-white">Campusone</div>
            <p className="text-xs leading-relaxed text-slate-400">
              Multi-tenant College ERP, Admissions CRM, Digital Marketing, and CampChamp AI platform for higher-education institutions.
            </p>
            <p className="text-[11px] text-slate-400">Version {APP_VERSION}</p>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Solutions</div>
            <div className="flex flex-col gap-1">
              <Link href="/solutions/erp" className="hover:text-white">Academic &amp; Campus ERP</Link>
              <Link href="/solutions/admissions-crm" className="hover:text-white">Admissions CRM</Link>
              <Link href="/solutions/digital-marketing" className="hover:text-white">Digital Marketing</Link>
              <Link href="/solutions/campchamp" className="hover:text-white">CampChamp AI</Link>
              <Link href="/pricing" className="hover:text-white">Subscription Plans</Link>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Company &amp; Clients</div>
            <div className="flex flex-col gap-1">
              <Link href="/about" className="hover:text-white">About Campusone</Link>
              <Link href="/clients" className="hover:text-white">Approved Clients</Link>
              <Link href="/college/PEC01/login" className="hover:text-white">Prathyusha (PEC01) Login</Link>
              <Link href="/book-demo" className="hover:text-white">Book a Demo</Link>
              <Link href="/contact" className="hover:text-white">Contact Sales</Link>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Trust &amp; Governance</div>
            <div className="flex flex-col gap-1">
              <Link href="/security" className="hover:text-white">Security &amp; Tenant Isolation</Link>
              <Link href="/privacy" className="hover:text-white">Privacy &amp; DPDP</Link>
              <Link href="/terms" className="hover:text-white">Terms of Service</Link>
              <Link href="/refund-policy" className="hover:text-white">Refund Policy</Link>
              <Link href="/accessibility" className="hover:text-white">Accessibility</Link>
              <Link href="/system-status" className="hover:text-white">System Status</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
