'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, Building2, HelpCircle, Search, ShieldCheck } from 'lucide-react';
import { APP_VERSION } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';

interface ResolvedInstitution {
  found: boolean;
  code: string;
  name: string;
  shortName: string;
  brandColor: string;
  brandLogo?: string | null;
  loginPath: string;
  erpPath: string;
  crmPath: string;
}

const RECENT_INST_KEY = 'campusone_recent_institution';

export function InstitutionDiscoveryScreen() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resolved, setResolved] = useState<ResolvedInstitution | null>(null);
  const [recent, setRecent] = useState<{ code: string; name: string } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_INST_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { code?: string; name?: string };
        if (parsed?.code && parsed?.name) {
          setRecent({ code: parsed.code, name: parsed.name });
        }
      }
    } catch {
      // Ignore malformed storage
    }
  }, []);

  async function handleLookup(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResolved(null);
    const q = query.trim();
    if (!q) {
      setError('Enter your college code or registered institutional domain.');
      return;
    }
    setLoading(true);
    try {
      const hit = await apiFetch<ResolvedInstitution>(
        `/public/saas/resolve-institution?query=${encodeURIComponent(q)}`,
      );
      setResolved(hit);
      router.push(hit.loginPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate an active institution for that code or domain.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#0F172A]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-bold text-[#981A1E] text-lg">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-[10px] bg-[#981A1E] text-xs font-bold text-white">C</span>
            <span>Campusone</span>
          </Link>
          <div className="flex items-center gap-3 text-xs">
            <Link href="/support" className="inline-flex items-center gap-1 font-medium text-[#555555] hover:text-[#981A1E]">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" /> Need help?
            </Link>
            <Link href="/" className="rounded-[10px] border border-slate-300 bg-white px-3 py-1.5 font-semibold text-[#0F172A] hover:border-[#981A1E]">
              Return to Campusone
            </Link>
          </div>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-12">
        <section className="w-full max-w-[460px] space-y-5">
          <div className="rounded-[10px] border border-slate-200 bg-white p-7 shadow-sm space-y-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#981A1E]">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" /> Central Institution Discovery
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold text-[#0F172A]">Find your institution</h1>
              <p className="mt-1 text-xs leading-relaxed text-[#555555]">
                Enter your college code or registered institution domain to open your college’s branded sign-in page.
              </p>
            </div>

            {error && (
              <div role="alert" className="rounded-[10px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleLookup} className="space-y-4">
              <div>
                <label htmlFor="inst-discovery-input" className="block text-xs font-semibold text-[#0F172A]">
                  College code or registered institutional domain
                </label>
                <div className="relative mt-1.5">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#555555]" aria-hidden="true" />
                  <input
                    id="inst-discovery-input"
                    required
                    autoFocus
                    placeholder="e.g. PEC01 or erp.yourcollege.edu.in"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    className="w-full rounded-[10px] border border-slate-300 bg-[#F8FAFC] py-2.5 pl-9 pr-3 text-sm text-[#0F172A] focus:border-[#981A1E] focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#981A1E] px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
              >
                {loading ? 'Verifying institution...' : 'Continue'} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </form>

            {resolved && (
              <div className="rounded-[10px] border border-emerald-200 bg-emerald-50 p-3.5 text-xs">
                <div className="font-semibold text-emerald-900">Verified: {resolved.name} ({resolved.code})</div>
                <Link href={resolved.loginPath} className="mt-1 inline-block font-semibold text-[#981A1E] hover:underline">
                  Open {resolved.code} Sign-In →
                </Link>
              </div>
            )}

            {recent && (
              <div className="border-t border-slate-200 pt-4">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#555555]">
                  Recently used on this device
                </div>
                <Link
                  href={`/college/${encodeURIComponent(recent.code)}/login`}
                  className="mt-2 flex items-center justify-between rounded-[10px] border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0F172A] transition hover:border-[#981A1E]"
                >
                  <span>{recent.name} ({recent.code})</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#981A1E]" aria-hidden="true" />
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs text-[#555555]">
              <Link href="/beta" className="font-semibold text-[#981A1E] hover:underline">
                Try Beta Sandbox Institutions →
              </Link>
              <Link href="/support" className="hover:underline">
                Need help?
              </Link>
            </div>
          </div>

          <div className="flex items-center justify-between px-1 text-[11px] text-[#555555]">
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#981A1E]" aria-hidden="true" />
              Tenant-isolated verification · v{APP_VERSION}
            </span>
            <Link href="/" className="hover:underline">Return to Campusone</Link>
          </div>
        </section>
      </div>
    </main>
  );
}
