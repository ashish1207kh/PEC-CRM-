'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Columns,
  Filter,
  List,
  Pencil,
  PhoneCall,
  Plus,
  Search,
  Ticket,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { usePublicInstitutionProfile } from '../../lib/institution';
import { DataTable, Modal, StateBanner, StatCard, StatusBadge } from '../ui';
import { Button, Drawer, SelectInput, TextInput } from '../DesignSystemComponents';
import { DocumentVaultPanel } from '../portal/DocumentVaultPanel';

interface Enquiry extends Record<string, unknown> {
  id: string;
  applicantName: string;
  email: string;
  phone: string;
  source: string;
  quota?: string;
  courseInterest: string;
  cutoffScore?: number | null;
  twelfthPct?: number | null;
  tneaRegNo?: string | null;
  city?: string | null;
  documentFileId?: string | null;
  stage: 'NEW' | 'CONTACTED' | 'VISIT' | 'APPLIED' | 'ADMITTED' | 'LOST';
  notes?: string;
  lostReason?: string;
  handoffStatus?: string | null;
  counsellorId?: string | null;
  followUpAt?: string;
  convertedStudent?: string;
  duplicateWarning?: boolean;
}

const STAGES: Enquiry['stage'][] = ['NEW', 'CONTACTED', 'VISIT', 'APPLIED', 'ADMITTED', 'LOST'];
const GENERIC_SOURCES = [
  'All Sources',
  'State / National Counselling',
  'Campus Walk-in',
  'Official Website',
  'PG Entrance Portal',
  'School Outreach',
  'Referral',
];
const PEC_SOURCES = [
  'All Sources',
  'TNEA Counselling (Code 1110)',
  'Campus Walk-in',
  'PEC Website',
  'TANCET / MBA Portal',
  'School Outreach',
  'Referral',
];
const GENERIC_QUOTAS = ['Counselling Quota', 'Management Quota', 'PG Entrance', 'Government Special Quota'];
const PEC_QUOTAS = ['TNEA Counselling', 'Management Quota', 'CEETA-PG / TANCET', '7.5% Govt School Quota'];

