'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BarChart2,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Columns,
  Download,
  Inbox,
  Info,
  Lock,
  Printer,
  RotateCw,
  Search,
  Table as TableIcon,
  Upload,
  WifiOff,
  X,
  XCircle,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { en, formatDateIN } from '../lib/i18n/en';
import { ScreenStateKind } from '../data/types';

/* 1. BUTTONS & LINKS */
export function Button({
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'accent' | 'danger' | 'ghost';
  loading?: boolean;
}) {
  const map = {
    primary: 'bg-primary text-white hover:opacity-95 border-transparent',
    accent: 'bg-accent text-white hover:opacity-95 border-transparent',
    secondary: 'bg-surface text-text border-border hover:bg-hover',
    danger: 'bg-danger text-white hover:opacity-95 border-transparent',
    ghost: 'bg-transparent text-text border-transparent hover:bg-hover',
  };
  return (
    <button
      {...props}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`inline-flex min-h-[36px] items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${map[variant]} ${className}`}
    >
      {loading && <Clock className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  className = '',
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...props}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-md border border-border bg-surface text-muted hover:bg-hover hover:text-text disabled:opacity-50 ${className}`}
    >
      {children}
    </button>
  );
}

/* 2. INPUT CONTROLS WITH FIELD-LINKED ERRORS */
export function FieldWrapper({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-muted">
        {label}
      </label>
      <div className="mt-1">{children}</div>
      {hint && !error && <p className="mt-1 text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-err`} role="alert" className="mt-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function TextInput({
  id,
  label,
  error,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; error?: string; hint?: string }) {
  return (
    <FieldWrapper id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-err` : undefined}
        {...props}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-text disabled:bg-hover disabled:opacity-60 ${
          error ? 'border-danger' : 'border-border'
        }`}
      />
    </FieldWrapper>
  );
}

