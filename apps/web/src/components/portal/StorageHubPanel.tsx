'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Search,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { Button, SelectInput, StatusBadge, TextInput } from '../DesignSystemComponents';
import { StoredFileItem } from './DocumentVaultPanel';

const FOLDERS = [
  { id: 'ALL', label: 'All Files', hint: 'Everything you can access' },
  { id: 'AdmissionEnquiry', label: 'Admissions', hint: 'Applicant IDs, 12th mark sheets & TNEA cards' },
  { id: 'Student', label: 'Students & IDs', hint: 'Student documents & transfer records' },
  { id: 'MarkEntry', label: 'Exams & Marks', hint: 'Mark sheets & scanned papers' },
  { id: 'ChangeRequest', label: 'Tickets & Proofs', hint: 'Files attached to support tickets' },
  { id: 'Institution', label: 'College Docs', hint: 'Notices, regulations & college circulars' },
];

const FOLDER_LINK_LABEL: Record<string, { label: string; route: string }> = {
  AdmissionEnquiry: { label: 'Open Admissions CRM', route: '/admissions-crm' },
  Student: { label: 'Open Students List', route: '/college-admin/people' },
  MarkEntry: { label: 'Open Marks', route: '/faculty/marks' },
  ChangeRequest: { label: 'Open Tickets', route: '/tickets' },
  Institution: { label: 'Open College Details', route: '/college-admin/branding' },
};

function formatReadableSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileTypeIcon({ mime }: { mime: string }) {
  if (mime.startsWith('image/')) return <ImageIcon className="h-5 w-5 text-accent" aria-hidden="true" />;
  if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) {
    return <FileSpreadsheet className="h-5 w-5 text-success" aria-hidden="true" />;
  }
  return <FileText className="h-5 w-5 text-primary" aria-hidden="true" />;
}

