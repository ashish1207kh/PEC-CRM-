'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, FileText, Globe, Megaphone } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Button, DataTable, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

export function WebsiteContentPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'website' | 'announcements' | 'holidays'>('announcements');
  const [websiteItems, setWebsiteItems] = useState<Array<{ id: string; title: string; kind: string; status: string }>>([]);
  const [announcements, setAnnouncements] = useState<Array<{ id: string; title: string; kind: string; status: string; startsAt: string }>>([]);
  const [holidays, setHolidays] = useState<Array<{ id: string; date: string; title: string }>>([]);

  const [webTitle, setWebTitle] = useState('');
  const [webKind, setWebKind] = useState<'PAGE' | 'DOWNLOAD' | 'REGULATION'>('DOWNLOAD');
  const [annTitle, setAnnTitle] = useState('');
  const [annKind, setAnnKind] = useState<'ANNOUNCEMENT' | 'EVENT' | 'CIRCULAR'>('ANNOUNCEMENT');
  const [holDate, setHolDate] = useState('');
  const [holTitle, setHolTitle] = useState('');

  async function load() {
    const [w, a, h] = await Promise.all([
      apiFetch<typeof websiteItems>('/setup/website-items').catch(() => []),
      apiFetch<typeof announcements>('/setup/announcements').catch(() => []),
      apiFetch<typeof holidays>('/setup/holidays').catch(() => []),
    ]);
    setWebsiteItems(w);
    setAnnouncements(a);
    setHolidays(h);
  }

  useEffect(() => {
    void load();
  }, []);

  return (
    <div className="space-y-5">
      <Tabs
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'announcements', label: `Events & Announcements (${announcements.length})` },
          { id: 'website', label: `Website & Downloads (${websiteItems.length})` },
          { id: 'holidays', label: `Academic Holidays (${holidays.length})` },
        ]}
      />

      {tab === 'announcements' && (
        <div className="space-y-4">
          <form
            className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/announcements', {
                  method: 'POST',
                  body: JSON.stringify({ title: annTitle, kind: annKind, publish: true }),
                });
                setAnnTitle('');
                onToast('Published live announcement to campus & public site');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Unable to publish announcement');
              }
            }}
          >
            <TextInput id="ann-t" label="Announcement / Event Title" required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Anna University Practical Exam Circular" />
            <div className="flex flex-col gap-1">
              <label htmlFor="ann-k" className="text-xs font-medium text-muted">Category</label>
              <select id="ann-k" value={annKind} onChange={(e) => setAnnKind(e.target.value as typeof annKind)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                <option value="ANNOUNCEMENT">Announcement</option>
                <option value="EVENT">Campus Event</option>
                <option value="CIRCULAR">Circular</option>
              </select>
            </div>
            <Button type="submit"><Megaphone className="h-4 w-4" aria-hidden="true" /> Publish Notice</Button>
          </form>

          <DataTable
            rows={announcements.map((a) => ({ ...a, starts: new Date(a.startsAt).toLocaleDateString() }))}
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'kind', label: 'Type' },
              { key: 'starts', label: 'Starts' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'PUBLISHED' ? 'success' : 'neutral'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'website' && (
        <div className="space-y-4">
          <form
            className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/website-items', {
                  method: 'POST',
                  body: JSON.stringify({ title: webTitle, kind: webKind, publish: true }),
                });
                setWebTitle('');
                onToast('Website item published');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Unable to save website item');
              }
            }}
          >
            <TextInput id="web-t" label="Page / Download Title" required value={webTitle} onChange={(e) => setWebTitle(e.target.value)} placeholder="PEC R2024 Academic Calendar PDF" />
            <div className="flex flex-col gap-1">
              <label htmlFor="web-k" className="text-xs font-medium text-muted">Kind</label>
              <select id="web-k" value={webKind} onChange={(e) => setWebKind(e.target.value as typeof webKind)} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                <option value="DOWNLOAD">Downloadable Document</option>
                <option value="REGULATION">Academic Regulation</option>
                <option value="PAGE">Website Notice Page</option>
              </select>
            </div>
            <Button type="submit"><Globe className="h-4 w-4" aria-hidden="true" /> Publish to Site</Button>
          </form>

          <DataTable
            rows={websiteItems}
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'kind', label: 'Kind' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'PUBLISHED' ? 'success' : 'neutral'} /> },
            ]}
          />
        </div>
      )}

      {tab === 'holidays' && (
        <div className="space-y-4">
          <form
            className="rounded-xl border border-border bg-surface p-4 flex flex-wrap items-end gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await apiFetch('/setup/holidays', {
                  method: 'POST',
                  body: JSON.stringify({ date: holDate, title: holTitle }),
                });
                setHolDate('');
                setHolTitle('');
                onToast('Holiday saved to Academic Calendar');
                await load();
              } catch (err) {
                onToast(err instanceof Error ? err.message : 'Unable to save holiday');
              }
            }}
          >
            <TextInput id="hol-d" label="Date" type="date" required value={holDate} onChange={(e) => setHolDate(e.target.value)} />
            <TextInput id="hol-t" label="Occasion" required value={holTitle} onChange={(e) => setHolTitle(e.target.value)} placeholder="Pongal / Republic Day" />
            <Button type="submit"><Calendar className="h-4 w-4" aria-hidden="true" /> Add Holiday</Button>
          </form>

          <DataTable
            rows={holidays.map((h) => ({ ...h, formattedDate: new Date(h.date).toLocaleDateString() }))}
            columns={[
              { key: 'formattedDate', label: 'Date' },
              { key: 'title', label: 'Holiday / Event' },
            ]}
          />
        </div>
      )}
    </div>
  );
}
