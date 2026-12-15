'use client';

import React, { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { DataTable, Modal, StateBanner, StatusBadge } from '../ui';

interface StudentRow extends Record<string, unknown> {
  id: string;
  registerNumber: string;
  fullName: string;
  email: string;
  section?: { name: string };
}

interface OverviewData {
  departments: Array<{ id: string; name: string; code: string }>;
  courses: Array<{ id: string; name: string; code: string }>;
  regulations: Array<{ id: string; name: string; year: number }>;
  sections: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; code: string; name: string; credits: number }>;
}

export function PeopleSetupView({ role, onToast }: { role: string; onToast: (msg: string) => void }) {
  const [students, setStudents] = useState<StudentRow[]>([]);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [csvText, setCsvText] = useState('311523104099,Meera Natarajan,meera@anna01.edu');
  const [importResult, setImportResult] = useState<{ imported: number; failed: number; errors: Array<{ row: number; registerNumber: string; error: string }> } | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      if (role === 'PARENT') {
        const children = await apiFetch<StudentRow[]>('/college/parent/children');
        setStudents(children);
      } else {
        const [stus, ov] = await Promise.all([
          apiFetch<StudentRow[]>('/college/students'),
          apiFetch<OverviewData>('/setup/overview'),
        ]);
        setStudents(stus);
        setOverview(ov);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load people & setup');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [role]);

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    const sectionId = overview?.sections[0]?.id;
    if (!sectionId) return;
    const rows = csvText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [registerNumber, fullName, email] = line.split(',').map((s) => s.trim());
        return { registerNumber, fullName, email, sectionId };
      });
    try {
      const res = await apiFetch<{ imported: number; failed: number; errors: Array<{ row: number; registerNumber: string; error: string }> }>('/college/students/import', {
        method: 'POST',
        body: JSON.stringify({ rows }),
      });
      setImportResult(res);
      onToast(`Imported ${res.imported}, failed ${res.failed}`);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Import failed');
    }
  }

  if (loading) return <StateBanner state="loading" title="Loading Setup & People..." />;
  if (error) return <StateBanner state="error" title="Could not load data" message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      {overview && (
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="text-xs font-semibold uppercase text-muted">Departments ({overview.departments.length})</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {overview.departments.map((d) => (
                <li key={d.id} className="flex justify-between">
                  <span>{d.name}</span>
                  <StatusBadge label={d.code} tone="primary" />
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="text-xs font-semibold uppercase text-muted">Regulations & Sections</h3>
            <div className="mt-2 flex flex-wrap gap-2">
              {overview.regulations.map((r) => <StatusBadge key={r.id} label={r.name} tone="success" />)}
              {overview.sections.map((s) => <StatusBadge key={s.id} label={s.name} tone="neutral" />)}
            </div>
          </div>
          <div className="rounded-lg border border-border bg-surface p-4">
            <h3 className="text-xs font-semibold uppercase text-muted">Subjects ({overview.subjects.length})</h3>
            <ul className="mt-2 space-y-1 text-sm">
              {overview.subjects.map((sub) => (
                <li key={sub.id}>{sub.code} — {sub.name} ({sub.credits} cr)</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-text">
          {role === 'PARENT' ? 'My Linked Children' : `Students (${students.length})`}
        </h2>
        {(role === 'COLLEGE_ADMIN' || role === 'ADMISSION_STAFF') && (
          <button
            type="button"
            onClick={() => {
              setImportResult(null);
              setImportOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white"
          >
            <Upload className="h-4 w-4" /> Bulk CSV Import
          </button>
        )}
      </div>

      <DataTable
        rows={students.map((s) => ({ ...s, sectionName: s.section?.name ?? '-' }))}
        exportName="students.csv"
        columns={[
          { key: 'registerNumber', label: 'Register No' },
          { key: 'fullName', label: 'Full Name' },
          { key: 'email', label: 'Email' },
          { key: 'sectionName', label: 'Section' },
        ]}
      />

      <Modal open={importOpen} title="Bulk CSV Student Import (Row-Level Validation)" onClose={() => setImportOpen(false)}>
        <form onSubmit={handleImport} className="space-y-3">
          <p className="text-xs text-muted">Format: <code>registerNumber,fullName,email</code> (one student per line)</p>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-md border border-border bg-bg p-2 font-mono text-xs"
          />
          <button type="submit" className="w-full rounded-md bg-primary py-2 text-sm font-medium text-white">Run Import</button>
          {importResult && (
            <div className="rounded border border-border bg-bg p-3 text-xs">
              <div className="font-semibold">Imported: {importResult.imported} | Failed: {importResult.failed}</div>
              {importResult.errors.map((err) => (
                <div key={err.row} className="mt-1 text-danger">
                  Row {err.row} ({err.registerNumber}): {err.error}
                </div>
              ))}
            </div>
          )}
        </form>
      </Modal>
    </div>
  );
}
