import React from 'react';
import Link from 'next/link';

export default function TransportPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">College Bus &amp; Transport Services</h1>
        <p className="mt-2 text-sm text-muted">
          Prathyusha Engineering College operates dedicated campus buses connecting Poonamallee, Avadi, Anna Nagar, Ambattur, Tiruvallur, and nearby corridors.
        </p>
        <div className="mt-5 rounded-lg border border-border bg-bg p-4 text-xs text-muted">
          Exact stop timings and bus pass fees are confirmed with the Transport Office at admission. Authenticated students can view assigned routes inside CampusOne.
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Link href="/admissions" className="rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
            Ask Transport Details
          </Link>
          <Link href="/login" className="rounded-lg border border-border bg-bg px-4 py-2 text-xs font-semibold text-text hover:border-primary">
            Transport Manager Login
          </Link>
        </div>
      </div>
    </div>
  );
}
