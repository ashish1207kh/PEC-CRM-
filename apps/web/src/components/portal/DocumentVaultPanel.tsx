'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ExternalLink, FileCheck2, FileText, Trash2, UploadCloud } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { Button, StatusBadge } from '../DesignSystemComponents';

export interface StoredFileItem {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  entityType: string;
  entityId: string;
  category: string;
  uploadedByName?: string;
  createdAt: string;
}

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function friendlyFileKind(mime: string) {
  if (mime.includes('pdf')) return 'PDF';
  if (mime.startsWith('image/')) return 'Image';
  if (mime.includes('sheet') || mime.includes('excel') || mime.includes('csv')) return 'Spreadsheet';
  return 'Document';
}

export function DocumentVaultPanel({
  entityType,
  entityId,
  category = 'DOCUMENT',
  canUpload = true,
  canDelete = false,
  title = 'Attached Files',
  onUploaded,
  onToast,
}: {
  entityType: string;
  entityId: string;
  category?: string;
  canUpload?: boolean;
  canDelete?: boolean;
  title?: string;
  onUploaded?: (file: StoredFileItem) => void;
  onToast?: (msg: string) => void;
}) {
  const [files, setFiles] = useState<StoredFileItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    setError(null);
    try {
      const list = await apiFetch<StoredFileItem[]>(
        `/storage/files?entityType=${encodeURIComponent(entityType)}&entityId=${encodeURIComponent(entityId)}`,
      );
      setFiles(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load files.');
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId]);

  useEffect(() => {
    void loadFiles();
  }, [loadFiles]);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setUploading(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append('file', picked);
      fd.append('entityType', entityType);
      fd.append('entityId', entityId);
      fd.append('category', category);
      const uploaded = await apiFetch<StoredFileItem>('/storage/upload', {
        method: 'POST',
        body: fd,
      });
      setFiles((prev) => [uploaded, ...prev]);
      onUploaded?.(uploaded);
      onToast?.(`Saved "${uploaded.fileName}"`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setError(msg);
      onToast?.(msg);
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  async function handleDelete(fileId: string, name: string) {
    try {
      await apiFetch(`/storage/files/${fileId}`, { method: 'DELETE' });
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
      onToast?.(`Removed "${name}"`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to remove file');
    }
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-text">{title}</h3>
          <StatusBadge label={`${files.length}`} tone="neutral" />
        </div>
        {canUpload && (
          <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-hover">
            <UploadCloud className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? 'Uploading...' : 'Upload File'}
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.csv,.xlsx,.txt"
              className="sr-only"
              disabled={uploading}
              onChange={handleFileSelect}
            />
          </label>
        )}
      </div>

      {error && (
        <div className="rounded-md border border-danger/40 bg-danger-bg px-3 py-2 text-xs text-danger">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-xs text-muted">Loading files...</div>
      ) : files.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-bg p-4 text-center text-xs text-muted">
          No files yet. Upload a PDF, photo (JPG/PNG), or Excel/CSV sheet up to 10 MB.
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-lg border border-border bg-bg">
          {files.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-semibold text-text">
                  <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />
                  <span className="truncate">{f.fileName}</span>
                </div>
                <div className="mt-0.5 text-[11px] text-muted">
                  {friendlyFileKind(f.mimeType)} • {formatSize(f.sizeBytes)} •{' '}
                  {new Date(f.createdAt).toLocaleDateString()}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={`/api/v1/storage/files/${f.id}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-primary hover:border-primary"
                >
                  Open <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
                {canDelete && (
                  <Button
                    variant="secondary"
                    onClick={() => void handleDelete(f.id, f.fileName)}
                    className="!min-h-[30px] !px-2 !py-1 text-danger"
                    aria-label={`Delete ${f.fileName}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
