'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { APP_VERSION } from '@campusone/shared-types';
import { CORPORATE_PRIMARY_NAV } from '@campusone/ui';

export function CompanyShell({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);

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
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight text-[#981A1E] text-xl">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#981A1E] text-sm font-bold text-white">
              C
            </span>
            <span>Campusone</span>
          </Link>

          <nav aria-label="Company navigation" className="hidden items-center gap-1 lg:flex">
            {CORPORATE_PRIMARY_NAV.map((item) => (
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
              href="/login"
              className="hidden rounded-[10px] border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:border-[#981A1E] sm:inline-flex"
            >
              Sign In
            </Link>
            <Link
              href="/book-demo"
              className="rounded-[10px] bg-[#981A1E] px-4 py-2 text-xs font-semibold text-white transition hover:opacity-95"
            >
              Book a Demo
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] border border-slate-200 bg-white text-[#0F172A] lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 lg:hidden">
            <nav className="grid gap-1 text-sm">
              {CORPORATE_PRIMARY_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-[10px] px-3 py-2.5 font-semibold text-[#0F172A] hover:bg-slate-100"
                >
                  {item.label}
                </Link>
              ))}
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="mt-2 rounded-[10px] border border-slate-300 px-3 py-2.5 text-center font-semibold text-[#0F172A]"
              >
                Sign In to Your Institution
              </Link>
            </nav>
          </div>
        )}
      </header>

      <main id="company-main" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-[#0F172A] text-slate-300">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
          <div className="space-y-2.5">
            <div className="text-base font-bold text-white">Campusone</div>
            <p className="text-xs leading-relaxed text-slate-400">
              Multi-tenant College ERP, Admissions CRM, CampChamp AI, and campus mobility software for higher-education institutions.
            </p>
            <p className="text-[11px] text-slate-400">Platform Release v{APP_VERSION}</p>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Products</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/products/erp" className="hover:text-white">Campusone ERP</Link>
              <Link href="/products/crm" className="hover:text-white">Admissions CRM</Link>
              <Link href="/products/campchamp" className="hover:text-white">CampChamp AI</Link>
              <Link href="/products/mobile" className="hover:text-white">Mobile Experience</Link>
              <Link href="/pricing" className="hover:text-white">Subscription Plans</Link>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Company &amp; Testing</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/about" className="hover:text-white">About Campusone</Link>
              <Link href="/customers" className="hover:text-white">Customers</Link>
              <Link href="/industries" className="hover:text-white">Industries</Link>
              <Link href="/resources" className="hover:text-white">Resources</Link>
              <Link href="/beta" className="hover:text-white">Beta Testing Gateway</Link>
              <Link href="/book-demo" className="hover:text-white">Book a Demo</Link>
              <Link href="/contact" className="hover:text-white">Contact Sales</Link>
            </div>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="font-semibold text-white">Trust &amp; Access</div>
            <div className="flex flex-col gap-1.5">
              <Link href="/login" className="hover:text-white">Find Your Institution</Link>
              <Link href="/security" className="hover:text-white">Security &amp; Tenant Isolation</Link>
              <Link href="/privacy" className="hover:text-white">Privacy Policy</Link>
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
