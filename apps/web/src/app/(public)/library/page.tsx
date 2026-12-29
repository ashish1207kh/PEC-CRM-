import React from 'react';
import Link from 'next/link';

export default function LibraryPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">Central Library</h1>
        <p className="mt-2 text-sm text-muted">
          The Central Library supports UG, PG, and research programmes with textbooks, reference handbooks, technical periodicals, digital databases, and quiet study space.
        </p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Issue &amp; Digital Catalogue</h2>
            <p className="mt-1 text-xs text-muted">Students and faculty check active holdings, borrow history, and due dates after signing in to Campusone.</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <h2 className="text-sm font-bold text-text">Library Policies</h2>
            <p className="mt-1 text-xs text-muted">Exact borrowing quotas and overdue rules are governed by approved Library Policy in Campusone.</p>
          </div>
        </div>
        <Link href="/login" className="mt-5 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
          Sign In for Library Access
        </Link>
      </div>
    </div>
  );
}
