'use client';

import React from 'react';
import { PEC_DEPARTMENTS } from '../../../data/publicSiteData';
import { usePublicInstitutionProfile } from '../../../lib/institution';

export default function DepartmentsPage() {
  const { departments } = usePublicInstitutionProfile('PEC01');
  const liveCodes = new Set(departments.map((d) => d.code.toUpperCase()));

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Academic Departments &amp; Programmes</h1>
        <p className="mt-1 text-sm text-muted">
          Official departments configured at Prathyusha Engineering College (Autonomous).
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {PEC_DEPARTMENTS.map((d) => (
          <div key={d.code} className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between">
              <span className="rounded bg-selected px-2.5 py-0.5 text-xs font-bold text-primary">{d.code}</span>
              <span className="text-[11px] font-semibold text-muted">
                {d.level} {liveCodes.has(d.code.toUpperCase()) ? '• ERP Synced' : ''}
              </span>
            </div>
            <h2 className="mt-3 text-base font-bold text-text">{d.name}</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-muted">{d.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
