'use client';

import React from 'react';
import Link from 'next/link';
import { Accessibility, ArrowRight, Globe, HelpCircle, KeyRound, ShieldCheck } from 'lucide-react';
import { APP_VERSION } from '@campusone/shared-types';
import { useAccessibility } from '../../components/a11y/AccessibilityProvider';
import { usePublicInstitutionProfile } from '../../lib/institution';

export default function WelcomePage() {
  const { institution } = usePublicInstitutionProfile('PEC01');
  const { prefs, openPanel, updatePrefs } = useAccessibility();

  return (
    <main className="flex min-h-screen flex-col bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <img src="/pec-logo.png" alt={institution.name} className="h-9 w-auto shrink-0 object-contain" />
            <div>
              <div className="text-sm font-bold text-text">CampusOne</div>
              <div className="text-xs text-muted">{institution.name}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="welcome-lang" className="sr-only">Language</label>
            <div className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-bg px-2.5 py-1.5 text-xs">
              <Globe className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
              <select
                id="welcome-lang"
                value={prefs.language}
                onChange={(e) => void updatePrefs({ language: e.target.value })}
                className="bg-transparent text-xs font-medium text-text focus:outline-none"
              >
                <option value="en">English</option>
                <option value="ta">Tamil Meta</option>
              </select>
            </div>
            <button
              type="button"
              onClick={openPanel}
              className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
            >
              <Accessibility className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Accessibility
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-10 sm:px-6">
        <section className="grid gap-8 rounded-[10px] border border-border bg-surface p-7 shadow-sm lg:grid-cols-12 lg:items-center">
          <div className="space-y-5 lg:col-span-7">
            <div className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-bg px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Prathyusha Engineering College &bull; On-Campus ERP
            </div>

            <h1 className="font-display text-3xl font-bold tracking-tight text-text sm:text-4xl">
              Welcome to CampusOne
            </h1>
            <p className="text-base font-medium text-secondary">
              Your college. Everything in one place.
            </p>

            <div className="grid gap-3 pt-2 sm:grid-cols-2">
              <Link
                href="/login"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[10px] bg-primary px-5 py-2.5 text-sm font-semibold text-white hover:opacity-95"
              >
                Sign In
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/activate"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[10px] border border-border bg-surface px-5 py-2.5 text-sm font-semibold text-text hover:border-primary"
              >
                <KeyRound className="h-4 w-4 text-primary" aria-hidden="true" />
                Activate Account
              </Link>
              <Link
                href="/login?google=1"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-text hover:border-primary"
              >
                Continue with Google
              </Link>
              <Link
                href="/help"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-[10px] border border-border bg-bg px-4 py-2 text-xs font-semibold text-text hover:border-primary"
              >
                <HelpCircle className="h-4 w-4 text-muted" aria-hidden="true" />
                Help &amp; Support
              </Link>
            </div>
          </div>

          <div className="rounded-[10px] border border-border bg-bg p-6 text-center lg:col-span-5">
            <img
              src="/pec-logo.png"
              alt="Prathyusha Engineering College emblem"
              className="mx-auto h-24 w-auto object-contain"
            />
            <div className="mt-4 text-sm font-bold text-text">{institution.name}</div>
            <div className="mt-1 text-xs text-muted">{institution.subtitle}</div>
            <div className="mt-4 flex justify-center gap-2 text-[11px]">
              <Link href="/about" className="font-semibold text-primary hover:underline">College Website</Link>
              <span className="text-muted">&bull;</span>
              <Link href="/admissions" className="font-semibold text-primary hover:underline">Admissions Enquiry</Link>
            </div>
          </div>
        </section>

        <footer className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
          <span>CampusOne Enterprise ERP &bull; v{APP_VERSION}</span>
          <span>WCAG 2.2 AA &bull; Keyboard &amp; Screen-Reader Ready</span>
        </footer>
      </div>
    </main>
  );
}
