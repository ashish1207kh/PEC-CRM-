import React from 'react';
import { R2024_HIGHLIGHTS } from '../../../data/publicSiteData';

export default function RegulationsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <span className="rounded-full bg-selected px-3 py-1 text-xs font-semibold text-primary">
          Autonomous Regulation R2024 (V2.0 Verified)
        </span>
        <h1 className="mt-3 text-2xl font-bold text-text">Academic Regulations &amp; Examination Rules</h1>
        <p className="mt-1.5 text-sm text-muted">
          Key verified rules from UG R2024 (`REGULATIONS2024ug.pdf`). Legacy batches (2023–24) and PG programmes (MBA / M.Tech) remain configurable per batch regulation in CampusOne Policy Engine.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {R2024_HIGHLIGHTS.map((item) => (
          <div key={item.label} className="rounded-xl border border-border bg-surface p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-primary">{item.label}</div>
            <div className="mt-2 text-sm text-text">{item.value}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
