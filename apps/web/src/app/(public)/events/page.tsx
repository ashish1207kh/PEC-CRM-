import React from 'react';
import { EVENTS_LIST } from '../../../data/publicSiteData';
import { PublicLiveContentFeed } from '../../../components/public/PublicLiveFeed';

export default function EventsPublicPage() {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Campus Events &amp; Symposia</h1>
        <p className="mt-1 text-sm text-muted">Key recurring academic, technical, and student development milestones.</p>
      </div>
      <PublicLiveContentFeed filter="EVENT" />
      <div className="space-y-4">
        {EVENTS_LIST.map((ev) => (
          <div key={ev.title} className="rounded-xl border border-border bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-primary">{ev.category}</span>
              <span className="text-muted">{ev.date}</span>
            </div>
            <h2 className="mt-2 text-base font-bold text-text">{ev.title}</h2>
            <p className="mt-1 text-xs text-muted">{ev.details}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
