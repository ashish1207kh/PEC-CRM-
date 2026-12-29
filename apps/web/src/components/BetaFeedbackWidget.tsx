'use client';

import React, { useState } from 'react';
import { MessageSquarePlus, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { apiFetch } from '../lib/api';

export function BetaFeedbackWidget({
  surface,
  institutionCode,
  actorRole,
}: {
  surface: string;
  institutionCode?: string;
  actorRole?: string;
}) {
  const pathname = usePathname() || '/';
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  const [category, setCategory] = useState('USABILITY');
  const [comment, setComment] = useState('');
  const [sending, setSending] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!comment.trim()) return;
    setSending(true);
    try {
      await apiFetch('/public/saas/feedback', {
        method: 'POST',
        body: JSON.stringify({
          surface,
          routePath: pathname,
          rating,
          category,
          comment: comment.trim(),
          institutionCode,
          actorRole,
        }),
      });
      setComment('');
      setDoneMsg('Thank you — your feedback is saved for review.');
      setTimeout(() => {
        setDoneMsg(null);
        setOpen(false);
      }, 1500);
    } catch (err) {
      setDoneMsg(err instanceof Error ? err.message : 'Unable to save feedback');
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-4 left-4 z-40">
      {!open ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-surface px-3 py-2 text-xs font-semibold text-text shadow-md transition hover:border-primary"
        >
          <MessageSquarePlus className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          <span>Beta Feedback</span>
        </button>
      ) : (
        <div className="w-80 rounded-[10px] border border-border bg-surface p-4 shadow-xl space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-text">Share Screen Feedback</div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close feedback">
              <X className="h-4 w-4 text-muted" />
            </button>
          </div>
          {doneMsg && (
            <div className="rounded-[8px] border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-medium text-emerald-800">
              {doneMsg}
            </div>
          )}
          <form onSubmit={handleSend} className="space-y-2.5 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                aria-label="Feedback category"
                className="rounded-[8px] border border-border bg-bg px-2 py-1.5 text-text"
              >
                <option value="USABILITY">Usability</option>
                <option value="DESIGN">Design</option>
                <option value="BUG">Issue / Bug</option>
                <option value="WORKFLOW">Workflow</option>
              </select>
              <select
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                aria-label="Rating"
                className="rounded-[8px] border border-border bg-bg px-2 py-1.5 text-text"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>{n} / 5 Stars</option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={`Notes for ${pathname}...`}
              className="w-full rounded-[8px] border border-border bg-bg px-2.5 py-2 text-text"
            />
            <button
              type="submit"
              disabled={sending}
              className="w-full rounded-[8px] bg-primary px-3 py-2 font-semibold text-white disabled:opacity-60"
            >
              {sending ? 'Saving...' : 'Submit Feedback'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
