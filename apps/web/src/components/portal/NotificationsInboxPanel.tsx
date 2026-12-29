'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Archive, Bell, CheckCheck, Mail, Search } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface InboxItem {
  id: string;
  category: string;
  priority: string;
  title: string;
  body: string;
  actionUrl?: string | null;
  read: boolean;
  archived: boolean;
  createdAt: string;
}

interface ContactProfile {
  primaryEmail: string;
  alternativeEmail: string | null;
  countryCode: string;
  mobileNumber: string | null;
  smsNumber: string | null;
  whatsappNumber: string | null;
  sameAsMobile: boolean;
  preferredLang: string;
  preferredChannel: string;
  transactionalConsent: boolean;
  marketingConsent: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  emergencyOverride: boolean;
}

const CATEGORIES = ['ALL', 'UNREAD', 'ACADEMIC', 'FEE', 'ADMISSION', 'SECURITY', 'SYSTEM', 'ARCHIVED'];

export function NotificationsInboxPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [tab, setTab] = useState<'inbox' | 'contacts'>('inbox');
  const [filterCat, setFilterCat] = useState('ALL');
  const [q, setQ] = useState('');
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [contact, setContact] = useState<ContactProfile | null>(null);
  const [savingContact, setSavingContact] = useState(false);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (filterCat === 'UNREAD') qs.set('unreadOnly', 'true');
      else if (filterCat === 'ARCHIVED') qs.set('archived', 'true');
      else if (filterCat !== 'ALL') qs.set('category', filterCat);
      if (q.trim()) qs.set('q', q.trim());

      const res = await apiFetch<{ items: InboxItem[]; unreadCount: number }>(`/communications/inbox?${qs.toString()}`);
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [filterCat, q]);

  useEffect(() => {
    void loadInbox();
    apiFetch<ContactProfile>('/communications/contacts').then(setContact).catch(() => {});
  }, [loadInbox]);

  async function markAllRead() {
    await apiFetch('/communications/inbox/read-all', { method: 'POST' });
    onToast('All unread notifications marked read');
    void loadInbox();
  }

  async function markOneRead(id: string) {
    await apiFetch(`/communications/inbox/${id}/read`, { method: 'PATCH', body: JSON.stringify({ read: true }) });
    void loadInbox();
  }

  async function archiveOne(id: string) {
    await apiFetch(`/communications/inbox/${id}/archive`, { method: 'PATCH', body: JSON.stringify({ archived: true }) });
    onToast('Notification archived');
    void loadInbox();
  }

  async function saveContacts(e: React.FormEvent) {
    e.preventDefault();
    if (!contact) return;
    setSavingContact(true);
    try {
      const saved = await apiFetch<ContactProfile>('/communications/contacts', {
        method: 'PATCH',
        body: JSON.stringify(contact),
      });
      setContact(saved);
      onToast('Communication channels & consent saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save preferences');
    } finally {
      setSavingContact(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`inline-flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-semibold ${
              tab === 'inbox' ? 'bg-primary text-white' : 'bg-bg text-text'
            }`}
          >
            <Bell className="h-4 w-4" aria-hidden="true" />
            Communication Inbox ({unreadCount} unread)
          </button>
          <button
            type="button"
            onClick={() => setTab('contacts')}
            className={`inline-flex items-center gap-2 rounded-[10px] px-3.5 py-2 text-xs font-semibold ${
              tab === 'contacts' ? 'bg-primary text-white' : 'bg-bg text-text'
            }`}
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            Contact &amp; Channel Preferences
          </button>
        </div>
        {tab === 'inbox' && unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-text hover:bg-hover"
          >
            <CheckCheck className="h-4 w-4 text-success" aria-hidden="true" />
            Mark All Read
          </button>
        )}
      </div>

      {tab === 'inbox' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setFilterCat(c)}
                  className={`rounded-[10px] border px-2.5 py-1 text-xs font-semibold ${
                    filterCat === c ? 'border-primary bg-selected text-primary' : 'border-border bg-surface text-muted'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
              <input
                type="search"
                aria-label="Search notifications"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search inbox..."
                className="w-full rounded-[10px] border border-border bg-surface py-1.5 pl-9 pr-3 text-sm text-text"
              />
            </div>
          </div>

          <div className="space-y-2" aria-live="polite">
            {loading ? (
              <div className="rounded-[10px] border border-border bg-surface p-6 text-center text-xs text-muted">Loading inbox...</div>
            ) : items.length === 0 ? (
              <div className="rounded-[10px] border border-border bg-surface p-8 text-center text-xs text-muted">
                No notifications match this filter.
              </div>
            ) : (
              items.map((item) => (
                <div
                  key={item.id}
                  className={`flex flex-wrap items-start justify-between gap-3 rounded-[10px] border p-4 ${
                    item.read ? 'border-border bg-surface' : 'border-primary/40 bg-selected/40'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-[10px] border border-border bg-bg px-2 py-0.5 text-[10px] font-bold text-text">{item.category}</span>
                      {!item.read && <span className="rounded-[10px] bg-accent-orange px-2 py-0.5 text-[10px] font-bold text-[#0F172A]">Unread</span>}
                      <span className="text-[11px] text-muted">{new Date(item.createdAt).toLocaleString('en-IN')}</span>
                    </div>
                    <h3 className="text-sm font-bold text-text">{item.title}</h3>
                    <p className="text-xs text-muted">{item.body}</p>
                    {item.actionUrl && (
                      <Link href={item.actionUrl} className="inline-block text-xs font-semibold text-primary hover:underline">
                        Open Related Screen &rarr;
                      </Link>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {!item.read && (
                      <button type="button" onClick={() => void markOneRead(item.id)} className="rounded-[10px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-hover">
                        Mark Read
                      </button>
                    )}
                    {!item.archived && (
                      <button type="button" onClick={() => void archiveOne(item.id)} aria-label="Archive notification" className="rounded-[10px] border border-border bg-surface p-1.5 text-muted hover:text-text">
                        <Archive className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        contact && (
          <form onSubmit={saveContacts} className="grid gap-4 rounded-[10px] border border-border bg-surface p-5 sm:grid-cols-2">
            <div>
              <label htmlFor="c-primary" className="block text-xs font-medium text-muted">Primary Institutional Email (Read-only)</label>
              <input id="c-primary" readOnly value={contact.primaryEmail} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-muted" />
            </div>
            <div>
              <label htmlFor="c-alt" className="block text-xs font-medium text-text">Alternative Email</label>
              <input id="c-alt" type="email" value={contact.alternativeEmail || ''} onChange={(e) => setContact({ ...contact, alternativeEmail: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text" />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label htmlFor="c-cc" className="block text-xs font-medium text-text">Code</label>
                <input id="c-cc" value={contact.countryCode} onChange={(e) => setContact({ ...contact, countryCode: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text" />
              </div>
              <div className="col-span-2">
                <label htmlFor="c-mob" className="block text-xs font-medium text-text">Mobile Number</label>
                <input id="c-mob" value={contact.mobileNumber || ''} onChange={(e) => setContact({ ...contact, mobileNumber: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text" />
              </div>
            </div>
            <div>
              <label htmlFor="c-pref-ch" className="block text-xs font-medium text-text">Preferred Channel Priority</label>
              <select id="c-pref-ch" value={contact.preferredChannel} onChange={(e) => setContact({ ...contact, preferredChannel: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text">
                <option value="IN_APP">In-App Notification (Zero Cost Default)</option>
                <option value="PUSH">Mobile Push Notification</option>
                <option value="EMAIL">Institutional / Verified Email</option>
                <option value="WHATSAPP">WhatsApp Business (Where Permitted)</option>
                <option value="SMS">SMS (Urgent Fallback)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs text-text sm:col-span-2">
              <input type="checkbox" checked={contact.sameAsMobile} onChange={(e) => setContact({ ...contact, sameAsMobile: e.target.checked })} className="h-4 w-4 accent-primary" />
              <span>Use same mobile number for SMS and WhatsApp</span>
            </label>
            {!contact.sameAsMobile && (
              <>
                <div>
                  <label htmlFor="c-sms" className="block text-xs font-medium text-text">Dedicated SMS Number</label>
                  <input id="c-sms" value={contact.smsNumber || ''} onChange={(e) => setContact({ ...contact, smsNumber: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text" />
                </div>
                <div>
                  <label htmlFor="c-wa" className="block text-xs font-medium text-text">Dedicated WhatsApp Number</label>
                  <input id="c-wa" value={contact.whatsappNumber || ''} onChange={(e) => setContact({ ...contact, whatsappNumber: e.target.value })} className="mt-1 w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-sm text-text" />
                </div>
              </>
            )}
            <label className="flex items-center gap-2 text-xs text-text">
              <input type="checkbox" checked={contact.transactionalConsent} onChange={(e) => setContact({ ...contact, transactionalConsent: e.target.checked })} className="h-4 w-4 accent-primary" />
              <span>Receive academic, fee &amp; attendance transactional notices</span>
            </label>
            <label className="flex items-center gap-2 text-xs text-text">
              <input type="checkbox" checked={contact.marketingConsent} onChange={(e) => setContact({ ...contact, marketingConsent: e.target.checked })} className="h-4 w-4 accent-primary" />
              <span>Opt in to optional campus events &amp; outreach updates</span>
            </label>
            <div className="sm:col-span-2">
              <button type="submit" disabled={savingContact} className="rounded-[10px] bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
                {savingContact ? 'Saving...' : 'Save Contact Preferences'}
              </button>
            </div>
          </form>
        )
      )}
    </div>
  );
}
