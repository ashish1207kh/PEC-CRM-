'use client';

import React, { useEffect, useState } from 'react';
import { Check, QrCode, Radio } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { StateBanner, StatCard, StatusBadge } from '../ui';

interface Student {
  id: string;
  registerNumber: string;
  fullName: string;
}

interface Session {
  id: string;
  sectionId: string;
  state: string;
  qrToken?: string;
  scheduledAt: string;
}

export function AttendanceView({ role, onToast }: { role: string; onToast: (msg: string) => void }) {
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [sectionsList, setSectionsList] = useState<Array<{ id: string; name: string }>>([]);
  const [subjectsList, setSubjectsList] = useState<Array<{ id: string; code: string; name: string }>>([]);
  const [selectedSectionId, setSelectedSectionId] = useState('');
  const [selectedSubjectId, setSelectedSubjectId] = useState('');
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [summary, setSummary] = useState<{ percentage: number; total: number; present: number; shortage?: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  const isStaff = ['INSTITUTION_SUPER_ADMIN', 'HOD', 'FACULTY', 'PRINCIPAL', 'CLASS_ADVISOR', 'ATTENDANCE_OPERATOR'].includes(role);

  async function load(preferredSession?: Session | null) {
    setLoading(true);
    try {
      if (isStaff) {
        const [stus, sess, ov] = await Promise.all([
          apiFetch<Student[]>('/college/students').catch(() => [] as Student[]),
          apiFetch<Session[]>('/attendance/sessions').catch(() => [] as Session[]),
          apiFetch<{ sections: Array<{ id: string; name: string }>; subjects: Array<{ id: string; code: string; name: string }> }>('/setup/overview').catch(() => ({ sections: [], subjects: [] })),
        ]);
        setStudents(stus);
        setSessions(sess);
        setActiveSession((prev) => {
          if (preferredSession) return sess.find((s) => s.id === preferredSession.id) ?? preferredSession;
          return sess[0] ?? prev ?? null;
        });
        setSectionsList(ov.sections ?? []);
        setSubjectsList(ov.subjects ?? []);
        if (ov.sections?.[0] && !selectedSectionId) setSelectedSectionId(ov.sections[0].id);
        if (ov.subjects?.[0] && !selectedSubjectId) setSelectedSubjectId(ov.subjects[0].id);
      } else {
        const sum = await apiFetch<{ percentage: number; total: number; present: number; shortage?: boolean }>('/attendance/summary/me');
        setSummary(sum);
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [role]);

  async function startSession() {
    const secId = selectedSectionId || sectionsList[0]?.id;
    const subId = selectedSubjectId || subjectsList[0]?.id;
    if (!secId || !subId) {
      onToast('Select both a class section and subject first');
      return;
    }
    try {
      const created = await apiFetch<Session>('/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify({ sectionId: secId, subjectId: subId }),
      });
      setActiveSession(created);
      setAbsentIds(new Set());
      onToast('Class session started — tap absent students and submit');
      await load(created);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to start attendance session');
    }
  }

  async function submitBulk() {
    if (!activeSession) return;
    try {
      const res = await apiFetch<{ present: number; absent: number }>(`/attendance/sessions/${activeSession.id}/mark-bulk`, {
        method: 'POST',
        body: JSON.stringify({ absentStudentIds: Array.from(absentIds) }),
      });
      onToast(`Saved: ${res.present} present, ${res.absent} absent`);
      await load(activeSession);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save attendance');
    }
  }

  async function rotateQr() {
    if (!activeSession) return;
    try {
      const updated = await apiFetch<Session>(`/attendance/sessions/${activeSession.id}/rotate-qr`, { method: 'POST' });
      setActiveSession(updated);
      onToast('QR token rotated (expires in 60s)');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to rotate QR');
    }
  }

  async function simulateRfid() {
    if (!activeSession || !students[0]) return;
    try {
      await apiFetch('/attendance/device/simulate', {
        method: 'POST',
        body: JSON.stringify({
          deviceType: 'RFID',
          deviceCode: 'RFID-MAIN-01',
          studentId: students[0].id,
          sessionId: activeSession.id,
        }),
      });
      onToast(`RFID simulator marked ${students[0].registerNumber} present`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'RFID simulation failed');
    }
  }

  if (loading) return <StateBanner state="loading" title="Loading Attendance..." />;

  if (!isStaff) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard label="Attendance %" value={`${summary?.percentage ?? 100}%`} hint={summary?.shortage ? 'Below 75% Anna Univ threshold' : 'Good standing'} />
          <StatCard label="Classes Attended" value={summary?.present ?? 0} />
          <StatCard label="Total Sessions" value={summary?.total ?? 0} />
        </div>
        {summary?.shortage && (
          <StateBanner state="error" title="Attendance Shortage Alert" message="Your attendance is below 75%. Please contact your faculty advisor." />
        )}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-text">Mark Class Attendance</h2>
            <p className="text-xs text-muted">1. Choose your class &amp; subject &rarr; 2. Tap absent students &rarr; 3. Review counts &amp; submit.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={startSession} className="rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95">
              Start Session
            </button>
            {activeSession && (
              <>
                <button type="button" onClick={rotateQr} className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-3 py-2 text-xs font-medium text-text hover:border-primary">
                  <QrCode className="h-3.5 w-3.5" /> Show / Rotate QR
                </button>
                <button type="button" onClick={simulateRfid} className="inline-flex items-center gap-1 rounded-lg border border-border bg-bg px-3 py-2 text-xs font-medium text-text hover:border-primary">
                  <Radio className="h-3.5 w-3.5" /> Test RFID Scan
                </button>
              </>
            )}
          </div>
        </div>

        {(sectionsList.length > 0 || subjectsList.length > 0) && (
          <div className="grid gap-3 border-t border-border pt-3 sm:grid-cols-2">
            <div>
              <label htmlFor="att-sec" className="block text-xs font-medium text-muted">Class Section</label>
              <select
                id="att-sec"
                value={selectedSectionId}
                onChange={(e) => setSelectedSectionId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text"
              >
                {sectionsList.map((sec) => (
                  <option key={sec.id} value={sec.id}>{sec.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="att-sub" className="block text-xs font-medium text-muted">Subject</label>
              <select
                id="att-sub"
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-xs text-text"
              >
                {subjectsList.map((sub) => (
                  <option key={sub.id} value={sub.id}>{sub.code} — {sub.name}</option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {activeSession?.qrToken && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 text-xs">
          <span>Active QR Token: <code className="rounded bg-bg px-2 py-0.5 font-mono text-primary">{activeSession.qrToken}</code></span>
          <StatusBadge label={activeSession.state} tone="primary" />
        </div>
      )}

      {students.length === 0 ? (
        <div className="rounded-lg border border-border bg-surface p-4 text-xs text-muted">
          No students are currently assigned to your teaching scope for this section.
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {students.map((stu) => {
            const isAbsent = absentIds.has(stu.id);
            return (
              <button
                key={stu.id}
                type="button"
                onClick={() => {
                  const next = new Set(absentIds);
                  if (isAbsent) next.delete(stu.id);
                  else next.add(stu.id);
                  setAbsentIds(next);
                }}
                className={`flex items-center justify-between rounded-md border p-3 text-left transition ${
                  isAbsent ? 'border-danger bg-danger/10 text-danger' : 'border-border bg-surface text-text'
                }`}
              >
                <div>
                  <div className="text-xs font-semibold">{stu.registerNumber}</div>
                  <div className="text-xs opacity-80">{stu.fullName}</div>
                </div>
                <StatusBadge label={isAbsent ? 'ABSENT' : 'PRESENT'} tone={isAbsent ? 'danger' : 'success'} />
              </button>
            );
          })}
        </div>
      )}

      {activeSession && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {['HOD', 'CLASS_ADVISOR', 'PRINCIPAL', 'INSTITUTION_SUPER_ADMIN'].includes(role) && students[0] && (
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiFetch('/attendance/exemptions', {
                      method: 'POST',
                      body: JSON.stringify({
                        studentId: students[0].id,
                        category: 'MEDICAL',
                        dccRecommended: true,
                        hoiApproved: role === 'PRINCIPAL',
                        remarks: 'R2024 medical condonation review',
                      }),
                    });
                    onToast(`R2024 Medical exemption logged for ${students[0].registerNumber}`);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Exemption failed');
                  }
                }}
                className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-text"
              >
                Log R2024 Exemption ({students[0].registerNumber})
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={submitBulk}
            className="inline-flex items-center gap-1.5 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white"
          >
            <Check className="h-4 w-4" /> Submit Attendance ({students.length - absentIds.size}/{students.length} Present)
          </button>
        </div>
      )}
    </div>
  );
}
