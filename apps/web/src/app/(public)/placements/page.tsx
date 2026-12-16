import React from 'react';
import Link from 'next/link';

export default function PlacementsPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">Training &amp; Placement Cell</h1>
        <p className="mt-2 text-sm text-muted">
          The Training &amp; Placement Cell equips UG and PG students with technical coding training, communication skills, aptitude coaching, and campus recruitment drives.
        </p>
        <div className="mt-5 rounded-lg border border-border bg-bg p-4 text-xs text-muted">
          Audited placement drive schedules, CGPA/arrear eligibility criteria, and student registrations are managed live inside CampusOne by the Placement Officer without exposing private student records publicly.
        </div>
        <Link href="/login" className="mt-5 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
          Sign In for Drive Registration
        </Link>
      </div>
    </div>
  );
}
