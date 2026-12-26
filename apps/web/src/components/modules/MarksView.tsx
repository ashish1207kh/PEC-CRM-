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
  const [entryScore, setEntryScore] = useState('');
  const [assessmentId,setAssessmentId]=useState('');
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
    e.target.value='';
    if (!file) return;
    if (!assessmentId) return onToast('Choose an assessment first.');
    try {
    const form = new FormData();
    form.append('file', file);
    await apiFetch(`/marks/ai-scans/${assessmentId}`, { method: 'POST', body: form });
    onToast('Scan ready for human review');
    await load();
    } catch {onToast('No scores saved. Check the scanner or enter marks manually.');}
  }

  async function approveScan(scan: AiScan) {
    const preds = scan.extractions?.[0]?.extractedJson?.predictions ?? scan.extractedJson?.predictions ?? [];
    const rows = preds.map((p) => ({
      registerNumber: p.register_number,
      score: p.score,
    }));
    if(!rows.length||!window.confirm('Have you checked every register number and mark against the original? Save as drafts?'))return;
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

  const firstAssessment = assessments.find(a=>a.id===assessmentId);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-text">Marks Approval Pipeline</h2>
          <Stepper steps={['Draft', 'Faculty Verified', 'HOD Approved', 'Exam Cell Validated', 'Published']} active={4} />
        </div>
        <label className="block mt-3">Assessment
          <select id="marks-assessment" className="block w-full p-2 border rounded" value={assessmentId} onChange={e=>{setAssessmentId(e.target.value);setEntryStudentId('');setEntryScore('');}}>
            <option value="">Choose an assessment</option>
            {assessments.map(a=><option key={a.id} value={a.id}>{a.name} · {a.maxMarks} marks</option>)}
          </select>
        </label>
        {firstAssessment && (
          <div className="mt-4 space-y-4">
            {['FACULTY', 'EXAM_CELL_STAFF', 'EXAM_CONTROLLER'].includes(role) && students.length > 0 && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/marks/entry', {
                      method: 'POST',
                      body: JSON.stringify({
                        assessmentId: firstAssessment.id,
                        studentId: entryStudentId,
                        score: Number(entryScore),
                      }),
                    });
                    setEntryScore(''); setEntryStudentId(''); onToast('Draft mark recorded');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Could not save mark');
                  }
                }}
                className="flex flex-wrap items-end gap-2 rounded-md border border-border bg-bg p-3 text-xs"
              >
                <div className="min-w-[200px] flex-1">
                  <label htmlFor="mk-stu" className="block font-semibold text-muted">Student</label>
                  <select required id="mk-stu" value={entryStudentId} onChange={(e) => setEntryStudentId(e.target.value)} className="mt-1 w-full rounded border border-border bg-surface px-2.5 py-1.5">
                    <option value="">Choose a student</option>
                  {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.registerNumber} • {st.fullName}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="mk-val" className="block font-semibold text-muted">Score (0–100)</label>
                  <input id="mk-val" type="number" min={0} max={firstAssessment.maxMarks} required value={entryScore} onChange={(e) => setEntryScore(e.target.value)} className="mt-1 w-28 rounded border border-border bg-surface px-2.5 py-1.5" />
                </div>
                <button type="submit" className="rounded bg-primary px-3.5 py-2 font-semibold text-white">Save Draft Mark</button>
              </form>
            )}
            <DataTable
              rows={firstAssessment.marks}
              columns={[
                { key: 'studentId', label: 'Student',render:r=>students.find(x=>x.id===r.studentId)?.registerNumber||String(r.studentId) },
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
                    const nextTarget = [
                      {roles:['FACULTY'],from:['DRAFT','REOPENED'],state:'FACULTY_VERIFIED',label:'Verify draft'},
                      {roles:['HOD'],from:['FACULTY_VERIFIED'],state:'HOD_APPROVED',label:'HOD approval'},
                      {roles:['EXAM_CELL_STAFF'],from:['HOD_APPROVED'],state:'EXAM_CELL_VALIDATED',label:'Validate'},
                      {roles:['EXAM_CONTROLLER','PRINCIPAL'],from:['EXAM_CELL_VALIDATED'],state:'PUBLISHED',label:'Publish'},
                    ].find(step=>step.roles.includes(role)&&step.from.includes(st));
                    if(!nextTarget)return <span className="text-xs text-muted">Awaiting review</span>;
                    return (
                      <button
                        type="button"
                        onClick={() => {if(nextTarget.state!=='PUBLISHED'||window.confirm('Publish this verified mark to the student?'))void transition(String(r.id), nextTarget.state).catch(()=>onToast('Could not advance this mark. Refresh and check the review step.'));}}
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
            <h2 className="text-base font-semibold text-text">Scan and review marks</h2>
            <p className="text-xs text-muted">Choose an assessment above. Compare every score with the original before saving drafts.</p>
          </div>
          {['FACULTY','EXAM_CELL_STAFF','EXAM_CONTROLLER','INSTITUTION_SUPER_ADMIN'].includes(role)&&<>
          <label className="inline-flex cursor-pointer rounded-md bg-primary px-4 py-2 text-white">Take photo
            <input type="file" disabled={!firstAssessment} accept="image/*" capture="environment" className="sr-only" onChange={handleUploadScan}/>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-xs font-medium text-white">
            <Upload className="h-3.5 w-3.5" /> Upload Marks Sheet
            <input type="file" accept="image/*" className="sr-only" disabled={!firstAssessment} onChange={handleUploadScan} />
          </label></>}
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
                    onClick={() => void approveScan(scan).catch(()=>onToast('Unable to approve. Verify all marks and student numbers.'))}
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
