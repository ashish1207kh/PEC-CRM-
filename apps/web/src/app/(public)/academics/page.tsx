import React from 'react';
import Link from 'next/link';
import { CENTRES_OF_EXCELLENCE } from '../../../data/publicSiteData';

export default function AcademicsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">Autonomous Academics &amp; Centres of Excellence</h1>
        <p className="mt-2 text-sm text-muted">
          Prathyusha Engineering College follows outcome-based engineering education under Anna University affiliation and institutional Boards of Studies.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <Link href="/regulations" className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
            View Regulations (R2024)
          </Link>
          <Link href="/academic-calendar" className="rounded-lg border border-border bg-bg px-4 py-2 text-xs font-semibold text-text hover:border-primary">
            Academic Calendar
          </Link>
        </div>
      </div>

      <section className="space-y-4">
        <h2 className="text-lg font-bold text-text">Industry Centres of Excellence &amp; Advanced Laboratories</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CENTRES_OF_EXCELLENCE.map((c) => (
            <div key={c.name} className="rounded-xl border border-border bg-surface p-5">
              <h3 className="text-sm font-bold text-text">{c.name}</h3>
              <p className="mt-1 text-xs text-muted">{c.area}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
