'use client';

import React, { useEffect, useState } from 'react';

export function PublicLiveContentFeed({ filter }: { filter: 'EVENT' | 'ANNOUNCEMENT' | 'WEBSITE' }) {
  const [items, setItems] = useState<Array<{ id: string; title: string; kind: string; startsAt?: string; createdAt?: string }>>([]);

  useEffect(() => {
    const apiBase = process.env.NEXT_PUBLIC_API_URL || '/api/v1';
    fetch(`${apiBase}/setup/public-content?institutionCode=PEC01`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (filter === 'EVENT') {
          setItems((data.announcements || []).filter((a: { kind: string }) => a.kind === 'EVENT'));
        } else if (filter === 'ANNOUNCEMENT') {
          setItems((data.announcements || []).filter((a: { kind: string }) => a.kind !== 'EVENT'));
        } else {
          setItems(data.websiteItems || []);
        }
      })
      .catch(() => {});
  }, [filter]);

  if (!items.length) return null;

  return (
    <div className="space-y-3 rounded-xl border border-primary/25 bg-selected/30 p-5">
      <div className="text-xs font-bold uppercase tracking-wider text-primary">Live Campus Updates</div>
      <div className="grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <div key={item.id} className="rounded-lg border border-border bg-surface p-3.5 text-sm">
            <div className="text-[11px] font-semibold text-primary">{item.kind}</div>
            <div className="mt-1 font-semibold text-text">{item.title}</div>
            {(item.startsAt || item.createdAt) && (
              <div className="mt-1 text-xs text-muted">
                {new Date(item.startsAt || item.createdAt || '').toLocaleDateString()}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
