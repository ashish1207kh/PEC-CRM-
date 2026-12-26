'use client';

import React, { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, PhoneCall, Send } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Button, Drawer, StatCard, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

interface LeadItem {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  source: string;
  courseInterest: string;
  stage: 'NEW' | 'CONTACTED' | 'VISIT' | 'APPLIED' | 'ADMITTED' | 'LOST';
  followUpAt?: string | null;
  notes?: string | null;
  contactOptOut?: boolean;
  handoffStatus?: string | null;
  activities?: Array<{ id: string; activityType: string; summary: string; createdAt: string }>;
}

interface QueueResponse {
  today: LeadItem[];
  overdue: LeadItem[];
  upcoming: LeadItem[];
  allAssigned: LeadItem[];
  summary: { total: number; today: number; overdue: number; handedOff: number };
}

export function AdmissionCounsellorPanel({ onToast }: { onToast: (msg: string) => void }) {
  const [queue, setQueue] = useState<QueueResponse | null>(null);
  const [bucket, setBucket] = useState<'today' | 'overdue' | 'upcoming' | 'allAssigned'>('allAssigned');
  const [selectedLead, setSelectedLead] = useState<LeadItem | null>(null);
  const [actType, setActType] = useState<'CALL' | 'NOTE' | 'FOLLOW_UP' | 'VISIT' | 'SUPPRESSION'>('CALL');
  const [summary, setSummary] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const q = await apiFetch<QueueResponse>('/crm/counsellor/queue');
      setQueue(q);
      if (selectedLead) {
        const refreshed = q.allAssigned.find((l) => l.id === selectedLead.id);
        setSelectedLead(refreshed ?? null);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load assigned lead queue');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  if (loading || !queue) {
    return <div className="rounded-xl border border-border bg-surface p-6 text-xs text-muted">Loading assigned counselling queue...</div>;
  }

  const list = queue[bucket];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="My Assigned Leads" value={queue.summary.total} hint="Strictly scoped to your queue" />
        <StatCard label="Due Today" value={queue.summary.today} hint="Scheduled follow-ups" />
        <StatCard label="Overdue" value={queue.summary.overdue} hint="Contact soon" />
        <StatCard label="Handed Off" value={queue.summary.handedOff} hint="Sent for review" />
      </div>

      <Tabs
        tabs={[
          { id: 'allAssigned', label: `My Leads (${queue.allAssigned.length})` },
          { id: 'today', label: `Today (${queue.today.length})` },
          { id: 'overdue', label: `Overdue (${queue.overdue.length})` },
          { id: 'upcoming', label: `Upcoming (${queue.upcoming.length})` },
        ]}
        active={bucket}
        onChange={(id) => setBucket(id as typeof bucket)}
      />

      {list.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface p-8 text-center text-xs text-muted">
          No assigned leads in this queue view.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((lead) => (
            <div key={lead.id} className="rounded-xl border border-border bg-surface p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-bold text-text">{lead.applicantName}</div>
                  <div className="text-xs text-muted">{lead.courseInterest} • {lead.source}</div>
                  <div className="mt-1 text-xs text-muted">
                    {lead.contactOptOut ? 'Contact Opt-Out Active' : `${lead.phone} • ${lead.email}`}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge label={lead.stage} tone={lead.stage === 'LOST' ? 'danger' : 'primary'} />
                  {lead.handoffStatus && <StatusBadge label={lead.handoffStatus} tone="success" />}
                </div>
              </div>

              {lead.notes && <p className="rounded bg-bg p-2 text-xs text-muted">{lead.notes}</p>}

              <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <Button variant="secondary" onClick={() => setSelectedLead(lead)}>
                  <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" /> Log Activity
                </Button>
                {lead.stage !== 'LOST' && lead.stage !== 'ADMITTED' && (
                  <select
                    aria-label={`Change stage for ${lead.applicantName}`}
                    value={lead.stage}
                    onChange={async (e) => {
                      const nextStage = e.target.value;
                      let reason = '';
                      if (nextStage === 'LOST') {
                        reason = window.prompt('Required reason for Lost lead:') || '';
                        if (!reason.trim()) return;
                      }
                      try {
                        await apiFetch(`/crm/enquiries/${lead.id}/stage`, {
                          method: 'PATCH',
                          body: JSON.stringify({ stage: nextStage, ...(reason ? { lostReason: reason } : {}) }),
                        });
                        onToast(`Stage updated to ${nextStage}`);
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Stage update blocked');
                      }
                    }}
                    className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-xs"
                  >
                    {['NEW', 'CONTACTED', 'VISIT', 'APPLIED', 'LOST'].map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                )}
                {!lead.handoffStatus && lead.stage !== 'LOST' && lead.stage !== 'ADMITTED' && (
                  <Button
                    onClick={async () => {
                      try {
                        await apiFetch(`/crm/enquiries/${lead.id}/handoff`, {
                          method: 'POST',
                          body: JSON.stringify({ remarks: 'Counselling completed; ready for document verification' }),
                        });
                        onToast('Handed off to Admission Officer for conversion verification');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Handoff failed');
                      }
                    }}
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" /> Hand Off
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Drawer
        open={Boolean(selectedLead)}
        title={selectedLead ? `Counselling History • ${selectedLead.applicantName}` : 'Activity'}
        onClose={() => setSelectedLead(null)}
      >
        {selectedLead && (
          <div className="space-y-4">
            <form
              className="space-y-3 rounded-lg border border-border bg-bg p-3"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch(`/crm/enquiries/${selectedLead.id}/activities`, {
                    method: 'POST',
                    body: JSON.stringify({
                      activityType: actType,
                      summary,
                      ...(followUpDate ? { followUpAt: new Date(followUpDate).toISOString() } : {}),
                      ...(actType === 'SUPPRESSION' ? { contactOptOut: true } : {}),
                    }),
                  });
                  onToast('Activity logged cleanly');
                  setSummary('');
                  setFollowUpDate('');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Failed to log activity');
                }
              }}
            >
              <div className="flex flex-col gap-1">
                <label htmlFor="cns-act-type" className="text-xs font-medium text-muted">Activity Type</label>
                <select id="cns-act-type" value={actType} onChange={(e) => setActType(e.target.value as typeof actType)} className="rounded-lg border border-border bg-surface px-3 py-2 text-xs">
                  <option value="CALL">Phone Call Log</option>
                  <option value="FOLLOW_UP">Schedule Follow-up</option>
                  <option value="VISIT">Campus Visit</option>
                  <option value="NOTE">Counselling Note</option>
                  <option value="SUPPRESSION">Record Contact Refusal / Opt-Out</option>
                </select>
              </div>
              <TextInput id="cns-sum" label="Notes / Call Outcome" required value={summary} onChange={(e) => setSummary(e.target.value)} />
              <TextInput id="cns-dt" label="Next Follow-Up Date/Time (optional)" type="datetime-local" value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
              <Button type="submit"><CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Save Activity</Button>
            </form>

            <div className="space-y-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase text-muted">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Timeline
              </h4>
              {(selectedLead.activities ?? []).map((a) => (
                <div key={a.id} className="rounded-lg border border-border bg-surface p-2.5 text-xs">
                  <div className="font-semibold text-primary">{a.activityType}</div>
                  <div className="mt-0.5 text-text">{a.summary}</div>
                  <div className="mt-0.5 text-[11px] text-muted">{new Date(a.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
