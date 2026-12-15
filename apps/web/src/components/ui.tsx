'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Inbox,
  Lock,
  Search,
  X,
  XCircle,
} from 'lucide-react';
import { exportToCsv } from '../lib/api';

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="mt-2 text-2xl font-semibold text-text">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'primary';

export function StatusBadge({ label, tone = 'neutral' }: { label: string; tone?: BadgeTone }) {
  const styles: Record<BadgeTone, string> = {
    neutral: 'border-border bg-bg text-muted',
    primary: 'border-primary/30 bg-primary/10 text-primary',
    success: 'border-success/30 bg-success/10 text-success',
    warning: 'border-warning/30 bg-warning/10 text-warning',
    danger: 'border-danger/30 bg-danger/10 text-danger',
  };
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : tone === 'warning' ? AlertCircle : Clock;
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function StateBanner({
  state,
  title,
  message,
  onRetry,
}: {
  state: 'loading' | 'empty' | 'error' | 'success' | 'no-permission';
  title: string;
  message?: string;
  onRetry?: () => void;
}) {
  const Icon =
    state === 'error'
      ? XCircle
      : state === 'success'
        ? CheckCircle2
        : state === 'no-permission'
          ? Lock
          : state === 'empty'
            ? Inbox
            : Clock;
  return (
    <div
      role={state === 'error' ? 'alert' : 'status'}
      className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface p-8 text-center"
    >
      <Icon className="h-8 w-8 text-muted" aria-hidden="true" />
      <h3 className="mt-3 text-base font-semibold text-text">{title}</h3>
      {message && <p className="mt-1 max-w-md text-sm text-muted">{message}</p>}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-white"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function Modal({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-lg rounded-lg border border-border bg-surface p-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-semibold text-text">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="rounded p-1 text-muted hover:bg-bg">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} title={title} onClose={onCancel}>
      <p className="text-sm text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="rounded-md border border-border px-4 py-2 text-sm font-medium text-text">
          Cancel
        </button>
        <button type="button" onClick={onConfirm} className="rounded-md bg-danger px-4 py-2 text-sm font-medium text-white">
          Confirm
        </button>
      </div>
    </Modal>
  );
}

export function Stepper({ steps, active }: { steps: string[]; active: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Workflow steps">
      {steps.map((s, idx) => (
        <li key={s} className="flex items-center gap-2">
          <span
            className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
              idx <= active ? 'bg-primary text-white' : 'border border-border bg-bg text-muted'
            }`}
          >
            {idx + 1}
          </span>
          <span className={`text-xs font-medium ${idx <= active ? 'text-text' : 'text-muted'}`}>{s}</span>
          {idx < steps.length - 1 && <span className="text-muted">/</span>}
        </li>
      ))}
    </ol>
  );
}

export interface Column<T> {
  key: keyof T | string;
  label: string;
  render?: (row: T) => React.ReactNode;
}

export function DataTable<T extends Record<string, unknown>>({
  rows,
  columns,
  exportName,
  searchPlaceholder = 'Search...',
}: {
  rows: T[];
  columns: Column<T>[];
  exportName?: string;
  searchPlaceholder?: string;
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = q
      ? rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q)))
      : rows;
    if (sortKey) {
      list = [...list].sort((a, b) => {
        const av = String(a[sortKey] ?? '');
        const bv = String(b[sortKey] ?? '');
        return sortAsc ? av.localeCompare(bv) : bv.localeCompare(av);
      });
    }
    return list;
  }, [rows, query, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-md border border-border bg-bg py-1.5 pl-8 pr-3 text-sm text-text"
          />
        </div>
        {exportName && (
          <button
            type="button"
            onClick={() => exportToCsv(exportName, filtered)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-bg px-3 py-1.5 text-xs font-medium text-text hover:bg-surface"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border bg-bg text-xs uppercase text-muted">
            <tr>
              {columns.map((c) => (
                <th key={String(c.key)} className="px-4 py-2.5 font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      if (sortKey === String(c.key)) setSortAsc(!sortAsc);
                      else {
                        setSortKey(String(c.key));
                        setSortAsc(true);
                      }
                    }}
                    className="hover:text-text"
                  >
                    {c.label}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {paged.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-6 text-center text-muted">
                  No matching records
                </td>
              </tr>
            ) : (
              paged.map((row, i) => (
                <tr key={String(row.id ?? i)} className="hover:bg-bg/50">
                  {columns.map((c) => (
                    <td key={String(c.key)} className="px-4 py-2.5 text-text">
                      {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '-')}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted">
        <span>
          Showing {paged.length} of {filtered.length}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
            className="rounded border border-border px-2 py-1 disabled:opacity-40"
          >
            Prev
          </button>
          <span>
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            className="rounded border border-border px-2 py-1 disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