export function CrmView({ onToast, institutionCode = 'PEC01' }: { onToast: (msg: string) => void; institutionCode?: string }) {
  const SOURCES = institutionCode === 'PEC01' ? PEC_SOURCES : GENERIC_SOURCES;
  const QUOTAS = institutionCode === 'PEC01' ? PEC_QUOTAS : GENERIC_QUOTAS;
  const { programmes } = usePublicInstitutionProfile(institutionCode);
  const [enquiries, setEnquiries] = useState<Enquiry[]>([]);
  const [sections, setSections] = useState<Array<{ id: string; name: string }>>([]);
  const [counsellors, setCounsellors] = useState<Array<{ id: string; fullName: string; activeLeadsCount: number }>>([]);
  const [assignCounsellorId, setAssignCounsellorId] = useState('');
  const [mobileStage, setMobileStage] = useState<Enquiry['stage']>('NEW');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [sourceFilter, setSourceFilter] = useState('All Sources');
  const [createOpen, setCreateOpen] = useState(false);
  const [convertTarget, setConvertTarget] = useState<Enquiry | null>(null);
  const [lostTarget, setLostTarget] = useState<Enquiry | null>(null);
  const [lostReason, setLostReason] = useState('');
  const [detailTarget, setDetailTarget] = useState<Enquiry | null>(null);
  const [detailMode, setDetailMode] = useState<'view' | 'edit'>('view');
  const [editForm, setEditForm] = useState({
    applicantName: '',
    email: '',
    phone: '',
    source: 'Campus Walk-in',
    quota: 'TNEA Counselling',
    courseInterest: 'B.E. Computer Science & Engineering',
    cutoffScore: '',
    twelfthPct: '',
    tneaRegNo: '',
    city: '',
    notes: '',
  });
  const [dupBanner, setDupBanner] = useState(false);

  const [form, setForm] = useState({
    applicantName: '',
    email: '',
    phone: '',
    source: 'TNEA Counselling (Code 1110)',
    quota: 'TNEA Counselling',
    courseInterest: 'B.E. Computer Science & Engineering',
    cutoffScore: '',
    twelfthPct: '',
    tneaRegNo: '',
    city: '',
    notes: '',
    followUpAt: '',
  });
  const [savingAdmission,setSavingAdmission]=useState(false);
  const [activation,setActivation]=useState<string|null>(null);
  const [showC14Tools, setShowC14Tools] = useState(false);
  const [c14Csv, setC14Csv] = useState('Kavya Nair,kavya.nair.new@example.com,9840099112,Website,B.E. CSE');
  const [dupGroups, setDupGroups] = useState<Array<{ email: string; count: number; records: Array<{ id: string; applicantName: string; stage: string }> }>>([]);
  useEffect(()=>{
    if(!activation)return;
    const hide=()=>{if(document.hidden)setActivation(null)};
    document.addEventListener('visibilitychange',hide);
    const timer=setTimeout(()=>setActivation(null),120000);
    return ()=>{clearTimeout(timer);document.removeEventListener('visibilitychange',hide)};
  },[activation]);
  const [convForm, setConvForm] = useState({ sectionId: '', registerNumber: '' });

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [list, overview, counsList] = await Promise.all([
        apiFetch<Enquiry[]>('/crm/enquiries'),
        apiFetch<{ sections: Array<{ id: string; name: string }> }>('/setup/overview').catch(() => ({ sections: [] })),
        apiFetch<Array<{ id: string; fullName: string; activeLeadsCount: number }>>('/crm/counsellors').catch(() => []),
      ]);
      setEnquiries(list);
      setSections(overview.sections);
      setCounsellors(counsList);
      if (counsList[0] && !assignCounsellorId) setAssignCounsellorId(counsList[0].id);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load Admissions CRM');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enquiries.filter((e) => {
      if (sourceFilter !== 'All Sources' && e.source !== sourceFilter) return false;
      if (!q) return true;
      return (
        e.applicantName.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.phone.toLowerCase().includes(q) ||
        e.courseInterest.toLowerCase().includes(q)
      );
    });
  }, [enquiries, search, sourceFilter]);

  const stats = useMemo(() => {
    const total = enquiries.length;
    const admitted = enquiries.filter((e) => e.stage === 'ADMITTED').length;
    const open = enquiries.filter((e) => e.stage !== 'ADMITTED' && e.stage !== 'LOST').length;
    const rate = total > 0 ? Math.round((admitted / total) * 100) : 0;
    const active=enquiries.filter(e=>e.stage!=='ADMITTED'&&e.stage!=='LOST');
    const assigned=active.filter(e=>e.counsellorId).length;
    return { total,open,admitted,rate,assigned,scheduled:active.filter(e=>e.followUpAt).length };
  }, [enquiries]);

  function openEnquiryDrawer(item: Enquiry, mode: 'view' | 'edit' = 'view') {
    setDetailTarget(item);
    setDetailMode(mode);
    setEditForm({
      applicantName: item.applicantName,
      email: item.email,
      phone: item.phone,
      source: item.source,
      quota: item.quota ?? 'TNEA Counselling',
      courseInterest: item.courseInterest,
      cutoffScore: item.cutoffScore != null ? String(item.cutoffScore) : '',
      twelfthPct: item.twelfthPct != null ? String(item.twelfthPct) : '',
      tneaRegNo: item.tneaRegNo ?? '',
      city: item.city ?? '',
      notes: item.notes ?? '',
    });
  }

  async function handleSaveEnquiryEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!detailTarget) return;
    try {
      const updated = await apiFetch<Enquiry>(`/crm/enquiries/${detailTarget.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          applicantName: editForm.applicantName,
          email: editForm.email,
          phone: editForm.phone,
          source: editForm.source,
          quota: editForm.quota,
          courseInterest: editForm.courseInterest,
          cutoffScore: editForm.cutoffScore ? Number(editForm.cutoffScore) : null,
          twelfthPct: editForm.twelfthPct ? Number(editForm.twelfthPct) : null,
          tneaRegNo: editForm.tneaRegNo || null,
          city: editForm.city || null,
          notes: editForm.notes,
        }),
      });
      setDetailTarget(updated);
      setDetailMode('view');
      onToast(`Updated applicant details for ${updated.applicantName}`);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save applicant edits');
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await apiFetch<Enquiry>('/crm/enquiries', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          cutoffScore: form.cutoffScore ? Number(form.cutoffScore) : undefined,
          twelfthPct: form.twelfthPct ? Number(form.twelfthPct) : undefined,
          tneaRegNo: form.tneaRegNo || undefined,
          city: form.city || undefined,
        }),
      });
      setDupBanner(Boolean(created.duplicateWarning));
      onToast(created.duplicateWarning ? 'Enquiry added (matching email/phone detected)' : 'Enquiry captured & saved');
      setCreateOpen(false);
      setForm({
        applicantName: '',
        email: '',
        phone: '',
        source: 'TNEA Counselling (Code 1110)',
        quota: 'TNEA Counselling',
        courseInterest: programmes[0]?.name ?? 'B.E. Computer Science & Engineering',
        cutoffScore: '',
        twelfthPct: '',
        tneaRegNo: '',
        city: '',
        notes: '',
        followUpAt: '',
      });
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error creating enquiry');
    }
  }

  async function moveStage(id: string, stage: Enquiry['stage'], reason?: string, notes?: string) {
    try {
      await apiFetch(`/crm/enquiries/${id}/stage`, {
        method: 'PATCH',
        body: JSON.stringify({
          stage,
          ...(notes !== undefined ? { notes } : {}),
          ...(reason !== undefined ? { lostReason: reason } : {}),
        }),
      });
      onToast(`Moved enquiry to ${stage}`);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update stage');
    }
  }

  async function handleConvert(e: React.FormEvent) {
    e.preventDefault();
    if (!convertTarget||savingAdmission) return;
    setSavingAdmission(true);
    try {
      const enrolled=await apiFetch<{activationCode:string|null}>(`/crm/enquiries/${convertTarget.id}/convert`, {
        method: 'POST',
        body: JSON.stringify(convForm),
      });
      setActivation(enrolled.activationCode);
      onToast(enrolled.activationCode?'Enrolled. Account activation required.':'Enrollment already recorded.');
      setConvertTarget(null);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Conversion failed');
    } finally {setSavingAdmission(false)}
  }

  if (loading) return <StateBanner state="loading" title="Loading live Admissions CRM..." />;
  if (error) return <StateBanner state="error" title="Could not load Admissions CRM" message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      {/* Live KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Enquiries" value={stats.total} hint="Current admission cycle" />
        <StatCard label="Active Pipeline" value={stats.open} hint="New, Contacted, Visit & Applied" />
        <StatCard label="Admitted Students" value={stats.admitted} hint="Converted without retyping" />
        <StatCard label="Conversion Rate" value={`${stats.rate}%`} hint="Admitted / Total Enquiries" />
      </div>

      <div className="rounded-xl border border-border bg-surface p-4 text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <strong>Open lead coverage</strong>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setShowC14Tools(!showC14Tools)}
              className="rounded-md border border-border bg-bg px-2.5 py-1 text-xs font-medium text-text hover:border-primary"
            >
              {showC14Tools ? 'Hide Import / Duplicates (C14)' : 'Bulk Import & Duplicates (C14)'}
            </button>
            <button
              type="button"
              onClick={async () => {
                try {
                  const res = await apiFetch<{ transfer: { rowCount: number } }>('/crm/enquiries/export');
                  onToast(`Export recorded (${res.transfer.rowCount} leads in AdmissionTransfer)`);
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Export failed');
                }
              }}
              className="rounded-md border border-border bg-bg px-2.5 py-1 text-xs font-medium text-primary hover:border-primary"
            >
              Record Scoped Export
            </button>
          </div>
        </div>
        {stats.open ? <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
          <span>{stats.assigned} of {stats.open} assigned ({Math.round(100*stats.assigned/stats.open)}%)</span>
          <span>{stats.open-stats.assigned} unassigned</span>
          <span>{stats.open-stats.scheduled} without a follow-up date</span>
        </div> : <p>No open leads in this workspace.</p>}

        {showC14Tools && (
          <div className="mt-4 space-y-3 border-t border-border pt-3 text-xs">
            <div className="font-semibold text-text">Bulk Lead Import (C14 · Duplicate Check Enabled)</div>
            <textarea
              aria-label="Bulk enquiries CSV"
              rows={2}
              value={c14Csv}
              onChange={(e) => setC14Csv(e.target.value)}
              className="w-full rounded border border-border bg-bg p-2 font-mono text-xs"
            />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={async () => {
                  const rows = c14Csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
                    const [applicantName, email, phone, source, courseInterest] = line.split(',').map((s) => s.trim());
                    return { applicantName, email, phone, source, courseInterest };
                  });
                  try {
                    const res = await apiFetch<{ imported: number; skipped: number }>('/crm/enquiries/import', {
                      method: 'POST',
                      body: JSON.stringify({ rows }),
                    });
                    onToast(`Imported ${res.imported} leads (${res.skipped} duplicates/invalid skipped)`);
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Bulk import failed');
                  }
                }}
                className="rounded bg-primary px-3 py-1.5 font-semibold text-white"
              >
                Import Enquiries
              </button>
              <button
                type="button"
                onClick={async () => {
                  const dups = await apiFetch<typeof dupGroups>('/crm/duplicates').catch(() => []);
                  setDupGroups(dups);
                  onToast(dups.length ? `${dups.length} duplicate email group(s) found` : 'No duplicate leads found');
                }}
                className="rounded border border-border bg-bg px-3 py-1.5 font-semibold text-text"
              >
                Check Duplicates
              </button>
            </div>
            {dupGroups.map((g) => (
              <div key={g.email} className="flex flex-wrap items-center justify-between gap-2 rounded border border-warning/40 bg-bg p-2">
                <span>Duplicate: <strong>{g.email}</strong> ({g.count} leads)</span>
                {g.records.length >= 2 && (
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/crm/enquiries/${g.records[1].id}/merge-duplicate`, {
                        method: 'POST',
                        body: JSON.stringify({ primaryId: g.records[0].id }),
                      });
                      onToast(`Merged duplicate for ${g.email}`);
                      setDupGroups((prev) => prev.filter((x) => x.email !== g.email));
                      await load();
                    }}
                    className="rounded bg-warning px-2 py-1 font-semibold text-white"
                  >
                    Archive Duplicate #{2}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      {dupBanner && (
        <StateBanner
          state="error"
          title="Possible Duplicate Applicant Detected"
          message="An earlier enquiry shares the same phone or email. Verify before calling twice."
        />
      )}

      {/* Search, Filter & View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <input
              aria-label="Search enquiries"
              placeholder="Search name, phone, course..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-1.5 pl-9 pr-3 text-xs text-text"
            />
          </div>
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-bg px-2.5 py-1">
            <Filter className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
            <select
              aria-label="Filter by source"
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-text focus:outline-none"
            >
              {SOURCES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium ${view === 'kanban' ? 'border-primary bg-primary text-white' : 'border-border bg-bg text-text'}`}
            >
              <Columns className="h-3.5 w-3.5" /> Board
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium ${view === 'table' ? 'border-primary bg-primary text-white' : 'border-border bg-bg text-text'}`}
            >
              <List className="h-3.5 w-3.5" /> Table
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95"
        >
          <Plus className="h-4 w-4" /> Capture Enquiry
        </button>
      </div>

      {filtered.length === 0 ? (
        <StateBanner state="empty" title="No matching enquiries" message="Capture a new enquiry or clear your search filter." />
      ) : view === 'kanban' ? (
        <>
          {/* Mobile stage tabs + single-column list (per adaptive Kanban spec) */}
          <div className="space-y-3 md:hidden">
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {STAGES.map((st) => {
                const count = filtered.filter((e) => e.stage === st).length;
                return (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setMobileStage(st)}
                    className={`shrink-0 rounded-md border px-2.5 py-1.5 text-xs font-semibold ${
                      mobileStage === st ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text'
                    }`}
                  >
                    {st} ({count})
                  </button>
                );
              })}
            </div>
            <div className="space-y-2.5">
              {filtered
                .filter((e) => e.stage === mobileStage)
                .map((item) => (
                  <div key={item.id} className="rounded-lg border border-border bg-surface p-3 shadow-xs space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <button type="button" onClick={() => openEnquiryDrawer(item, 'view')} className="text-left text-sm font-semibold text-text hover:text-primary">
                        {item.applicantName}
                      </button>
                      {item.handoffStatus && <StatusBadge label="HANDOFF" tone="success" />}
                    </div>
                    <div className="text-xs text-muted">{item.courseInterest} • {item.phone}</div>
                  </div>
                ))}
            </div>
          </div>

          <div className="hidden gap-3 md:grid md:grid-cols-2 lg:grid-cols-3">
          {STAGES.map((stage) => {
            const items = filtered.filter((e) => e.stage === stage);
            return (
              <div key={stage} className="rounded-xl border border-border bg-bg p-3">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wide text-muted">{stage}</span>
                  <span className="rounded-md bg-surface px-2 py-0.5 text-xs font-semibold text-text">{items.length}</span>
                </div>
                <div className="space-y-2.5">
                  {items.map((item) => (
                    <div key={item.id} className="rounded-lg border border-border bg-surface p-3 shadow-xs">
                      <div className="flex items-start justify-between gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEnquiryDrawer(item, 'view')}
                          className="text-left text-sm font-semibold text-text hover:text-primary"
                        >
                          {item.applicantName}
                        </button>
                        {item.handoffStatus && <StatusBadge label="HANDOFF" tone="success" />}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">{item.courseInterest}</div>
                      <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] font-medium text-muted">
                        <span className="rounded bg-bg px-1.5 py-0.5">{item.quota ?? item.source}</span>
                        {item.cutoffScore != null && (
                          <span className="rounded bg-selected px-1.5 py-0.5 text-primary">
                            Cutoff {item.cutoffScore}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 text-xs text-muted">
                        <PhoneCall className="h-3 w-3" aria-hidden="true" /> {item.phone}
                      </div>
                      {item.lostReason && (
                        <div className="mt-1.5 rounded bg-danger/10 px-2 py-1 text-[11px] text-danger">
                          Lost: {item.lostReason}
                        </div>
                      )}
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {stage !== 'ADMITTED' && stage !== 'LOST' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void moveStage(item.id, STAGES[STAGES.indexOf(stage) + 1])}
                              className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-semibold text-text hover:border-primary"
                            >
                              Advance <ArrowRight className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setLostTarget(item);
                                setLostReason('');
                              }}
                              className="inline-flex items-center gap-1 rounded border border-danger/30 px-2 py-1 text-[11px] font-semibold text-danger hover:bg-danger/10"
                            >
                              <XCircle className="h-3 w-3" /> Lost
                            </button>
                          </>
                        )}
                        {!item.convertedStudent && stage !== 'LOST' && (
                          <button
                            type="button"
                            onClick={() => {
                              setConvertTarget(item);
                              setConvForm({sectionId:'',registerNumber:''});
                            }}
                            className="inline-flex items-center gap-1 rounded bg-accent px-2 py-1 text-[11px] font-semibold text-white"
                          >
                            <UserCheck className="h-3 w-3" /> Admit
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        </>
      ) : (
        <DataTable
          rows={filtered}
          exportName="admissions_enquiries.csv"
          columns={[
            {
              key: 'applicantName',
              label: 'Applicant',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => openEnquiryDrawer(r, 'view')}
                  className="font-semibold text-primary hover:underline text-left"
                >
                  {r.applicantName}
                </button>
              ),
            },
            { key: 'courseInterest', label: 'Programme' },
            { key: 'quota', label: 'Quota', render: (r) => <span>{r.quota ?? 'TNEA'}</span> },
            { key: 'cutoffScore', label: 'Cutoff', render: (r) => <span>{r.cutoffScore ?? '—'}</span> },
            { key: 'phone', label: 'Phone' },
            {
              key: 'stage',
              label: 'Stage',
              render: (r) => (
                <StatusBadge
                  label={r.stage}
                  tone={r.stage === 'ADMITTED' ? 'success' : r.stage === 'LOST' ? 'danger' : 'primary'}
                />
              ),
            },
            {
              key: 'id',
              label: 'Actions',
              render: (r) => (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEnquiryDrawer(r, 'view')}
                    className="rounded border border-border bg-bg px-2 py-1 text-xs font-medium text-text hover:border-primary"
                  >
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => openEnquiryDrawer(r, 'edit')}
                    className="rounded border border-primary/40 bg-selected px-2 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-white"
                  >
                    Edit
                  </button>
                </div>
              ),
            },
          ]}
        />
      )}

      {/* Capture Enquiry Modal */}
      <Modal open={createOpen} title="Add New Admission Enquiry" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-muted">Applicant Full Name</label>
            <input required value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted">Email</label>
              <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted">Phone</label>
              <input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted">Programme Choice</label>
              <select value={form.courseInterest} onChange={(e) => setForm({ ...form, courseInterest: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm">
                {programmes.map((p) => (
                  <option key={p.code} value={p.name}>{p.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted">Admission Quota</label>
              <select value={form.quota} onChange={(e) => setForm({ ...form, quota: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm">
                {QUOTAS.map((q) => (
                  <option key={q}>{q}</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-xs font-semibold text-muted">Cutoff / 200</label>
              <input type="number" step="0.5" max="200" value={form.cutoffScore} onChange={(e) => setForm({ ...form, cutoffScore: e.target.value })} placeholder="185.5" className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted">12th %</label>
              <input type="number" step="0.1" max="100" value={form.twelfthPct} onChange={(e) => setForm({ ...form, twelfthPct: e.target.value })} placeholder="92.0" className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted">City / Town</label>
              <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Chennai" className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted">TNEA Reg No (Optional)</label>
              <input value={form.tneaRegNo} onChange={(e) => setForm({ ...form, tneaRegNo: e.target.value })} placeholder="TNEA-2026-..." className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted">Lead Source</label>
              <select value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm">
                {SOURCES.filter((s) => s !== 'All Sources').map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted">Counsellor Notes</label>
            <textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <button type="submit" className="w-full rounded-md bg-primary py-2.5 text-sm font-semibold text-white">Save Enquiry to CRM</button>
        </form>
      </Modal>

      {/* Lost Reason Modal */}
      <Modal open={Boolean(lostTarget)} title="Mark Enquiry as Lost" onClose={() => setLostTarget(null)}>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!lostTarget) return;
            await moveStage(lostTarget.id, 'LOST', lostReason);
            setLostTarget(null);
          }}
          className="space-y-3"
        >
          <p className="text-xs text-muted">Why did <strong>{lostTarget?.applicantName}</strong> stop here? (Required)</p>
          <input
            required
            placeholder="e.g. Joined government quota elsewhere, fee constraint..."
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            className="w-full rounded-md border border-border bg-bg px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-md bg-danger py-2 text-sm font-semibold text-white">Confirm Lost Reason</button>
        </form>
      </Modal>

      {/* Separate View Design vs Edit Design + File Upload Drawer */}
      <Drawer
        open={Boolean(detailTarget)}
        title={detailTarget ? `${detailTarget.applicantName} • ${detailMode === 'edit' ? 'Edit Enquiry' : 'Applicant Card'}` : 'Applicant'}
        onClose={() => setDetailTarget(null)}
      >
        {detailTarget && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge
                  label={detailTarget.stage}
                  tone={detailTarget.stage === 'ADMITTED' ? 'success' : detailTarget.stage === 'LOST' ? 'danger' : 'primary'}
                />
                <StatusBadge label={detailTarget.quota ?? 'TNEA'} tone="neutral" />
              </div>
              <Button
                variant="secondary"
                onClick={() => setDetailMode(detailMode === 'view' ? 'edit' : 'view')}
                className="!min-h-[34px] text-xs"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                {detailMode === 'view' ? 'Edit Details' : 'View Card'}
              </Button>
            </div>

            {detailMode === 'view' ? (
              <div className="space-y-4">
                <div className="grid gap-2.5 rounded-xl border border-border bg-bg p-4 text-xs sm:grid-cols-2">
                  <div><span className="text-muted">Programme:</span><div className="font-semibold text-text">{detailTarget.courseInterest}</div></div>
                  <div><span className="text-muted">Quota:</span><div className="font-semibold text-text">{detailTarget.quota ?? 'TNEA Counselling'}</div></div>
                  <div><span className="text-muted">Lead Source:</span><div className="font-semibold text-text">{detailTarget.source}</div></div>
                  <div><span className="text-muted">Phone:</span><div className="font-semibold text-text">{detailTarget.phone}</div></div>
                  <div><span className="text-muted">Email:</span><div className="font-semibold text-text break-all">{detailTarget.email}</div></div>
                  <div><span className="text-muted">Cutoff / 200:</span><div className="font-semibold text-text">{detailTarget.cutoffScore ?? 'Not entered'}</div></div>
                  <div><span className="text-muted">12th Marks %:</span><div className="font-semibold text-text">{detailTarget.twelfthPct != null ? `${detailTarget.twelfthPct}%` : 'Not entered'}</div></div>
                  <div><span className="text-muted">TNEA Reg No:</span><div className="font-semibold text-text">{detailTarget.tneaRegNo || 'N/A'}</div></div>
                  <div><span className="text-muted">City / Town:</span><div className="font-semibold text-text">{detailTarget.city || 'Not specified'}</div></div>
                </div>

                {detailTarget.notes && (
                  <div className="rounded-lg border border-border bg-bg p-3 text-xs">
                    <div className="font-semibold text-muted">Counsellor Notes</div>
                    <p className="mt-1 text-text">{detailTarget.notes}</p>
                  </div>
                )}

                <DocumentVaultPanel
                  entityType="AdmissionEnquiry"
                  entityId={detailTarget.id}
                  category="APPLICANT_PROOF"
                  canUpload
                  title="Applicant Documents (12th Marks, TNEA Card)"
                  onToast={onToast}
                />

                {counsellors.length > 0 && detailTarget.stage !== 'ADMITTED' && (
                  <div className="rounded-lg border border-border bg-bg p-3 text-xs space-y-2">
                    <div className="font-semibold text-text">Assign to Admission Counsellor</div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        aria-label="Choose Admission Counsellor"
                        value={assignCounsellorId}
                        onChange={(e) => setAssignCounsellorId(e.target.value)}
                        className="min-w-[180px] flex-1 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs"
                      >
                        {counsellors.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.fullName} ({c.activeLeadsCount} leads)
                          </option>
                        ))}
                      </select>
                      <Button
                        variant="secondary"
                        onClick={async () => {
                          try {
                            await apiFetch(`/crm/enquiries/${detailTarget.id}/assign`, {
                              method: 'POST',
                              body: JSON.stringify({ counsellorUserId: assignCounsellorId, reason: 'Assigned from Admissions CRM' }),
                            });
                            onToast('Assigned lead to counsellor cleanly');
                            await load();
                          } catch (err) {
                            onToast(err instanceof Error ? err.message : 'Assignment failed');
                          }
                        }}
                      >
                        Assign Lead
                      </Button>
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                  {!detailTarget.convertedStudent && detailTarget.stage !== 'LOST' && (
                    <Button
                      onClick={() => {
                        setConvertTarget(detailTarget);
                        setConvForm({sectionId:'',registerNumber:''});
                        setDetailTarget(null);
                      }}
                      className="!bg-accent text-xs"
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" /> Admit &amp; Create Student
                    </Button>
                  )}
                  <Link
                    href={`/tickets?entity=AdmissionEnquiry&id=${encodeURIComponent(detailTarget.id)}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-border bg-bg px-3 py-1.5 text-xs font-semibold text-text hover:border-primary"
                  >
                    <Ticket className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Raise Correction Ticket
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveEnquiryEdit} className="space-y-3 text-sm">
                <TextInput
                  id="crm-ed-name"
                  label="Applicant Full Name"
                  value={editForm.applicantName}
                  onChange={(e) => setEditForm({ ...editForm, applicantName: e.target.value })}
                  required
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextInput
                    id="crm-ed-email"
                    label="Email"
                    type="email"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    required
                  />
                  <TextInput
                    id="crm-ed-phone"
                    label="Phone"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    required
                  />
                </div>
                <SelectInput
                  id="crm-ed-course"
                  label="Programme Choice"
                  value={editForm.courseInterest}
                  onChange={(e) => setEditForm({ ...editForm, courseInterest: e.target.value })}
                  options={programmes.map((p) => ({ value: p.name, label: p.name }))}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <SelectInput
                    id="crm-ed-quota"
                    label="Quota"
                    value={editForm.quota}
                    onChange={(e) => setEditForm({ ...editForm, quota: e.target.value })}
                    options={QUOTAS.map((q) => ({ value: q, label: q }))}
                  />
                  <SelectInput
                    id="crm-ed-src"
                    label="Lead Source"
                    value={editForm.source}
                    onChange={(e) => setEditForm({ ...editForm, source: e.target.value })}
                    options={SOURCES.filter((s) => s !== 'All Sources').map((s) => ({ value: s, label: s }))}
                  />
                </div>
                <div className="grid gap-2 sm:grid-cols-3">
                  <TextInput
                    id="crm-ed-cut"
                    label="Cutoff / 200"
                    type="number"
                    step="0.5"
                    value={editForm.cutoffScore}
                    onChange={(e) => setEditForm({ ...editForm, cutoffScore: e.target.value })}
                  />
                  <TextInput
                    id="crm-ed-pct"
                    label="12th %"
                    type="number"
                    step="0.1"
                    value={editForm.twelfthPct}
                    onChange={(e) => setEditForm({ ...editForm, twelfthPct: e.target.value })}
                  />
                  <TextInput
                    id="crm-ed-city"
                    label="City"
                    value={editForm.city}
                    onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                  />
                </div>
                <TextInput
                  id="crm-ed-tnea"
                  label="TNEA Reg No"
                  value={editForm.tneaRegNo}
                  onChange={(e) => setEditForm({ ...editForm, tneaRegNo: e.target.value })}
                />
                <div>
                  <label className="block text-xs font-semibold text-muted">Counsellor Notes</label>
                  <textarea rows={3} value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
                </div>
                <div className="flex items-center gap-2 pt-2">
                  <Button type="submit">Save Changes</Button>
                  <Button type="button" variant="secondary" onClick={() => setDetailMode('view')}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Drawer>

      {/* Convert to Student Modal */}
      <Modal open={Boolean(activation)} title="Student activation" onClose={()=>setActivation(null)}>
        <p>Give this code privately to the verified student for the Activate account page. It disappears here after two minutes or when you leave this tab.</p>
        <code className="block break-all my-4">{activation}</code>
        <button type="button" onClick={()=>setActivation(null)}>Done</button>
      </Modal>
      <Modal open={Boolean(convertTarget)} title="Convert Enquiry to Enrolled Student" onClose={() => setConvertTarget(null)}>
        <form onSubmit={handleConvert} className="space-y-3">
          <p className="text-sm text-muted">
            Admitting <strong>{convertTarget?.applicantName}</strong> ({convertTarget?.email}) cleanly without retyping details.
          </p>
          <div>
            <label className="block text-xs font-semibold text-muted">Assigned Register Number</label>
            <input required value={convForm.registerNumber} onChange={(e) => setConvForm({ ...convForm, registerNumber: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-muted">Assign Section</label>
            <select required value={convForm.sectionId} onChange={(e) => setConvForm({ ...convForm, sectionId: e.target.value })} className="mt-1 w-full rounded-md border border-border bg-bg px-3 py-2 text-sm">
              <option value="">Choose a section</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <button type="submit" disabled={savingAdmission} className="w-full rounded-md bg-accent py-2.5 text-sm font-semibold text-white">Confirm Admission &amp; Create Student</button>
        </form>
      </Modal>
    </div>
  );
}
