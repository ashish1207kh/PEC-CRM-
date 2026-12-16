import React from 'react';
import Link from 'next/link';

export default function HostelPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">Residential Hostels &amp; Dining Mess</h1>
        <p className="mt-2 text-sm text-muted">
          Separate Boys and Girls hostels are located on campus with warden supervision, study support, dining facilities, and CampusOne digital grievance/mess-rating workflows.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Accommodation &amp; Warden Desk</h2>
            <p className="mt-1 text-xs text-muted">Room allocations, resident support, and hostel rule handbooks (confirm current room fee schedules at Admission / Accounts office).</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Hygiene &amp; Meal Quality</h2>
            <p className="mt-1 text-xs text-muted">Daily menus, student ratings, and kitchen hygiene inspections are tracked directly inside CampusOne ERP.</p>
          </div>
        </div>
        <Link href="/admissions" className="mt-5 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
          Enquire About Hostel Availability
        </Link>
      </div>
    </div>
  );
}
