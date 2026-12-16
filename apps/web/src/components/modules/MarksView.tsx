'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle, Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { DataTable, StateBanner, StatusBadge, Stepper } from '../ui';

interface Assessment {
  id: string;
  name: string;
  maxMarks: number;
  weightage: number;
  marks: Array<{ id: string; studentId: string; score: number; state: string; version: number }>;
}

interface AiScan {
  id: string;
  fileName: string;
  templateId: string;
  status: string;
  extractedJson?: { predictions?: Array<{ register_number: string; score: number; confidence: number; needs_review: boolean }> };
  extractions?: Array<{ avgConfidence: number; modelVersion: string; extractedJson: { predictions?: Array<{ register_number: string; score: number; confidence: number; needs_review: boolean }> } }>;
}

export function MarksView({ role, onToast }: { role: string; onToast: (msg: string) => void }) {
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [scans, setScans] = useState<AiScan[]>([]);
  const [myMarks, setMyMarks] = useState<Array<Record<string, unknown>>>([]);
  const [students, setStudents] = useState<Array<{ id: string; registerNumber: string; fullName: string }>>([]);
  const [entryStudentId, setEntryStudentId] = useState('');
  const [entryScore, setEntryScore] = useState('84');
  const [loading, setLoading] = useState(true);

  const isStaff = ['INSTITUTION_SUPER_ADMIN', 'HOD', 'FACULTY', 'EXAM_CELL_STAFF', 'EXAM_CONTROLLER', 'PRINCIPAL'].includes(role);

  async function load() {
    setLoading(true);
    try {
      if (isStaff) {
        const [a, s, st] = await Promise.all([
          apiFetch<Assessment[]>('/marks/assessments'),
          apiFetch<AiScan[]>('/marks/ai-scans').catch(() => []),
          apiFetch<Array<{ id: string; registerNumber: string; fullName: string }>>('/college/students').catch(() => []),
        ]);
        setAssessments(a);
        setScans(s);
        setStudents(st);
        if (st[0] && !entryStudentId) setEntryStudentId(st[0].id);
      } else {
        const m = await apiFetch<Array<Record<string, unknown>>>('/marks/student/me');
        setMyMarks(m);
      }
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [role]);

  async function transition(markId: string, state: string) {
    await apiFetch(`/marks/${markId}/state`, { method: 'POST', body: JSON.stringify({ state }) });
    onToast(`Mark moved to ${state}`);
    await load();
  }

  async function handleUploadScan(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !assessments[0]) return;
    const form = new FormData();
    form.append('file', file);
    await apiFetch(`/marks/ai-scans/${assessments[0].id}`, { method: 'POST', body: form });
    onToast('Scan processed by local AI — pending human review');
    await load();
  }

  async function approveScan(scan: AiScan) {
    const preds = scan.extractions?.[0]?.extractedJson?.predictions ?? scan.extractedJson?.predictions ?? [];
    const rows = preds.map((p) => ({
      registerNumber: p.register_number,
      score: p.score,
    }));
    await apiFetch(`/marks/ai-scans/${scan.id}/approve`, { method: 'POST', body: JSON.stringify({ rows }) });
    onToast('Approved! Marks saved as DRAFT for verification.');
    await load();
  }

  if (loading) return <StateBanner state="loading" title="Loading Marks & AI Review..." />;

  if (!isStaff) {
    return (
      <div className="space-y-4">
        <h2 className="text-base font-semibold text-text">Published Results (Anna University Grading)</h2>
        {myMarks.length === 0 ? (
          <StateBanner state="empty" title="No published results yet" message="Unapproved marks remain hidden until Exam Cell publishes them." />
        ) : (
          <DataTable
            rows={myMarks.map((m) => ({
              ...m,
              assessmentName: (m.assessment as { name?: string })?.name ?? 'Assessment',
            }))}
            exportName="published_results.csv"
            columns={[
              { key: 'assessmentName', label: 'Assessment' },
              { key: 'score', label: 'Score' },
              { key: 'grade', label: 'Grade' },
              { key: 'points', label: 'Grade Points' },
              { key: 'version', label: 'Version' },
            ]}
          />
        )}
      </div>
    );
  }

  const firstAssessment = assessments[0];

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">Marks Approval Pipeline</h2>
          <Stepper steps={['Draft', 'Faculty Verified', 'HOD Approved', 'Exam Cell Validated', 'Published']} active={4} />
        </div>
        {firstAssessment && (
          <div className="mt-4 space-y-4">
            {['FACULTY', 'EXAM_CELL_STAFF', 'EXAM_CONTROLLER', 'INSTITUTION_SUPER_ADMIN'].includes(role) && students.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/marks/entry', {
                      method: 'POST',
                      body: JSON.stringify({
                        assessmentId: firstAssessment.id,
                        studentId: entryStudentId || students[0].id,
                        score: Number(entryScore),
                      }),
                    });
                    onToast('Draft mark recorded');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Could not save mark');
                  }
                }}
                className="flex flex-wrap items-end gap-2 rounded-md border border-border bg-bg p-3 text-xs"
              >
                <div className="min-w-[200px] flex-1">
                  <label htmlFor="mk-stu" className="block font-semibold text-muted">Student</label>
                  <select id="mk-stu" value={entryStudentId} onChange={(e) => setEntryStudentId(e.target.value)} className="mt-1 w-full rounded border border-border bg-surface px-2.5 py-1.5">
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.registerNumber} • {st.fullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-val" className="block font-semibold text-muted">Score (0–100)</label>
                  <input id="mk-val" type="number" min={0} max={100} required value={entryScore} onChange={(e) => setEntryScore(e.target.value)} className="mt-1 w-28 rounded border border-border bg-surface px-2.5 py-1.5" />
                </div>
                <button type="submit" className="rounded bg-primary px-3.5 py-2 font-semibold text-white">Save Draft Mark</button>
              </form>
            )}
            <DataTable
              rows={firstAssessment.marks}
              columns={[
                { key: 'studentId', label: 'Student UUID' },
                { key: 'score', label: 'Score' },
                { key: 'version', label: 'Ver' },
                {
                  key: 'state',
                  label: 'State',
                  render: (r) => <StatusBadge label={String(r.state)} tone={r.state === 'PUBLISHED' ? 'success' : 'warning'} />,
                },
                {
                  key: 'actions',
                  label: 'Advance',
                  render: (r) => {
                    const st = String(r.state);
                    if (st === 'PUBLISHED') return <span className="text-xs text-muted">Locked (v{String(r.version)})</span>;
                    const nextTarget =
                      role === 'FACULTY' ? { state: 'FACULTY_VERIFIED', label: 'Verify Draft' }
                      : role === 'HOD' ? { state: 'HOD_APPROVED', label: 'HOD Approve' }
                      : role === 'EXAM_CELL_STAFF' ? { state: 'EXAM_CELL_VALIDATED', label: 'Exam Validate' }
                      : ['EXAM_CONTROLLER', 'PRINCIPAL'].includes(role) ? { state: 'PUBLISHED', label: 'Publish' }
                      : { state: 'FACULTY_VERIFIED', label: 'Verify' };
                    return (
                      <button
                        type="button"
                        onClick={() => transition(String(r.id), nextTarget.state)}
                        className="rounded bg-primary px-2.5 py-1 text-xs font-medium text-white"
                      >
                        {nextTarget.label}
                      </button>
                    );
                  },
                },
              ]}
            />
          </div>
        )}
      </div>

      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text">AI Marks-Sheet Reading (Side-by-Side Human Review)</h2>
            <p className="text-xs text-muted">Processed on local FastAPI + PaddleOCR. AI output never writes directly to official marks.</p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-white">
            <Upload className="h-3.5 w-3.5" /> Upload Marks Sheet
            <input type="file" accept="image/*" className="hidden" onChange={handleUploadScan} />
          </label>
        </div>

        <div className="mt-4 space-y-3">
          {scans.length === 0 ? (
            <StateBanner state="empty" title="No AI scans uploaded" message="Upload a marks sheet image to extract scores with confidence scores." />
          ) : (
            scans.map((scan) => (
              <div key={scan.id} className="rounded-md border border-border bg-bg p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-medium text-text">{scan.fileName} ({scan.templateId})</div>
                  <StatusBadge label={scan.status} tone={scan.status === 'APPROVED' ? 'success' : 'warning'} />
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {(scan.extractions?.[0]?.extractedJson?.predictions ?? scan.extractedJson?.predictions ?? []).map((p) => (
                    <div key={p.register_number} className="flex items-center justify-between rounded border border-border bg-surface p-2.5 text-xs">
                      <span>{p.register_number}: <strong>{p.score}</strong></span>
                      <StatusBadge
                        label={`${Math.round(p.confidence * 100)}% conf`}
                        tone={p.confidence >= 0.9 ? 'success' : 'warning'}
                      />
                    </div>
                  ))}
                </div>
                {scan.status !== 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => approveScan(scan)}
                    className="mt-3 inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs font-medium text-white"
                  >
                    <CheckCircle className="h-3.5 w-3.5" /> Human Approve → Save as Draft Marks
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
