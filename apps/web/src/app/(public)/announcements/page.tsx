import React from 'react';
import Link from 'next/link';
import { ANNOUNCEMENTS_LIST } from '../../../data/publicSiteData';
import { PublicLiveContentFeed } from '../../../components/public/PublicLiveFeed';

export default function AnnouncementsPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Official Announcements &amp; Circulars</h1>
        <p className="mt-1 text-sm text-muted">Verified public announcements from Prathyusha Engineering College.</p>
      </div>
      <PublicLiveContentFeed filter="ANNOUNCEMENT" />
      <PublicLiveContentFeed filter="WEBSITE" />
      <div className="space-y-4">
        {ANNOUNCEMENTS_LIST.map((a) => (
          <div key={a.id} className="rounded-xl border border-border bg-surface p-5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-primary">{a.tag}</span>
              <span className="text-muted">{a.date}</span>
            </div>
            <h2 className="mt-2 text-base font-bold text-text">{a.title}</h2>
            <p className="mt-1 text-xs text-muted">{a.summary}</p>
            <Link href={a.href} className="mt-3 inline-block text-xs font-semibold text-primary hover:underline">
              Open notice details →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}
