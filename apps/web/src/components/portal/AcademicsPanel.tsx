'use client';

import React, { useEffect, useState } from 'react';
import { BookOpen, CalendarClock, CheckCircle2, ClipboardList, Users } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { Button, DataTable, StatusBadge, Tabs, TextInput } from '../DesignSystemComponents';

interface LearningItemRow {
  id: string;
  title: string;
  kind: string;
  status: string;
  dueAt?: string | null;
  section?: { name?: string };
  subject?: { code?: string; name?: string };
  learningSubmissionRows?: Array<{ id: string; status: string; submittedAt?: string | null }>;
  _count?: { learningSubmissionRows: number };
}

interface SubmissionRow {
  id: string;
  status: string;
  submittedAt?: string | null;
  item?: { title?: string; kind?: string };
  student?: { fullName?: string; registerNumber?: string };
}

interface MentoringRow {
  id: string;
  status: string;
  meetingAt: string;
  followUpAt?: string | null;
  student?: { fullName?: string; registerNumber?: string };
  advisor?: { fullName?: string };
  section?: { name?: string };
}

export function AcademicsPanel({
  role,
  onToast,
}: {
  role: Role | string;
  onToast: (msg: string) => void;
}) {
  const isLearner = role === Role.STUDENT || role === Role.PARENT;
  const canCreate = [Role.FACULTY, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.INSTITUTION_SUPER_ADMIN].includes(role as Role);
  const canMentor = [Role.FACULTY, Role.CLASS_ADVISOR, Role.HOD, Role.INSTITUTION_SUPER_ADMIN].includes(role as Role);

  const [tab, setTab] = useState<'items' | 'submissions' | 'mentoring'>('items');
  const [items, setItems] = useState<LearningItemRow[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionRow[]>([]);
  const [mentoring, setMentoring] = useState<MentoringRow[]>([]);
  const [sections, setSections] = useState<Array<{ id: string; name: string }>>([]);
  const [subjects, setSubjects] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [students, setStudents] = useState<Array<{ id: string; registerNumber: string; fullName: string }>>([]);
  const [loading, setLoading] = useState(true);

  const [itemForm, setItemForm] = useState({ title: '', kind: 'ASSIGNMENT' as 'ASSIGNMENT' | 'RESOURCE', sectionId: '', subjectId: '', dueAt: '' });
  const [mentorForm, setMentorForm] = useState({ studentId: '', meetingAt: new Date().toISOString().slice(0, 16), followUpAt: '' });

  async function load() {
    setLoading(true);
    try {
      const [li, sub, mnt] = await Promise.all([
        routeSafe<LearningItemRow[]>('/academics/learning-items', []),
        routeSafe<SubmissionRow[]>('/academics/submissions', []),
        routeSafe<MentoringRow[]>('/academics/mentoring', []),
      ]);
      setItems(li);
      setSubmissions(sub);
      setMentoring(mnt);

      if (!isLearner) {
        const [ov, stu] = await Promise.all([
          routeSafe<{ sections?: Array<{ id: string; name: string }>; subjects?: Array<{ id: string; code: string; name: string }> }>('/setup/overview', {}),
          routeSafe<Array<{ id: string; registerNumber: string; fullName: string }>>('/college/students', []),
        ]);
        if (ov.sections) {
          setSections(ov.sections);
          if (ov.sections[0] && !itemForm.sectionId) setItemForm((f) => ({ ...f, sectionId: ov.sections![0].id }));
        }
        if (ov.subjects) {
          setSubjects(ov.subjects);
          if (ov.subjects[0] && !itemForm.subjectId) setItemForm((f) => ({ ...f, subjectId: ov.subjects![0].id }));
        }
        setStudents(stu);
        if (stu[0] && !mentorForm.studentId) setMentorForm((f) => ({ ...f, studentId: stu[0].id }));
      }
    } finally {
      setLoading(false);
    }
  }

  async function routeSafe<T>(path: string, fallback: T): Promise<T> {
    try {
      return await apiFetch<T>(path);
    } catch {
      return fallback;
    }
  }

  useEffect(() => {
    void load();
  }, [role]);

  if (loading) {
    return <div className="rounded-xl border border-border bg-surface p-5 text-xs text-muted">Loading learning items, submissions &amp; mentoring records...</div>;
  }

  return (
    <div className="space-y-5">
      <Tabs
        active={tab}
        onChange={(id) => setTab(id as typeof tab)}
        tabs={[
          { id: 'items', label: `Learning & Assignments (${items.length})` },
          { id: 'submissions', label: `Submissions (${submissions.length})` },
          { id: 'mentoring', label: `Advising & Mentoring (${mentoring.length})` },
        ]}
      />

      {tab === 'items' && (
        <div className="space-y-4">
          {canCreate && (
            <form
              className="rounded-xl border border-border bg-surface p-5 grid gap-3 md:grid-cols-5 items-end"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/academics/learning-items', {
                    method: 'POST',
                    body: JSON.stringify({
                      ...itemForm,
                      dueAt: itemForm.dueAt ? new Date(itemForm.dueAt).toISOString() : undefined,
                      publish: true,
                    }),
                  });
                  setItemForm((f) => ({ ...f, title: '', dueAt: '' }));
                  onToast('Learning item published');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Unable to save learning item');
                }
              }}
            >
              <TextInput id="acad-title" label="Title" required placeholder="Unit 3 Tutorial Sheet" value={itemForm.title} onChange={(e) => setItemForm({ ...itemForm, title: e.target.value })} />
              <div className="flex flex-col gap-1">
                <label htmlFor="acad-kind" className="text-xs font-medium text-muted">Type</label>
                <select id="acad-kind" value={itemForm.kind} onChange={(e) => setItemForm({ ...itemForm, kind: e.target.value as 'ASSIGNMENT' | 'RESOURCE' })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                  <option value="ASSIGNMENT">Assignment</option>
                  <option value="RESOURCE">Study Resource</option>
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="acad-sec" className="text-xs font-medium text-muted">Section</label>
                <select id="acad-sec" required value={itemForm.sectionId} onChange={(e) => setItemForm({ ...itemForm, sectionId: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
              <div className="flex flex-col gap-1">
                <label htmlFor="acad-sub" className="text-xs font-medium text-muted">Subject</label>
                <select id="acad-sub" required value={itemForm.subjectId} onChange={(e) => setItemForm({ ...itemForm, subjectId: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.code} — {s.name}</option>)}
                </select>
              </div>
              <Button type="submit"><BookOpen className="h-4 w-4" aria-hidden="true" /> Publish Item</Button>
            </form>
          )}

          <DataTable
            rows={items.map((it) => ({
              id: it.id,
              title: it.title,
              kind: it.kind,
              subject: it.subject ? `${it.subject.code} ${it.subject.name}` : '-',
              section: it.section?.name ?? '-',
              status: it.status,
              submittedState: it.learningSubmissionRows?.[0]?.status ?? (it._count ? `${it._count.learningSubmissionRows} submitted` : 'Open'),
            }))}
            columns={[
              { key: 'title', label: 'Title' },
              { key: 'kind', label: 'Type' },
              { key: 'subject', label: 'Subject' },
              { key: 'section', label: 'Section' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone="success" /> },
              {
                key: 'action',
                label: 'Submission',
                render: (r) =>
                  role === Role.STUDENT && r.submittedState === 'Open' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/academics/learning-items/${String(r.id)}/submit`, { method: 'POST' });
                          onToast('Assignment submitted cleanly');
                          await load();
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Submission failed');
                        }
                      }}
                      className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Submit Assignment
                    </button>
                  ) : (
                    <span className="text-xs text-muted">{String(r.submittedState)}</span>
                  ),
              },
            ]}
          />
        </div>
      )}

      {tab === 'submissions' && (
        <DataTable
          rows={submissions.map((s) => ({
            id: s.id,
            itemTitle: s.item?.title ?? 'Assignment',
            studentName: s.student ? `${s.student.registerNumber} • ${s.student.fullName}` : 'Own Submission',
            submittedAt: s.submittedAt ? new Date(s.submittedAt).toLocaleString() : '-',
            status: s.status,
          }))}
          columns={[
            { key: 'itemTitle', label: 'Assignment' },
            { key: 'studentName', label: 'Student' },
            { key: 'submittedAt', label: 'Submitted' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'REVIEWED' ? 'success' : 'warning'} /> },
            {
              key: 'review',
              label: 'Review',
              render: (r) =>
                canCreate && r.status === 'SUBMITTED' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiFetch(`/academics/submissions/${String(r.id)}/review`, {
                          method: 'POST',
                          body: JSON.stringify({ status: 'REVIEWED' }),
                        });
                        onToast('Submission marked REVIEWED');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Review update failed');
                      }
                    }}
                    className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white"
                  >
                    <CheckCircle2 className="mr-1 inline h-3 w-3" /> Mark Reviewed
                  </button>
                ) : (
                  <span className="text-xs text-muted">{String(r.status)}</span>
                ),
            },
          ]}
        />
      )}

      {tab === 'mentoring' && (
        <div className="space-y-4">
          {canMentor && students.length > 0 && (
            <form
              className="rounded-xl border border-border bg-surface p-5 grid gap-3 md:grid-cols-4 items-end"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/academics/mentoring', {
                    method: 'POST',
                    body: JSON.stringify({
                      studentId: mentorForm.studentId,
                      meetingAt: new Date(mentorForm.meetingAt).toISOString(),
                      followUpAt: mentorForm.followUpAt ? new Date(mentorForm.followUpAt).toISOString() : undefined,
                      status: 'COMPLETED',
                    }),
                  });
                  onToast('Mentoring session recorded');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Unable to save mentoring note');
                }
              }}
            >
              <div className="flex flex-col gap-1">
                <label htmlFor="mnt-stu" className="text-xs font-medium text-muted">Student</label>
                <select id="mnt-stu" value={mentorForm.studentId} onChange={(e) => setMentorForm({ ...mentorForm, studentId: e.target.value })} className="rounded-lg border border-border bg-bg px-3 py-2 text-xs">
                  {students.map((s) => <option key={s.id} value={s.id}>{s.registerNumber} • {s.fullName}</option>)}
                </select>
              </div>
              <TextInput id="mnt-at" label="Session Date & Time" type="datetime-local" value={mentorForm.meetingAt} onChange={(e) => setMentorForm({ ...mentorForm, meetingAt: e.target.value })} />
              <TextInput id="mnt-fu" label="Follow-Up Date (Optional)" type="datetime-local" value={mentorForm.followUpAt} onChange={(e) => setMentorForm({ ...mentorForm, followUpAt: e.target.value })} />
              <Button type="submit"><Users className="h-4 w-4" aria-hidden="true" /> Log Mentoring</Button>
            </form>
          )}
          <DataTable
            rows={mentoring.map((m) => ({
              id: m.id,
              student: m.student ? `${m.student.registerNumber} • ${m.student.fullName}` : '-',
              advisor: m.advisor?.fullName ?? '-',
              meetingAt: new Date(m.meetingAt).toLocaleString(),
              status: m.status,
            }))}
            columns={[
              { key: 'student', label: 'Student' },
              { key: 'advisor', label: 'Advisor' },
              { key: 'meetingAt', label: 'Meeting Date' },
              { key: 'status', label: 'Status', render: (r) => <StatusBadge label={String(r.status)} tone="success" /> },
            ]}
          />
        </div>
      )}
    </div>
  );
}
