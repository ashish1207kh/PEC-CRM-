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
  const [absentIds, setAbsentIds] = useState<Set<string>>(new Set());
  const [activeSession, setActiveSession] = useState<Session | null>(null);
  const [summary, setSummary] = useState<{ percentage: number; total: number; present: number; shortage?: boolean } | null>(null);
  const [loading, setLoading] = useState(true);

  const isStaff = ['INSTITUTION_SUPER_ADMIN', 'HOD', 'FACULTY', 'PRINCIPAL', 'CLASS_ADVISOR', 'ATTENDANCE_OPERATOR'].includes(role);

  async function load() {
    setLoading(true);
    try {
      if (isStaff) {
        const [stus, sess] = await Promise.all([
          apiFetch<Student[]>('/college/students'),
          apiFetch<Session[]>('/attendance/sessions'),
        ]);
        setStudents(stus);
        setSessions(sess);
        setActiveSession(sess[0] ?? null);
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
    const ov = await apiFetch<{ sections: Array<{ id: string }>; subjects: Array<{ id: string }> }>('/setup/overview');
    if (!ov.sections[0] || !ov.subjects[0]) return;
    const created = await apiFetch<Session>('/attendance/sessions', {
      method: 'POST',
      body: JSON.stringify({ sectionId: ov.sections[0].id, subjectId: ov.subjects[0].id }),
    });
    setActiveSession(created);
    setAbsentIds(new Set());
    onToast('Attendance session started (all present by default)');
    await load();
  }

  async function submitBulk() {
    if (!activeSession) return;
    const res = await apiFetch<{ present: number; absent: number }>(`/attendance/sessions/${activeSession.id}/mark-bulk`, {
      method: 'POST',
      body: JSON.stringify({ absentStudentIds: Array.from(absentIds) }),
    });
    onToast(`Saved: ${res.present} present, ${res.absent} absent`);
    await load();
  }

  async function rotateQr() {
    if (!activeSession) return;
    const updated = await apiFetch<Session>(`/attendance/sessions/${activeSession.id}/rotate-qr`, { method: 'POST' });
    setActiveSession(updated);
    onToast('QR token rotated (expires in 30s)');
  }

  async function simulateRfid() {
    if (!activeSession || !students[0]) return;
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-text">Fast Class Roll Call (All Present by Default)</h2>
          <p className="text-xs text-muted">Tap only the absentees and click Save — mark 60 students in under 60 seconds.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={startSession} className="rounded-md bg-primary px-3 py-2 text-xs font-medium text-white">
            + Start New Session
          </button>
          {activeSession && (
            <>
              <button type="button" onClick={rotateQr} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-text">
                <QrCode className="h-3.5 w-3.5" /> Rotate QR
              </button>
              <button type="button" onClick={simulateRfid} className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-text">
                <Radio className="h-3.5 w-3.5" /> Simulate RFID
              </button>
            </>
          )}
        </div>
      </div>

      {activeSession?.qrToken && (
        <div className="flex items-center justify-between rounded-lg border border-border bg-surface p-3 text-xs">
          <span>Active QR Token: <code className="rounded bg-bg px-2 py-0.5 font-mono text-primary">{activeSession.qrToken}</code></span>
          <StatusBadge label={activeSession.state} tone="primary" />
        </div>
      )}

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

      {activeSession && (
        <div className="flex justify-end">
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
