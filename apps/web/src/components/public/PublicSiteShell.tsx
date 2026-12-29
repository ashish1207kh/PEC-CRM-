'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Lock, Mail, MapPin, Menu, Phone, ShieldCheck, X } from 'lucide-react';
import { PEC_PUBLIC } from '../../data/publicSiteData';
import { usePublicInstitutionProfile } from '../../lib/institution';

const TOP_NAV = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Departments', href: '/departments' },
  { label: 'Academics', href: '/academics' },
  { label: 'Admissions', href: '/admissions' },
  { label: 'Facilities', href: '/facilities' },
  { label: 'Placements', href: '/placements' },
  { label: 'Contact', href: '/contact' },
];

export function PublicSiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const [mobileOpen, setMobileOpen] = useState(false);
  const { institution } = usePublicInstitutionProfile('PEC01');

  const collegeName = institution?.name || PEC_PUBLIC.name;
  const collegePhone = institution?.phone || PEC_PUBLIC.phone;
  const collegeEmail = institution?.email || PEC_PUBLIC.email;
  const collegeAddress = institution?.address || PEC_PUBLIC.address;
  const tnea = institution?.tneaCode || PEC_PUBLIC.tneaCode;

  return (
    <div className="flex min-h-screen flex-col bg-bg text-text">
      <a
        href="#public-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 text-sm font-semibold text-white shadow-md"
      >
        Skip to main content
      </a>
      {/* Top Institutional Strip (PEC Crimson #981A1E) */}
      <div className="bg-primary text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-semibold">TNEA Counselling Code: {tnea}</span>
            <span className="hidden text-white/80 md:inline">•</span>
            <span className="hidden md:inline">{PEC_PUBLIC.badge}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/announcements" className="hover:underline">Announcements</Link>
            <Link href="/downloads" className="hover:underline">Downloads</Link>
            <Link href="/regulations" className="hover:underline">Regulations</Link>
          </div>
        </div>
      </div>

      {/* Main White Institutional Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-3">
            <img src="/pec-logo.png" alt={collegeName} className="h-10 w-auto shrink-0 object-contain" />
            <div className="hidden sm:block whitespace-nowrap">
              <div className="text-sm font-bold leading-tight text-text">{collegeName}</div>
              <div className="text-[11px] text-muted">Autonomous • Affiliated to Anna University</div>
            </div>
          </Link>

          <nav aria-label="Public website navigation" className="hidden items-center gap-1 lg:flex">
            {TOP_NAV.map((item) => {
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex min-h-[36px] items-center rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'bg-selected text-primary' : 'text-text hover:bg-hover hover:text-primary'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
            >
              <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Campusone Login</span>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-bg text-text lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <div className="border-t border-border bg-surface px-4 py-3 lg:hidden">
            <div className="grid grid-cols-2 gap-2">
              {TOP_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-md border px-3 py-2 text-xs font-semibold ${
                    pathname === item.href ? 'border-primary bg-selected text-primary' : 'border-border bg-bg text-text'
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main id="public-main-content" tabIndex={-1} className="flex-1 outline-none">{children}</main>

      {/* Deep Charcoal Footer matching official site */}
      <footer className="border-t border-border bg-[#181818] text-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4 sm:px-6">
          <div className="space-y-3">
            <div className="text-base font-bold">{collegeName}</div>
            <p className="text-xs leading-relaxed text-slate-300">{PEC_PUBLIC.affiliation}</p>
            <div className="inline-flex items-center gap-1.5 rounded border border-white/20 px-2.5 py-1 text-[11px] text-slate-200">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              Public Info Separated From Campusone ERP
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-semibold text-white">Academics & Campus</div>
            <div className="grid grid-cols-2 gap-1.5 text-slate-300">
              <Link href="/departments" className="hover:text-white">Departments</Link>
              <Link href="/regulations" className="hover:text-white">Regulations</Link>
              <Link href="/academic-calendar" className="hover:text-white">Academic Calendar</Link>
              <Link href="/library" className="hover:text-white">Library</Link>
              <Link href="/hostel" className="hover:text-white">Hostel</Link>
              <Link href="/transport" className="hover:text-white">Transport</Link>
              <Link href="/events" className="hover:text-white">Events</Link>
              <Link href="/downloads" className="hover:text-white">Downloads</Link>
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="font-semibold text-white">Campusone Portals</div>
            <div className="flex flex-col gap-1.5 text-slate-300">
              <Link href="/login" className="font-semibold text-amber-200 hover:underline">Sign In (Student, Parent, Faculty & Staff)</Link>
              <Link href="/activate" className="hover:text-white">First-Time Account Activation</Link>
              <Link href="/preview" className="hover:text-white">Role Directory</Link>
              <Link href="/admissions" className="hover:text-white">Admission Enquiry</Link>
            </div>
          </div>

          <div className="space-y-2 text-xs text-slate-300">
            <div className="font-semibold text-white">Contact Campus</div>
            <div className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-200" aria-hidden="true" />
              <span>{collegeAddress}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-3.5 w-3.5 shrink-0 text-amber-200" aria-hidden="true" />
              <span>{collegePhone}</span>
            </div>
            <div className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 shrink-0 text-amber-200" aria-hidden="true" />
              <span>{collegeEmail}</span>
            </div>
          </div>
        </div>
        <div className="border-t border-white/10 px-4 py-3 text-center text-[11px] text-slate-400">
          {collegeName} • Campusone Institutional ERP Platform • Public Portal
        </div>
      </footer>
    </div>
  );
}
