'use client';

import React, { useEffect, useState } from 'react';
import { BarChart3, ShieldAlert } from 'lucide-react';
import { Banner, DataTable, StatCard, StatusBadge } from '../DesignSystemComponents';
import { apiFetch } from '../../lib/api';

interface ReportSummary {
  scopeApplied: string;
  studentsCount: number;
  activeStudentsCount: number;
  attendanceShortagePct: number;
  totalSessions: number;
  examSummary: { gradedRecords: number; passCount: number; arrearsCount: number; passRatePct: number };
  financeSummary: { visible: boolean; billedPaise?: number; collectedPaise?: number; pendingPaise?: number };
  admissionsSummary: { visible: boolean; totalEnquiries?: number; admittedCount?: number };
  departments: Array<{ id: string; code: string; name: string; studentCount: number; shortageCount: number }>;
}

export function ReportsWorkspace() {
  const [data, setData] = useState<ReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<ReportSummary>('/services/reports/summary')
      .then(setData)
      .catch((err) => setError(err instanceof Error ? err.message : 'Reports access denied or unavailable'));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl border border-danger/30 bg-surface p-6">
        <div className="flex items-center gap-2 text-sm font-bold text-danger">
          <ShieldAlert className="h-5 w-5" /> Reports Export Restricted (403)
        </div>
        <p className="mt-2 text-xs text-muted">{error}</p>
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-muted">Generating role-scoped institutional governance report...</div>;
  }

  return (
    <div className="space-y-6">
      <Banner
        tone="info"
        title={`Governance Reports • Scope: ${data.scopeApplied}`}
        message="Data is filtered by PostgreSQL RLS and server-side ScopeResolverService, gated by permission reports:EXPORT."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Scoped Students" value={data.activeStudentsCount} hint={`Total in scope: ${data.studentsCount}`} />
        <StatCard label="Attendance Shortage" value={`${data.attendanceShortagePct}%`} hint={`${data.totalSessions} recorded class sessions`} />
        <StatCard label="University Pass Rate" value={`${data.examSummary.passRatePct}%`} hint={`${data.examSummary.arrearsCount} arrears across ${data.examSummary.gradedRecords} records`} />
        <StatCard
          label={data.financeSummary.visible ? 'Fee Collection' : data.admissionsSummary.visible ? 'Admissions Admitted' : 'Department Scope'}
          value={
            data.financeSummary.visible
              ? `₹${Math.round((data.financeSummary.collectedPaise ?? 0) / 100).toLocaleString('en-IN')}`
              : data.admissionsSummary.visible
                ? String(data.admissionsSummary.admittedCount ?? 0)
                : String(data.departments.length)
          }
          hint={
            data.financeSummary.visible
              ? `Pending: ₹${Math.round((data.financeSummary.pendingPaise ?? 0) / 100).toLocaleString('en-IN')}`
              : data.admissionsSummary.visible
                ? `Out of ${data.admissionsSummary.totalEnquiries ?? 0} enquiries`
                : 'Authorized departments'
          }
        />
      </div>

      <div className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-text">
          <BarChart3 className="h-4 w-4 text-primary" /> Department Summary &amp; CSV Export
        </div>
        <DataTable
          rows={data.departments.map((d) => ({
            ...d,
            complianceStatus: d.shortageCount > 0 ? 'SHORTAGE_ALERTS' : 'COMPLIANT',
          }))}
          exportFile="campusone_governance_report.csv"
          columns={[
            { key: 'code', label: 'Dept Code' },
            { key: 'name', label: 'Department Name' },
            { key: 'studentCount', label: 'Students', numeric: true },
            { key: 'shortageCount', label: 'SA Shortage Flags (<75%)', numeric: true },
            {
              key: 'complianceStatus',
              label: 'R2024 Status',
              render: (r) => <StatusBadge label={String(r.complianceStatus)} tone={r.complianceStatus === 'COMPLIANT' ? 'success' : 'warning'} />,
            },
          ]}
        />
      </div>
    </div>
  );
}