export function SelectInput({
  id,
  label,
  options,
  error,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & {
  id: string;
  label: string;
  options: Array<{ value: string; label: string }>;
  error?: string;
}) {
  return (
    <FieldWrapper id={id} label={label} error={error}>
      <select
        id={id}
        aria-invalid={Boolean(error)}
        {...props}
        className={`w-full rounded-md border bg-surface px-3 py-2 text-sm text-text ${error ? 'border-danger' : 'border-border'}`}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
}

export function Combobox({
  id,
  label,
  items,
  value,
  onChange,
}: {
  id: string;
  label: string;
  items: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const filtered = items.filter((i) => i.toLowerCase().includes(value.toLowerCase()));
  return (
    <div className="relative">
      <TextInput
        id={id}
        label={label}
        value={value}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        placeholder="Type to filter..."
      />
      {open && filtered.length > 0 && (
        <ul
          role="listbox"
          className="absolute z-30 mt-1 max-h-40 w-full overflow-auto rounded-md border border-border bg-surface py-1 shadow-sm"
        >
          {filtered.map((item) => (
            <li key={item}>
              <button
                type="button"
                onMouseDown={() => {
                  onChange(item);
                  setOpen(false);
                }}
                className="w-full px-3 py-1.5 text-left text-sm hover:bg-hover"
              >
                {item}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function Switch({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2.5 text-sm text-text disabled:opacity-50"
    >
      <span
        className={`relative inline-flex h-5 w-9 items-center rounded-full border border-border transition ${
          checked ? 'bg-primary' : 'bg-disabled'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
            checked ? 'translate-x-4' : 'translate-x-1'
          }`}
        />
      </span>
      <span>{label}</span>
    </button>
  );
}

/* 3. STATUS BADGES & BANNERS & STATES */
export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'primary' | 'success' | 'warning' | 'danger';
}) {
  const styles = {
    neutral: 'border-border bg-bg text-muted',
    primary: 'border-primary/40 bg-primary text-white',
    success: 'border-success/30 bg-success/10 text-success',
    warning: 'border-warning/30 bg-warning/10 text-warning',
    danger: 'border-danger/30 bg-danger/10 text-danger',
  };
  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'danger' ? XCircle : tone === 'warning' ? AlertTriangle : Info;
  return (
    <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium ${styles[tone]}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function Banner({
  tone = 'info',
  title,
  message,
  action,
}: {
  tone?: 'info' | 'warning' | 'danger' | 'success';
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  const styles = {
    info: 'border-primary/30 bg-selected text-text',
    warning: 'border-warning/40 bg-warning/10 text-text',
    danger: 'border-danger/40 bg-danger/10 text-danger',
    success: 'border-success/40 bg-success/10 text-success',
  };
  return (
    <div role={tone === 'danger' ? 'alert' : 'status'} className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border px-4 py-3 ${styles[tone]}`}>
      <div>
        <div className="text-sm font-semibold">{title}</div>
        {message && <div className="text-xs opacity-90">{message}</div>}
      </div>
      {action}
    </div>
  );
}

export function SkeletonLoader({ rows = 4 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-2.5 rounded-lg border border-border bg-surface p-4">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-8 w-full animate-pulse rounded bg-border" />
      ))}
    </div>
  );
}

export function ScreenState({
  state,
  onReset,
  children,
}: {
  state: ScreenStateKind;
  onReset: () => void;
  children: React.ReactNode;
}) {
  if (state === 'normal') return <>{children}</>;
  if (state === 'loading') return <SkeletonLoader rows={5} />;

  const info = en.states[state];
  const Icon =
    state === 'empty'
      ? Inbox
      : state === 'no-permission' || state === 'record-locked'
        ? Lock
        : state === 'not-on-campus' || state === 'server-unreachable'
          ? WifiOff
          : state === 'success'
            ? CheckCircle2
            : AlertCircle;

  return (
    <div className="space-y-4">
      <div
        role={state === 'error' ? 'alert' : 'status'}
        className="flex flex-col items-center justify-center rounded-lg border border-border bg-surface p-8 text-center"
      >
        <Icon className="h-8 w-8 text-muted" aria-hidden="true" />
        <h3 className="mt-3 text-base font-semibold text-text">{info.title}</h3>
        <p className="mt-1 max-w-md text-sm text-muted">{info.desc}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="primary" onClick={onReset}>
            Return to normal view
          </Button>
        </div>
      </div>
      {['unsaved-changes', 'record-locked', 'changed-by-someone-else', 'partial-import-failure', 'success'].includes(state) && (
        <div className="opacity-75">{children}</div>
      )}
    </div>
  );
}
export const PreviewStateGate = ScreenState;

/* 4. STAT CARD & CHART WITH ACCESSIBLE TABLE TOGGLE */
export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 transition-colors hover:border-border/80">
      <div className="text-xs font-medium uppercase tracking-wide text-muted">{label}</div>
      <div className="tabular-nums mt-2 text-2xl font-semibold tracking-tight text-text">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

export function ChartWithTable({
  title,
  series,
}: {
  title: string;
  series: Array<{ label: string; value: number; target?: number }>;
}) {
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(...series.map((s) => s.value), 1);
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text">{title}</h3>
        <Button variant="secondary" aria-pressed={asTable} onClick={() => setAsTable(!asTable)} className="px-2.5 py-1 text-xs">
          {asTable ? <BarChart2 className="h-3.5 w-3.5" /> : <TableIcon className="h-3.5 w-3.5" />}
          {asTable ? 'Chart view' : 'Table view'}
        </Button>
      </div>
      {asTable ? (
        <table className="w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase text-muted">
            <tr>
              <th className="py-2">Category</th>
              <th className="py-2 text-right">Value</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {series.map((s) => (
              <tr key={s.label}>
                <td className="py-2">{s.label}</td>
                <td className="tabular-nums py-2 text-right font-medium">{s.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={series} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
              <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--muted)' }} />
              <YAxis tick={{ fontSize: 12, fill: 'var(--muted)' }} />
              <Tooltip />
              <Bar dataKey="value" fill="var(--chart-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

/* 5. DATA TABLE (STICKY HEADER, COLUMN CHOOSER, BULK ACTION, EXPORT, MOBILE STACKED CARDS) */
export interface TableColumn<T> {
  key: keyof T | string;
  label: string;
  numeric?: boolean;
  render?: (row: T) => React.ReactNode;
}

export function DataTable<T extends Record<string, unknown>>({
  rows,
  columns,
  exportFile,
  bulkActionLabel,
  onBulkAction,
}: {
  rows: T[];
  columns: TableColumn<T>[];
  exportFile?: string;
  bulkActionLabel?: string;
  onBulkAction?: (selectedIds: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [asc, setAsc] = useState(true);
  const [hiddenCols, setHiddenCols] = useState<Set<string>>(new Set());
  const [colMenuOpen, setColMenuOpen] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const visibleCols = columns.filter((c) => !hiddenCols.has(String(c.key)));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q ? rows.filter((r) => Object.values(r).some((v) => String(v ?? '').toLowerCase().includes(q))) : rows;
    if (!sortKey) return list;
    return [...list].sort((a, b) =>
      asc ? String(a[sortKey] ?? '').localeCompare(String(b[sortKey] ?? '')) : String(b[sortKey] ?? '').localeCompare(String(a[sortKey] ?? '')),
    );
  }, [rows, query, sortKey, asc]);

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
            placeholder="Search records..."
            aria-label="Search records"
            className="w-full rounded-md border border-border bg-bg py-1.5 pl-8 pr-3 text-sm text-text"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {selected.size > 0 && bulkActionLabel && (
            <Button variant="accent" onClick={() => onBulkAction?.(Array.from(selected))} className="px-3 py-1.5 text-xs">
              {bulkActionLabel} ({selected.size})
            </Button>
          )}
          <div className="relative">
            <Button variant="secondary" onClick={() => setColMenuOpen(!colMenuOpen)} className="px-2.5 py-1.5 text-xs">
              <Columns className="h-3.5 w-3.5" /> Columns
            </Button>
            {colMenuOpen && (
              <div className="absolute right-0 z-20 mt-1 w-44 rounded-md border border-border bg-surface p-2 shadow-sm">
                {columns.map((c) => (
                  <label key={String(c.key)} className="flex items-center gap-2 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={!hiddenCols.has(String(c.key))}
                      onChange={() => {
                        const next = new Set(hiddenCols);
                        if (next.has(String(c.key))) next.delete(String(c.key));
                        else next.add(String(c.key));
                        setHiddenCols(next);
                      }}
                    />
                    {c.label}
                  </label>
                ))}
              </div>
            )}
          </div>
          {exportFile && (
            <Button
              variant="secondary"
              className="px-2.5 py-1.5 text-xs"
              onClick={() => {
                const keys = visibleCols.map((c) => String(c.key));
                const csv = [keys.join(','), ...filtered.map((r) => keys.map((k) => `"${String(r[k] ?? '')}"`).join(','))].join('\n');
                const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = exportFile;
                a.click();
              }}
            >
              <Download className="h-3.5 w-3.5" /> {en.actions.exportCsv}
            </Button>
          )}
        </div>
      </div>

      {/* Desktop / Tablet Sticky Table */}
      <div className="hidden max-h-96 overflow-auto md:block">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 border-b border-border bg-bg text-xs uppercase text-muted">
            <tr>
              {bulkActionLabel && <th className="w-8 px-3 py-2.5">Sel</th>}
              {visibleCols.map((c) => (
                <th key={String(c.key)} className={`px-4 py-2.5 font-semibold ${c.numeric ? 'text-right' : ''}`}>
                  <button
                    type="button"
                    onClick={() => {
                      if (sortKey === String(c.key)) setAsc(!asc);
                      else {
                        setSortKey(String(c.key));
                        setAsc(true);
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
                <td colSpan={visibleCols.length + (bulkActionLabel ? 1 : 0)} className="px-4 py-8 text-center text-sm text-muted">
                  No matching records found.
                </td>
              </tr>
            ) : (
              paged.map((row, idx) => {
                const id = String(row.id ?? idx);
                return (
                  <tr key={id} className={`transition-colors ${selected.has(id) ? 'bg-selected' : 'hover:bg-hover'}`}>
                    {bulkActionLabel && (
                      <td className="px-3 py-2">
                        <input
                          type="checkbox"
                          aria-label={`Select row ${id}`}
                          checked={selected.has(id)}
                          onChange={() => {
                            const next = new Set(selected);
                            if (next.has(id)) next.delete(id);
                            else next.add(id);
                            setSelected(next);
                          }}
                        />
                      </td>
                    )}
                    {visibleCols.map((c) => (
                      <td key={String(c.key)} className={`px-4 py-2.5 ${c.numeric ? 'tabular-nums text-right' : ''}`}>
                        {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '-')}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Stacked Cards (<768px) */}
      <div className="divide-y divide-border md:hidden">
        {paged.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted">No matching records found.</div>
        ) : (
          paged.map((row, idx) => (
            <div key={String(row.id ?? idx)} className="space-y-1.5 p-3 text-sm">
              {visibleCols.map((c) => (
                <div key={String(c.key)} className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-muted">{c.label}</span>
                  <span className={c.numeric ? 'tabular-nums font-medium' : 'font-medium'}>
                    {c.render ? c.render(row) : String(row[c.key as keyof T] ?? '-')}
                  </span>
                </div>
              ))}
            </div>
          ))
        )}
      </div>

      <div className="flex items-center justify-between border-t border-border px-4 py-2.5 text-xs text-muted">
        <span className="tabular-nums">
          {paged.length} of {filtered.length}
        </span>
        <div className="flex items-center gap-1.5">
          <IconButton label="Previous page" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            <ChevronLeft className="h-4 w-4" />
          </IconButton>
          <span className="tabular-nums px-1">
            {page} / {totalPages}
          </span>
          <IconButton label="Next page" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            <ChevronRight className="h-4 w-4" />
          </IconButton>
        </div>
      </div>
    </div>
  );
}

/* 6. MODAL, DRAWER, TABS, STEPPER, TIMELINE, APPROVAL BAR */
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="campus-panel-enter w-full max-w-lg rounded-xl border border-border bg-surface p-5 shadow-lg">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-semibold text-text">{title}</h2>
          <IconButton label="Close modal" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function Drawer({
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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 flex justify-end bg-black/35 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="campus-drawer-enter h-full w-full max-w-md overflow-y-auto border-l border-border bg-surface p-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-base font-semibold text-text">{title}</h2>
          <IconButton label="Close drawer" onClick={onClose}>
            <X className="h-4 w-4" />
          </IconButton>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
}: {
  tabs: Array<{ id: string; label: string }>;
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b border-border">
      {tabs.map((t) => (
        <button
          key={t.id}
          role="tab"
          type="button"
          aria-selected={active === t.id}
          onClick={() => onChange(t.id)}
          className={`border-b-2 px-3 py-2 text-sm font-medium transition ${
            active === t.id ? 'border-primary text-primary' : 'border-transparent text-muted hover:text-text'
          }`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ steps, active }: { steps: string[]; active: number }) {
  return (
    <ol className="flex flex-wrap items-center gap-2" aria-label="Progress steps">
      {steps.map((s, i) => (
        <li key={s} aria-current={i === active ? 'step' : undefined} className="flex items-center gap-2">
          <span
            className={`tabular-nums inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
              i <= active ? 'bg-primary text-white' : 'border border-border bg-bg text-muted'
            }`}
          >
            {i + 1}
          </span>
          <span className={`text-xs font-medium ${i <= active ? 'text-text' : 'text-muted'}`}>{s}</span>
          {i < steps.length - 1 && <span className="text-muted">/</span>}
        </li>
      ))}
    </ol>
  );
}

export function Timeline({ events }: { events: Array<{ time: string; title: string; actor: string }> }) {
  return (
    <ol className="space-y-3 border-l-2 border-border pl-4">
      {events.map((ev, i) => (
        <li key={i} className="relative">
          <span className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
          <div className="text-xs text-muted">{ev.time} • {ev.actor}</div>
          <div className="text-sm font-medium text-text">{ev.title}</div>
        </li>
      ))}
    </ol>
  );
}

export function ApprovalBar({
  label,
  onApprove,
  onReturn,
}: {
  label: string;
  onApprove: () => void;
  onReturn: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-4">
      <span className="text-sm font-medium text-text">{label}</span>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onReturn}>
          {en.actions.returnMarks}
        </Button>
        <Button variant="accent" onClick={onApprove}>
          <Check className="h-4 w-4" /> {en.actions.approveMarks}
        </Button>
      </div>
    </div>
  );
}

/* 7. DOMAIN WIDGETS: MARKS ENTRY GRID (KEYBOARD + EXCEL PASTE), SCAN VIEWER, PRINT LAYOUT */
export function MarksEntryGrid({
  rows,
  maxMarks = 100,
  locked = false,
  onNotify,
}: {
  rows: Array<{ id: string; registerNumber: string; name: string; cia1: number }>;
  maxMarks?: number;
  locked?: boolean;
  onNotify?: (msg: string) => void;
}) {
  const slice = rows.slice(0, 12);
  const [scores, setScores] = useState<Record<string, string>>(
    Object.fromEntries(rows.map((r) => [r.id, String(r.cia1)])),
  );

  function handlePaste(startIdx: number, e: React.ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData('text').trim().split(/\r?\n/);
    if (pasted.length <= 1) return;
    e.preventDefault();
    const next = { ...scores };
    pasted.forEach((line, offset) => {
      const target = slice[startIdx + offset];
      if (target) next[target.id] = line.split('\t')[0].trim();
    });
    setScores(next);
    onNotify?.(`Pasted ${pasted.length} rows from Excel`);
  }

  function handleKeyDown(idx: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown' || e.key === 'Enter') {
      e.preventDefault();
      document.getElementById(`mark-cell-${idx + 1}`)?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      document.getElementById(`mark-cell-${Math.max(0, idx - 1)}`)?.focus();
    }
  }

  return (
    <div className="rounded-lg border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-3 text-xs text-muted">
        <span>Keyboard: Arrow Up/Down or Enter moves rows. Paste vertical cells directly from Excel (Ctrl+V).</span>
        <span className="tabular-nums font-medium text-text">Max: {maxMarks} (Example, to be confirmed)</span>
      </div>
      <div className="max-h-80 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 border-b border-border bg-bg text-xs uppercase text-muted">
            <tr>
              <th className="px-4 py-2">Register No</th>
              <th className="px-4 py-2">Student Name</th>
              <th className="px-4 py-2 text-right">Score</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {slice.map((r, idx) => {
              const val = Number(scores[r.id]);
              const invalid = scores[r.id] === '' || Number.isNaN(val) || val < 0 || val > maxMarks;
              return (
                <tr key={r.id}>
                  <td className="tabular-nums px-4 py-1.5 font-medium">{r.registerNumber}</td>
                  <td className="px-4 py-1.5">{r.name}</td>
                  <td className="px-4 py-1.5 text-right">
                    <input
                      id={`mark-cell-${idx}`}
                      type="number"
                      min={0}
                      max={maxMarks}
                      disabled={locked}
                      value={scores[r.id] ?? ''}
                      aria-label={`Score for ${r.name}`}
                      aria-invalid={invalid}
                      onKeyDown={(e) => handleKeyDown(idx, e)}
                      onPaste={(e) => handlePaste(idx, e)}
                      onChange={(e) => setScores({ ...scores, [r.id]: e.target.value })}
                      className={`tabular-nums w-24 rounded border px-2 py-1 text-right text-sm ${
                        invalid ? 'border-danger text-danger' : 'border-border bg-bg text-text'
                      }`}
                    />
                    {invalid && <div className="text-[11px] text-danger">0–{maxMarks}</div>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ScanViewer({
  rows,
  onApprove,
}: {
  rows: Array<{ regNo: string; student: string; extracted: number; confidence: number }>;
  onApprove: () => void;
}) {
  const [zoom, setZoom] = useState(100);
  const [rot, setRot] = useState(0);
  const sorted = [...rows].sort((a, b) => a.confidence - b.confidence);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase text-muted">Scanned Sheet (TMPL-PEC-01)</span>
          <div className="flex gap-1">
            <IconButton label="Zoom out" onClick={() => setZoom((z) => Math.max(75, z - 25))}>
              <ZoomOut className="h-4 w-4" />
            </IconButton>
            <IconButton label="Zoom in" onClick={() => setZoom((z) => Math.min(175, z + 25))}>
              <ZoomIn className="h-4 w-4" />
            </IconButton>
            <IconButton label="Rotate 90 degrees" onClick={() => setRot((r) => (r + 90) % 360)}>
              <RotateCw className="h-4 w-4" />
            </IconButton>
          </div>
        </div>
        <div className="flex h-72 items-center justify-center overflow-auto rounded border border-border bg-bg p-4">
          <div
            style={{ transform: `scale(${zoom / 100}) rotate(${rot}deg)` }}
            className="w-64 rounded border border-border bg-surface p-4 text-xs transition-transform"
          >
            <div className="border-b border-border pb-2 font-semibold">PRATHYUSHA ENGINEERING COLLEGE</div>
            <div className="mt-2 space-y-2">
              {rows.map((r) => (
                <div
                  key={r.regNo}
                  className={`flex justify-between rounded border px-2 py-1 ${
                    r.confidence < 0.85 ? 'border-warning bg-warning/10' : 'border-border'
                  }`}
                >
                  <span className="tabular-nums">{r.regNo}</span>
                  <span className="tabular-nums font-mono font-bold">[ {r.extracted} ]</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-border bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase text-muted">Extracted Marks (Low Confidence First)</span>
          <StatusBadge label="Human Approval Required" tone="warning" />
        </div>
        <div className="space-y-2">
          {sorted.map((r) => (
            <div key={r.regNo} className="flex items-center justify-between rounded border border-border bg-bg p-2.5 text-xs">
              <div>
                <div className="tabular-nums font-semibold text-text">{r.regNo} — {r.student}</div>
                <div className="text-muted">Confidence: {Math.round(r.confidence * 100)}%</div>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge
                  label={r.confidence >= 0.85 ? 'High conf' : 'Verify cell'}
                  tone={r.confidence >= 0.85 ? 'success' : 'warning'}
                />
                <input
                  type="number"
                  defaultValue={r.extracted}
                  aria-label={`Extracted score for ${r.regNo}`}
                  className="tabular-nums w-16 rounded border border-border bg-surface px-2 py-1 text-right font-semibold"
                />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="accent" onClick={onApprove}>
            <Check className="h-4 w-4" /> Approve to Draft Marks
          </Button>
        </div>
      </div>
    </div>
  );
}

export function PrintReceiptLayout({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-5">
      <div className="mb-4 flex items-start justify-between border-b border-border pb-3">
        <div className="space-y-1">
          <img src="/pec-logo.png" alt={en.collegeDefault} className="h-8 w-auto rounded bg-white object-contain" />
          <div className="text-xs text-muted">{en.affiliation} • {title}</div>
          <div className="text-xs text-muted">Printed: {formatDateIN(new Date())}</div>
        </div>
        <Button variant="secondary" className="no-print px-2.5 py-1 text-xs" onClick={() => window.print()}>
          <Printer className="h-3.5 w-3.5" /> Print
        </Button>
      </div>
      {children}
    </div>
  );
}

export function CheckboxField({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-2 text-sm text-text">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="h-4 w-4 rounded border-border accent-primary"
      />
      <span>{label}</span>
    </label>
  );
}

export function RadioGroup({
  name,
  label,
  options,
  value,
  onChange,
}: {
  name: string;
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <fieldset className="space-y-1.5">
      <legend className="text-xs font-medium text-muted">{label}</legend>
      <div className="flex flex-wrap gap-3">
        {options.map((opt) => (
          <label key={opt} className="inline-flex cursor-pointer items-center gap-1.5 text-sm">
            <input
              type="radio"
              name={name}
              checked={value === opt}
              onChange={() => onChange(opt)}
              className="h-4 w-4 accent-primary"
            />
            <span>{opt}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function AcademicCalendarWidget() {
  const events = [
    { date: '15 Dec 2026', label: 'Model Exam Fee Due (Example, to be confirmed)', tone: 'warning' as const },
    { date: '25 Dec 2026', label: 'Christmas Holiday', tone: 'neutral' as const },
    { date: '05 Jan 2027', label: 'CIA Test 2 Begins (Example, to be confirmed)', tone: 'primary' as const },
    { date: '14 Jan 2027', label: 'Pongal Holidays', tone: 'success' as const },
  ];
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <h3 className="text-sm font-semibold text-text">Academic Calendar (2026-27 • Asia/Kolkata)</h3>
      <div className="mt-3 divide-y divide-border">
        {events.map((ev) => (
          <div key={ev.date} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="tabular-nums font-medium text-text">{ev.date}</span>
            <StatusBadge label={ev.label} tone={ev.tone} />
          </div>
        ))}
      </div>
    </div>
  );
}
