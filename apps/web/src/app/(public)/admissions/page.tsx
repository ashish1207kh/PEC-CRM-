import React from 'react';
import Link from 'next/link';
import { PEC_PUBLIC } from '../../../data/publicSiteData';
import { PublicEnquiryForm } from '../../../components/public/PublicEnquiryForm';

export default function PublicAdmissionsPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="rounded-full bg-selected px-3 py-1 text-xs font-semibold text-primary">
              TNEA Counselling Code: {PEC_PUBLIC.tneaCode}
            </span>
            <h1 className="mt-3 text-2xl font-bold text-text">Admissions Information &amp; Enquiry</h1>
            <p className="mt-1.5 text-sm text-muted">
              Undergraduate (B.E. / B.Tech.), Lateral Entry, and Postgraduate (MBA &amp; M.Tech. Biotechnology) programmes at {PEC_PUBLIC.name}.
            </p>
          </div>
          <Link href="/login" className="rounded-lg border border-border bg-bg px-4 py-2 text-xs font-semibold text-text hover:border-primary">
            Admission Officer ERP Login →
          </Link>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">UG Engineering (B.E. / B.Tech.)</h2>
            <p className="mt-1 text-xs text-muted">10+2 Physics, Chemistry, Mathematics eligibility via Tamil Nadu Engineering Admissions (TNEA Code {PEC_PUBLIC.tneaCode}) &amp; Management Quota.</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Postgraduate (MBA &amp; M.Tech.)</h2>
            <p className="mt-1 text-xs text-muted">Admissions based on recognized undergraduate degree and TANCET / CEETA-PG / Consortium norms.</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Shri Sivaramayya Merit Scholarships</h2>
            <p className="mt-1 text-xs text-muted">Institutional merit scholarship tiers subject to official college trust guidelines (confirm eligibility at Admission Cell).</p>
          </div>
        </div>
      </div>

      <PublicEnquiryForm />
    </div>
  );
}
