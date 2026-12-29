import React from 'react';
import Link from 'next/link';
import { APP_VERSION } from '@campusone/shared-types';
import { PEC_PUBLIC, STATUTORY_COMMITTEES } from '../../../data/publicSiteData';

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-[10px] border border-border bg-surface p-7">
        <h2 className="text-lg font-bold text-text">About Campusone</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Campusone is an independent higher-education SaaS company providing multi-tenant College ERP, Admissions CRM, Digital Marketing, and CampChamp AI solutions. Prathyusha Engineering College (PEC01) runs as an independent institutional tenant with dedicated policies and branding.
        </p>
      </div>

      <div className="rounded-[10px] border border-border bg-surface p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-primary">{PEC_PUBLIC.badge}</div>
          <span className="rounded-[10px] border border-border bg-bg px-2.5 py-1 text-[11px] font-medium text-muted">
            CampusOne Platform v{APP_VERSION}
          </span>
        </div>
        <h1 className="mt-2 text-2xl font-bold text-text">About {PEC_PUBLIC.name}</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          Established in 2001 in Aranvayalkuppam, Tiruvallur, {PEC_PUBLIC.name} is an Autonomous Institution affiliated to Anna University, Chennai, approved by AICTE, New Delhi, and accredited by NBA for eligible engineering programmes.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          As an autonomous institution, academic curricula, assessment frameworks, and graduation criteria are governed through institutional councils including the Governing Council, Academic Council, and Boards of Studies.
        </p>
      </div>

      <section className="rounded-xl border border-border bg-surface p-7">
        <h2 className="text-lg font-bold text-text">Institutional Governance &amp; Statutory Committees</h2>
        <p className="mt-1 text-xs text-muted">Official bodies &amp; campus cells active at Prathyusha Engineering College.</p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STATUTORY_COMMITTEES.map((committee) => (
            <div key={committee} className="rounded-lg border border-border bg-bg p-3.5 text-sm font-semibold text-text">
              {committee}
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link href="/admissions" className="rounded-lg bg-primary px-5 py-2.5 text-xs font-semibold text-white">
          Explore Admissions
        </Link>
        <Link href="/contact" className="rounded-lg border border-border bg-surface px-5 py-2.5 text-xs font-semibold text-text hover:border-primary">
          Campus Address &amp; Helpline
        </Link>
      </div>
    </div>
  );
}
