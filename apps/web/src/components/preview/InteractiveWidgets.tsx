'use client';

import React, { useEffect, useState } from 'react';
import { Columns, List, QrCode, UserCheck } from 'lucide-react';
import {
  Banner,
  Button,
  DataTable,
  Modal,
  SelectInput,
  StatusBadge,
  Stepper,
  TextInput,
} from '../DesignSystemComponents';
import { AdmissionsRepo, CollegeRepo, FacultyRepo, TimetableRepo } from '../../data/repos';
import { EnquiryRecord, TimetableSlot } from '../../data/types';
import { apiFetch } from '../../lib/api';

export function RotatingQrPanel({ totalStudents = 60 }: { totalStudents?: number }) {
  const [token, setToken] = useState('PEC-QR-91A4C2');
  const [countdown, setCountdown] = useState(4);
  const [scanCount, setScanCount] = useState(18);

  useEffect(() => {
    const id = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          setToken(`PEC-QR-${Math.random().toString(16).slice(2, 8).toUpperCase()}`);
          setScanCount((n) => Math.min(totalStudents, n + 2));
          return 4;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [totalStudents]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-border bg-surface p-4">
      <div className="flex items-center gap-3">
        <div className="flex h-14 w-14 items-center justify-center rounded-md border border-primary bg-selected text-primary">
          <QrCode className="h-8 w-8" aria-hidden="true" />
        </div>
        <div>
          <div className="text-sm font-semibold text-text">Live Rotating Session QR</div>
          <div className="tabular-nums text-xs text-muted">
            Token: <code className="rounded bg-bg px-1.5 py-0.5 font-mono font-semibold text-primary">{token}</code> • Refreshes in {countdown}s
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <StatusBadge label={`Live Scans: ${scanCount}/${totalStudents}`} tone="success" />
      </div>
    </div>
  );
}

export function TimetableClashBuilder({ onToast }: { onToast: (m: string) => void }) {
  const [slots, setSlots] = useState<TimetableSlot[]>(TimetableRepo.list());
  const [clashWarning, setClashWarning] = useState<string | null>(null);
  const [dragSubject, setDragSubject] = useState<string | null>(null);
  const [liveOverview, setLiveOverview] = useState<{
    sections: Array<{ id: string; name: string }>;
    subjects: Array<{ id: string; code: string }>;
    allocations: Array<{ subjectId: string; facultyUserId: string; sectionId: string }>;
  } | null>(null);

  useEffect(() => {
    const dayNames: Record<number, TimetableSlot['day']> = { 1: 'Mon', 2: 'Tue', 3: 'Wed', 4: 'Thu', 5: 'Fri' };
    apiFetch<Array<{ id: string; dayOfWeek: number; period: number; room: string; facultyId?: string; subject?: { code?: string }; section?: { name?: string } }>>('/attendance/timetable')
      .then((rows) => {
        if (rows.length > 0) {
          setSlots(
            rows.map((r) => ({
              id: r.id,
              day: dayNames[r.dayOfWeek] ?? 'Mon',
              period: r.period,
              subjectCode: r.subject?.code ?? 'SUBJ',
              facultyId: r.facultyId ?? 'fac-live',
              room: r.room,
              section: r.section?.name ?? 'CSE-A',
            })),
          );
        }
      })
      .catch(() => {});
    apiFetch<{
      sections: Array<{ id: string; name: string }>;
      subjects: Array<{ id: string; code: string }>;
      allocations: Array<{ subjectId: string; facultyUserId: string; sectionId: string }>;
    }>('/setup/overview')
      .then(setLiveOverview)
      .catch(() => {});
  }, []);

  const days: TimetableSlot['day'][] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const periods = [1, 2, 3, 4];

  function assignToCell(day: TimetableSlot['day'], period: number, subjectCode: string) {
    const sub = CollegeRepo.subjects.find((s) => s.code === subjectCode);
    if (!sub) return;

    // Check faculty or room clash across existing slots in the same day/period
    const clash = slots.find(
      (s) => s.day === day && s.period === period && (s.facultyId === sub.facultyId || s.room === 'LH-201'),
    );
    if (clash) {
      const fac = FacultyRepo.list().find((f) => f.id === sub.facultyId)?.name ?? sub.facultyId;
      setClashWarning(
        `Clash detected on ${day} Period ${period}: ${fac} or Room ${clash.room} is already booked by ${clash.subjectCode} (${clash.section}).`,
      );
      return;
    }

    setClashWarning(null);
    const dayIndex: Record<TimetableSlot['day'], number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5 };
    const matchedSubject = liveOverview?.subjects.find((s) => s.code === subjectCode);
    const matchedAlloc = matchedSubject ? liveOverview?.allocations.find((a) => a.subjectId === matchedSubject.id) : undefined;
    const matchedSection = liveOverview?.sections[0];
    if (matchedSubject && matchedSection) {
      void apiFetch<{ id: string }>('/attendance/timetable', {
        method: 'POST',
        body: JSON.stringify({
          sectionId: matchedAlloc?.sectionId ?? matchedSection.id,
          subjectId: matchedSubject.id,
          facultyId: matchedAlloc?.facultyUserId ?? sub.facultyId,
          dayOfWeek: dayIndex[day],
          period,
          room: 'LH-202',
        }),
      })
        .then((saved) => {
          setSlots((prev) => [
            ...prev,
            { id: saved.id, day, period, subjectCode, facultyId: matchedAlloc?.facultyUserId ?? sub.facultyId, room: 'LH-202', section: matchedSection.name },
          ]);
          onToast(`Saved ${subjectCode} to ${day} Period ${period}`);
        })
        .catch((err) => {
          setClashWarning(err instanceof Error ? err.message : 'Timetable entry rejected by server');
        });
      return;
    }
    setSlots((prev) => [
      ...prev,
      { id: `tt-${Date.now()}`, day, period, subjectCode, facultyId: sub.facultyId, room: 'LH-202', section: 'CSE-A' },
    ]);
    onToast(`Assigned ${subjectCode} to ${day} Period ${period}`);
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="text-xs font-semibold uppercase text-muted">Drag a Subject into any Timetable Slot</div>
        <div className="mt-2 flex flex-wrap gap-2">
          {CollegeRepo.subjects.map((sub) => (
            <button
              key={sub.id}
              type="button"
              draggable
              onDragStart={() => setDragSubject(sub.code)}
              onClick={() => setDragSubject(sub.code)}
              className={`cursor-grab rounded border px-3 py-1.5 text-xs font-medium ${
                dragSubject === sub.code ? 'border-primary bg-selected text-primary' : 'border-border bg-bg text-text'
              }`}
            >
              {sub.code} — {sub.title}
            </button>
          ))}
        </div>
      </div>

      {clashWarning && <Banner tone="danger" title="Timetable Clash Blocked" message={clashWarning} />}

      <div className="overflow-x-auto rounded-lg border border-border bg-surface">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-border bg-bg text-muted">
            <tr>
              <th className="px-3 py-2">Day</th>
              {periods.map((p) => (
                <th key={p} className="px-3 py-2">Period {p}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {days.map((d) => (
              <tr key={d}>
                <td className="px-3 py-3 font-semibold">{d}</td>
                {periods.map((p) => {
                  const cell = slots.filter((s) => s.day === d && s.period === p);
                  return (
                    <td
                      key={p}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => dragSubject && assignToCell(d, p, dragSubject)}
                      className="min-w-[140px] border-l border-border p-2 align-top"
                    >
                      {cell.map((c) => (
                        <div key={c.id} className="mb-1 rounded border border-border bg-bg p-1.5">
                          <div className="font-semibold text-text">{c.subjectCode} ({c.section})</div>
                          <div className="text-[11px] text-muted">{c.room}</div>
                        </div>
                      ))}
                      {dragSubject && (
                        <button
                          type="button"
                          onClick={() => assignToCell(d, p, dragSubject)}
                          className="mt-1 w-full rounded border border-dashed border-primary px-2 py-1 text-[11px] text-primary hover:bg-selected"
                        >
                          + Place {dragSubject}
                        </button>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function InteractiveKanbanCrm({ onToast }: { onToast: (m: string) => void }) {
  const [items, setItems] = useState<EnquiryRecord[]>(AdmissionsRepo.list());
  const [view, setView] = useState<'kanban' | 'list'>('kanban');
  const [dragId, setDragId] = useState<string | null>(null);
  const [lostTarget, setLostTarget] = useState<EnquiryRecord | null>(null);
  const [lostReason, setLostReason] = useState('');
  const [detail, setDetail] = useState<EnquiryRecord | null>(null);

  const stages: EnquiryRecord['stage'][] = ['New', 'Contacted', 'Visit', 'Applied', 'Admitted', 'Lost'];

  function moveStage(id: string, targetStage: EnquiryRecord['stage']) {
    const rec = items.find((i) => i.id === id);
    if (!rec || rec.stage === targetStage) return;
    if (targetStage === 'Lost') {
      setLostTarget(rec);
      setLostReason('');
      return;
    }
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, stage: targetStage } : i)));
    onToast(`Moved ${rec.applicantName} to ${targetStage}`);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant={view === 'kanban' ? 'primary' : 'secondary'} onClick={() => setView('kanban')} className="px-3 py-1.5 text-xs">
            <Columns className="h-3.5 w-3.5" /> Kanban Board
          </Button>
          <Button variant={view === 'list' ? 'primary' : 'secondary'} onClick={() => setView('list')} className="px-3 py-1.5 text-xs">
            <List className="h-3.5 w-3.5" /> List View
          </Button>
        </div>
        <span className="text-xs text-muted">Drag cards across columns or click a card for details.</span>
      </div>

      {view === 'kanban' ? (
        <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6">
          {stages.map((stage) => {
            const col = items.filter((i) => i.stage === stage);
            return (
              <div
                key={stage}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => dragId && moveStage(dragId, stage)}
                className="min-h-[220px] rounded-lg border border-border bg-bg p-2.5"
              >
                <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase text-muted">
                  <span>{stage}</span>
                  <span className="tabular-nums rounded bg-surface px-1.5 py-0.5 text-text">{col.length}</span>
                </div>
                <div className="space-y-2">
                  {col.map((c) => (
                    <div
                      key={c.id}
                      draggable
                      onDragStart={() => setDragId(c.id)}
                      className="cursor-grab rounded-md border border-border bg-surface p-2.5 text-xs"
                    >
                      <button type="button" onClick={() => setDetail(c)} className="text-left font-semibold text-primary hover:underline">
                        {c.applicantName}
                      </button>
                      <div className="text-muted">{c.department} • {c.source}</div>
                      {c.lostReason && <div className="mt-1 text-[11px] text-danger">Lost: {c.lostReason}</div>}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {stage !== 'Admitted' && stage !== 'Lost' && (
                          <button
                            type="button"
                            onClick={() => moveStage(c.id, stages[stages.indexOf(stage) + 1])}
                            className="rounded border border-border px-1.5 py-0.5 text-[11px] hover:bg-hover"
                          >
                            Advance
                          </button>
                        )}
                        {stage !== 'Lost' && (
                          <button
                            type="button"
                            onClick={() => moveStage(c.id, 'Lost')}
                            className="rounded border border-danger/40 px-1.5 py-0.5 text-[11px] text-danger"
                          >
                            Mark Lost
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
      ) : (
        <DataTable
          rows={items as unknown as Record<string, unknown>[]}
          exportFile="admissions_pipeline.csv"
          columns={[
            { key: 'applicantName', label: 'Applicant' },
            { key: 'department', label: 'Department' },
            { key: 'source', label: 'Source' },
            { key: 'counsellor', label: 'Counsellor' },
            { key: 'followUpDate', label: 'Follow-up' },
            { key: 'stage', label: 'Stage', render: (r) => <StatusBadge label={String(r.stage)} tone="primary" /> },
          ]}
        />
      )}

      <Modal open={Boolean(lostTarget)} title="Reason Required for Marking Lost" onClose={() => setLostTarget(null)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!lostTarget) return;
            setItems((prev) =>
              prev.map((i) => (i.id === lostTarget.id ? { ...i, stage: 'Lost', lostReason } : i)),
            );
            onToast(`${lostTarget.applicantName} marked Lost`);
            setLostTarget(null);
          }}
          className="space-y-3"
        >
          <SelectInput
            id="lost-reason"
            label="Select Lost Reason"
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            options={[
              { value: 'Joined another college', label: 'Joined another college' },
              { value: 'Fee affordability', label: 'Fee affordability' },
              { value: 'Preferred branch unavailable', label: 'Preferred branch unavailable' },
              { value: 'Unreachable after 3 attempts', label: 'Unreachable after 3 attempts' },
            ]}
          />
          <Button type="submit" variant="danger" className="w-full">Confirm Mark Lost</Button>
        </form>
      </Modal>

      <Modal open={Boolean(detail)} title={detail?.applicantName ?? 'Enquiry'} onClose={() => setDetail(null)}>
        {detail && (
          <div className="space-y-3 text-sm">
            <div><strong>Course:</strong> {detail.department} • <strong>Phone:</strong> {detail.phone}</div>
            <div><strong>Counsellor:</strong> {detail.counsellor} • <strong>Source:</strong> {detail.source}</div>
            <div className="rounded border border-border bg-bg p-3 text-xs">
              <strong>Notes:</strong> {detail.notes.join(' | ')}
            </div>
            <Button
              variant="accent"
              className="w-full"
              onClick={() => {
                moveStage(detail.id, 'Admitted');
                setDetail(null);
                onToast(`Converted ${detail.applicantName} to student without retyping`);
              }}
            >
              <UserCheck className="h-4 w-4" /> Convert to Student
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

export function ImportWizardInteractive({ onToast }: { onToast: (m: string) => void }) {
  const [step, setStep] = useState(0);
  const [partialFailure, setPartialFailure] = useState(true);
  const steps = ['Upload', 'Map Columns', 'Preview', 'Row Errors', 'Confirm', 'Result'];

  return (
    <div className="space-y-4 rounded-lg border border-border bg-surface p-5">
      <Stepper steps={steps} active={step} />
      <div className="rounded border border-border bg-bg p-4 text-sm">
        {step === 0 && <div>Step 1: Selected <code>pec_2026_cse_admissions.xlsx</code> (42 rows detected).</div>}
        {step === 1 && <div>Step 2: Mapped <code>RegNo → registerNumber</code>, <code>Name → fullName</code>, <code>Guardian → parentName</code>.</div>}
        {step === 2 && <div>Step 3: Previewing 42 student rows against Prathyusha Engineering College schema.</div>}
        {step === 3 && (
          <div className="space-y-2">
            <Banner
              tone={partialFailure ? 'warning' : 'success'}
              title={partialFailure ? '2 Row Validation Errors Found (Partial Failure Mode)' : 'All 42 Rows Valid'}
              message={partialFailure ? 'Row 14: Duplicate register number 111423104014. Row 31: Missing guardian phone.' : 'Ready to import.'}
            />
            <Button variant="secondary" className="text-xs" onClick={() => setPartialFailure(!partialFailure)}>
              Toggle Partial Failure Variant ({partialFailure ? 'On' : 'Off'})
            </Button>
          </div>
        )}
        {step === 4 && <div>Step 5: Confirm importing {partialFailure ? '40 valid rows (skipping 2 rejected)' : '42 valid rows'}.</div>}
        {step === 5 && <Banner tone="success" title="Import Completed" message={`${partialFailure ? 40 : 42} students imported; row error CSV ready for download.`} />}
      </div>
      <div className="flex justify-between">
        <Button variant="secondary" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>Previous</Button>
        {step < 5 ? (
          <Button
            onClick={() => {
              const next = step + 1;
              setStep(next);
              if (next === 5) onToast('Student import completed');
            }}
          >
            {step === 4 ? 'Confirm Import' : 'Continue'}
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => setStep(0)}>Start Another Import</Button>
        )}
      </div>
    </div>
  );
}
