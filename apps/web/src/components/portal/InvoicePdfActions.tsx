'use client';

import React, { useState } from 'react';
import { Download, Eye, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

interface AccessibleInvoiceData {
  institutionName: string;
  institutionAddress: string;
  documentNumber: string;
  documentType: string;
  studentName: string;
  registerNumber: string;
  department: string;
  title: string;
  status: string;
  totalInr: string;
  paidInr: string;
  balanceInr: string;
  issuedDate: string;
}

export function InvoicePdfActions({
  invoiceId,
  onToast,
}: {
  invoiceId: string;
  onToast?: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [htmlView, setHtmlView] = useState<AccessibleInvoiceData | null>(null);

  async function handleDownloadPdf() {
    setBusy(true);
    try {
      const gen = await apiFetch<{ downloadToken: string }>(`/media-docs/invoices/${invoiceId}/generate-pdf`, {
        method: 'POST',
      });
      window.open(`/api/v1/media-docs/invoices/${invoiceId}/pdf?dlToken=${encodeURIComponent(gen.downloadToken)}`, '_blank', 'noopener');
      onToast?.('Accessible financial PDF downloaded from private vault & audit logged.');
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to generate PDF invoice.');
    } finally {
      setBusy(false);
    }
  }

  async function handleAccessibleView() {
    try {
      const data = await apiFetch<AccessibleInvoiceData>(`/media-docs/invoices/${invoiceId}/accessible-html`);
      setHtmlView(data);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to load accessible statement.');
    }
  }

  return (
    <>
      <div className="inline-flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={busy}
          onClick={handleDownloadPdf}
          className="inline-flex items-center gap-1 rounded-[10px] border border-primary bg-selected px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary hover:text-white disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          {busy ? 'Preparing PDF...' : 'PDF Invoice'}
        </button>
        <button
          type="button"
          onClick={handleAccessibleView}
          className="inline-flex items-center gap-1 rounded-[10px] border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text hover:bg-hover"
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Accessible View
        </button>
      </div>

      {htmlView && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" role="dialog" aria-modal="true" aria-labelledby="acc-inv-title">
          <div className="w-full max-w-lg rounded-[10px] border border-border bg-surface p-6 text-text shadow-xl">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h2 id="acc-inv-title" className="text-base font-bold text-text">{htmlView.documentType} &bull; {htmlView.documentNumber}</h2>
                <p className="text-xs text-muted">{htmlView.institutionName}</p>
              </div>
              <button type="button" aria-label="Close invoice reader view" onClick={() => setHtmlView(null)} className="rounded-[10px] border border-border p-1.5 text-muted hover:text-text">
                <X className="h-4 w-4" />
              </button>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-xs">
              <div><dt className="text-muted">Student Name</dt><dd className="font-semibold text-text">{htmlView.studentName}</dd></div>
              <div><dt className="text-muted">Register No</dt><dd className="font-semibold text-text tabular-nums">{htmlView.registerNumber}</dd></div>
              <div><dt className="text-muted">Department</dt><dd className="font-semibold text-text">{htmlView.department}</dd></div>
              <div><dt className="text-muted">Issued Date</dt><dd className="font-semibold text-text">{htmlView.issuedDate}</dd></div>
              <div><dt className="text-muted">Fee Head</dt><dd className="font-semibold text-text">{htmlView.title}</dd></div>
              <div><dt className="text-muted">Status</dt><dd className="font-semibold text-primary">{htmlView.status}</dd></div>
              <div><dt className="text-muted">Total Assessed</dt><dd className="font-bold text-text tabular-nums">INR {htmlView.totalInr}</dd></div>
              <div><dt className="text-muted">Paid / Balance</dt><dd className="font-bold text-success tabular-nums">INR {htmlView.paidInr} / Due INR {htmlView.balanceInr}</dd></div>
            </dl>
          </div>
        </div>
      )}
    </>
  );
}