export function StorageHubPanel({
  activeRole,
  institutionId,
  onToast,
}: {
  activeRole: Role;
  institutionId?: string;
  onToast: (msg: string) => void;
}) {
  const [files, setFiles] = useState<StoredFileItem[]>([]);
  const [folder, setFolder] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);

  // Simple upload form state
  const [uploadFolder, setUploadFolder] = useState('Institution');
  const [uploadLabel, setUploadLabel] = useState('');
  const [analytics, setAnalytics] = useState<{ totalFiles: number; totalBytes: number; quotaBytes: number; availableBytes: number; compressedCount: number; compressionEnabled: boolean } | null>(null);

  const canDelete = [
    Role.INSTITUTION_SUPER_ADMIN,
    Role.REGISTRAR,
    Role.ADMISSION_OFFICER,
    Role.EXAM_CONTROLLER,
    Role.HOD,
  ].includes(activeRole);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (folder !== 'ALL') qs.set('entityType', folder);
      if (search.trim()) qs.set('search', search.trim());
      const queryStr = qs.toString();
      const rows = await apiFetch<StoredFileItem[]>(`/storage/files${queryStr ? `?${queryStr}` : ''}`);
      setFiles(rows);
      if (['INSTITUTION_SUPER_ADMIN', 'IT_ADMINISTRATOR', 'PRINCIPAL', 'INTERNAL_AUDITOR', 'PLATFORM_OWNER'].includes(activeRole)) {
        setAnalytics(await apiFetch<NonNullable<typeof analytics>>('/storage/analytics').catch(() => null));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load files.');
    } finally {
      setLoading(false);
    }
  }, [folder, search, onToast]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('entityType', uploadFolder);
      fd.append('entityId', institutionId || 'campus-folder');
      fd.append('category', uploadLabel.trim() || 'GENERAL');
      const saved = await apiFetch<StoredFileItem>('/storage/upload', {
        method: 'POST',
        body: fd,
      });
      setUploadLabel('');
      onToast(`File "${saved.fileName}" saved inside ${FOLDERS.find((f) => f.id === uploadFolder)?.label ?? uploadFolder}`);
      await loadFiles();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDelete(id: string, name: string) {
    try {
      await apiFetch(`/storage/files/${id}`, { method: 'DELETE' });
      setFiles((prev) => prev.filter((f) => f.id !== id));
      onToast(`Deleted "${name}"`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not delete file');
    }
  }

  const isRestrictedRole = activeRole === Role.STUDENT || activeRole === Role.PARENT;

  return (
    <div className="space-y-6">
      {analytics && (
        <div className="grid gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-border bg-surface p-4 text-xs">
            <div className="text-muted">Total Stored Files</div>
            <div className="mt-1 text-lg font-bold text-text">{analytics.totalFiles}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4 text-xs">
            <div className="text-muted">Used Storage</div>
            <div className="mt-1 text-lg font-bold text-text">{formatReadableSize(analytics.totalBytes)}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4 text-xs">
            <div className="text-muted">Available Quota</div>
            <div className="mt-1 text-lg font-bold text-success">{formatReadableSize(analytics.availableBytes)}</div>
          </div>
          <div className="rounded-xl border border-border bg-surface p-4 text-xs">
            <div className="text-muted">Compressed Vault Objects</div>
            <div className="mt-1 text-lg font-bold text-primary">{analytics.compressedCount} ({analytics.compressionEnabled ? 'Active' : 'Raw Mode'})</div>
          </div>
        </div>
      )}

      {/* Simple Top Bar: Pick Folder + Upload */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <UploadCloud className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-text">Upload a File</h2>
              <p className="text-xs text-muted">PDF, image, or Excel up to 10 MB</p>
            </div>
          </div>

          <SelectInput
            id="storage-folder"
            label="Save to Folder"
            value={uploadFolder}
            onChange={(e) => setUploadFolder(e.target.value)}
            options={FOLDERS.filter((f) => f.id !== 'ALL').map((f) => ({
              value: f.id,
              label: `${f.label} — ${f.hint}`,
            }))}
          />

          <TextInput
            id="storage-note"
            label="Short Label (Optional)"
            value={uploadLabel}
            onChange={(e) => setUploadLabel(e.target.value)}
            placeholder="e.g., Semester 4 Time Table or Bonafide Scan"
          />

          <label className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white hover:bg-primary-hover">
            <UploadCloud className="h-4 w-4" aria-hidden="true" />
            {uploading ? 'Saving file...' : 'Choose File & Save'}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.txt"
              className="sr-only"
              disabled={uploading}
              onChange={handleUpload}
            />
          </label>
        </div>

        {/* Folder Summary & Quick Access */}
        <div className="rounded-xl border border-border bg-surface p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-text">Folders</h2>
            </div>
            <StatusBadge label={`${files.length} files`} tone="primary" />
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {FOLDERS.map((item) => {
              const active = folder === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setFolder(item.id)}
                  className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                    active ? 'border-primary bg-selected' : 'border-border bg-bg hover:border-muted'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-text">
                    <FolderOpen className={`h-4 w-4 ${active ? 'text-primary' : 'text-muted'}`} aria-hidden="true" />
                    {item.label}
                  </div>
                  <p className="mt-1 text-[11px] text-muted">{item.hint}</p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Search + Clear File List */}
      <div className="rounded-xl border border-border bg-surface p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-text">
            {FOLDERS.find((f) => f.id === folder)?.label ?? 'All Files'}
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file name..."
              className="w-full rounded-md border border-border bg-bg py-2 pl-9 pr-3 text-xs text-text focus:border-primary focus:outline-none"
              aria-label="Search files by name"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-6 text-xs text-muted">Loading files...</div>
        ) : files.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-bg p-8 text-center text-sm text-muted">
            This folder is empty. Upload a file on the left to store it safely here.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {files.map((f) => {
              const linkMeta = FOLDER_LINK_LABEL[f.entityType];
              const folderLabel = FOLDERS.find((x) => x.id === f.entityType)?.label ?? f.entityType;
              return (
                <div
                  key={f.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-bg p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface">
                      <FileTypeIcon mime={f.mimeType} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 font-semibold text-sm text-text">
                        <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                        <span className="truncate">{f.fileName}</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                        <span className="rounded bg-surface px-2 py-0.5 font-medium text-text border border-border">
                          {folderLabel}
                        </span>
                        <span>{formatReadableSize(f.sizeBytes)}</span>
                        <span>• By {f.uploadedByName ?? 'Campus User'}</span>
                        <span>• {new Date(f.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5">
                    {linkMeta ? (
                      <Link
                        href={linkMeta.route}
                        className="text-xs font-medium text-primary hover:underline"
                      >
                        {linkMeta.label} →
                      </Link>
                    ) : (
                      <span className="text-xs text-muted">{f.category}</span>
                    )}

                    <div className="flex items-center gap-2">
                      <a
                        href={`/api/v1/storage/files/${f.id}/download`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-primary hover:border-primary"
                      >
                        Open File <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
                      {canDelete && (
                        <Button
                          variant="secondary"
                          onClick={() => void handleDelete(f.id, f.fileName)}
                          className="!min-h-[32px] !px-2.5 !py-1 text-danger"
                          aria-label={`Delete ${f.fileName}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
