'use client';

import React, { useEffect, useState } from 'react';
import { Printer, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { DataTable, Modal, StateBanner, StatusBadge } from '../ui';
import { InvoicePdfActions } from '../portal/InvoicePdfActions';

export function ServicesView({
  section,
  role,
  onToast,
}: {
  section: 'fees' | 'complaints' | 'mess' | 'security' | 'audit';
  role: string;
  onToast: (msg: string) => void;
}) {
  const [invoices, setInvoices] = useState<Array<Record<string, unknown>>>([]);
  const [complaints, setComplaints] = useState<Array<Record<string, unknown>>>([]);
  const [mess, setMess] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [receipt, setReceipt] = useState<Record<string, unknown> | null>(null);
  const [complaintForm, setComplaintForm] = useState({ category: 'Hostel', description: '' });
  const [messForm, setMessForm] = useState({ mealType: 'LUNCH', rating: 5, comment: '' });
  const [recon, setRecon] = useState<{ totalInvoices: number; billedPaise: number; collectedPaise: number; pendingPaise: number; paidCount: number; pendingCount: number } | null>(null);
  const [invForm, setInvForm] = useState({ studentId: '', title: '', amountInr: '' });
  const [feeStructForm, setFeeStructForm] = useState({ name: '', amountInr: '', dueDate: '' });
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const isFinanceStaff = ['INSTITUTION_SUPER_ADMIN', 'ACCOUNTS_MANAGER', 'ACCOUNTS_STAFF'].includes(role);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      if (section === 'fees') {
        const list = await apiFetch<Array<Record<string, unknown>>>('/services/invoices');
        setInvoices(list);
        if (['INSTITUTION_SUPER_ADMIN', 'ACCOUNTS_MANAGER', 'ACCOUNTS_STAFF', 'PRINCIPAL', 'MANAGEMENT_ADMIN', 'INTERNAL_AUDITOR'].includes(role)) {
          setRecon(await apiFetch<NonNullable<typeof recon>>('/services/finance/reconciliation').catch(() => null));
        }
      }
      if (section === 'complaints') setComplaints(await apiFetch('/services/complaints'));
      if (section === 'mess') setMess(await apiFetch('/services/mess-feedback'));
      if (section === 'audit') setAuditLogs(await apiFetch('/services/audit-logs'));
      if (section === 'security') setSessions(await apiFetch('/auth/sessions'));
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : `Unable to load ${section}.`);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, [section]);

  if (loading) return <StateBanner state="loading" title={`Loading ${section}...`} />;
  if (loadError) return <StateBanner state="error" title="Access or load error" message={loadError} />;

  if (section === 'fees') {
    return (
      <div className="space-y-4">
        {recon && (
          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Total Billed</div>
              <div className="mt-1 text-lg font-bold text-text">₹{Math.round(recon.billedPaise / 100)}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Collected ({recon.paidCount} paid)</div>
              <div className="mt-1 text-lg font-bold text-success">₹{Math.round(recon.collectedPaise / 100)}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Pending ({recon.pendingCount} open)</div>
              <div className="mt-1 text-lg font-bold text-warning">₹{Math.round(recon.pendingPaise / 100)}</div>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="text-xs text-muted">Invoices Count</div>
              <div className="mt-1 text-lg font-bold text-text">{recon.totalInvoices}</div>
            </div>
          </div>
        )}

        {isFinanceStaff && (
          <div className="grid gap-4 lg:grid-cols-2">
            <form
              className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface p-4 text-xs"
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await apiFetch('/services/invoices', {
                    method: 'POST',
                    body: JSON.stringify({
                      studentId: invForm.studentId,
                      title: invForm.title,
                      amountInr: Number(invForm.amountInr),
                    }),
                  });
                  setInvForm({ studentId: '', title: '', amountInr: '' });
                  onToast('Student fee invoice issued cleanly');
                  await load();
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Unable to issue invoice');
                }
              }}
            >
              <input required placeholder="Register No or Student ID" value={invForm.studentId} onChange={(e) => setInvForm({ ...invForm, studentId: e.target.value })} className="rounded border border-border bg-bg px-3 py-2 flex-1 min-w-[140px]" />
              <input required placeholder="Fee Title (e.g. Exam Fee)" value={invForm.title} onChange={(e) => setInvForm({ ...invForm, title: e.target.value })} className="rounded border border-border bg-bg px-3 py-2 flex-1 min-w-[140px]" />
              <input required type="number" min="1" step="0.01" placeholder="INR" value={invForm.amountInr} onChange={(e) => setInvForm({ ...invForm, amountInr: e.target.value })} className="w-24 rounded border border-border bg-bg px-3 py-2" />
              <button type="submit" className="rounded bg-primary px-3 py-2 font-semibold text-white">Issue Invoice</button>
            </form>

            {['INSTITUTION_SUPER_ADMIN', 'ACCOUNTS_MANAGER'].includes(role) && (
              <form
                className="flex flex-wrap items-end gap-2 rounded-xl border border-border bg-surface p-4 text-xs"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    await apiFetch('/services/fee-structures', {
                      method: 'POST',
                      body: JSON.stringify({
                        name: feeStructForm.name,
                        amountInr: Number(feeStructForm.amountInr),
                        dueDate: feeStructForm.dueDate || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                      }),
                    });
                    setFeeStructForm({ name: '', amountInr: '', dueDate: '' });
                    onToast('Fee structure saved');
                    await load();
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Unable to create fee structure');
                  }
                }}
              >
                <input required placeholder="Fee Structure Name" value={feeStructForm.name} onChange={(e) => setFeeStructForm({ ...feeStructForm, name: e.target.value })} className="rounded border border-border bg-bg px-3 py-2 flex-1 min-w-[140px]" />
                <input required type="number" min="1" step="0.01" placeholder="Amount INR" value={feeStructForm.amountInr} onChange={(e) => setFeeStructForm({ ...feeStructForm, amountInr: e.target.value })} className="w-28 rounded border border-border bg-bg px-3 py-2" />
                <input type="date" value={feeStructForm.dueDate} onChange={(e) => setFeeStructForm({ ...feeStructForm, dueDate: e.target.value })} className="rounded border border-border bg-bg px-3 py-2" />
                <button type="submit" className="rounded bg-accent px-3 py-2 font-semibold text-white">Add Structure</button>
              </form>
            )}
          </div>
        )}

        <DataTable
          rows={invoices.map((i): Record<string, unknown> => ({ ...i, amountInr: `₹${Number(i.amountPaise) / 100}` }))}
          exportName="fee_invoices.csv"
          columns={[
            { key: 'title', label: 'Fee Head' },
            { key: 'amountInr', label: 'Amount' },
            { key: 'receiptNo', label: 'Receipt No' },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'PAID' ? 'success' : r.status === 'CANCELLED' ? 'danger' : 'warning'} />,
            },
            {
              key: 'action',
              label: 'Action',
              render: (r) => (
                <div className="flex flex-wrap items-center gap-1.5">
                  <InvoicePdfActions invoiceId={String(r.id)} onToast={onToast} />
                  {r.status === 'PAID' ? (
                    <>
                      <button type="button" onClick={() => setReceipt(r)} className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs">
                        <Printer className="h-3 w-3" /> Receipt
                      </button>
                      {['INSTITUTION_SUPER_ADMIN', 'ACCOUNTS_MANAGER', 'PRINCIPAL'].includes(role) && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiFetch(`/services/invoices/${String(r.id)}/cancel`, {
                                method: 'POST',
                                body: JSON.stringify({ reason: 'Approved receipt cancellation' }),
                              });
                              onToast('Fee receipt cancelled and audited');
                              await load();
                            } catch (err) {
                              onToast(err instanceof Error ? err.message : 'Receipt cancellation failed');
                            }
                          }}
                          className="rounded border border-danger px-2 py-1 text-xs font-medium text-danger"
                        >
                          Cancel Receipt
                        </button>
                      )}
                    </>
                  ) : r.status === 'CANCELLED' ? (
                    <span className="text-xs text-danger">Cancelled</span>
                  ) : ['INSTITUTION_SUPER_ADMIN', 'ACCOUNTS_MANAGER', 'ACCOUNTS_STAFF'].includes(role) ? (
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiFetch(`/services/invoices/${String(r.id)}/pay-counter`, { method: 'POST' });
                          onToast('Counter payment recorded');
                          await load();
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : 'Payment recording failed');
                        }
                      }}
                      className="rounded bg-accent px-2.5 py-1 text-xs font-medium text-white"
                    >
                      Record Counter Payment
                    </button>
                  ) : null}
                </div>
              ),
            },
          ]}
        />
        <Modal open={Boolean(receipt)} title="Official Fee Receipt" onClose={() => setReceipt(null)}>
          {receipt && (
            <div className="space-y-2 text-sm">
              <div><strong>Receipt No:</strong> {String(receipt.receiptNo)}</div>
              <div><strong>Fee Head:</strong> {String(receipt.title)}</div>
              <div><strong>Amount Paid:</strong> ₹{Number(receipt.amountPaise) / 100}</div>
              <div><strong>Status:</strong> PAID (Counter)</div>
              <button type="button" onClick={() => window.print()} className="mt-4 rounded bg-primary px-4 py-2 text-xs font-medium text-white">Print Receipt</button>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  if (section === 'complaints') {
    return (
      <div className="space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/services/complaints', { method: 'POST', body: JSON.stringify(complaintForm) });
              setComplaintForm({ category: 'Hostel', description: '' });
              onToast('Complaint submitted');
              await load();
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Could not submit complaint');
            }
          }}
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface p-4"
        >
          <select value={complaintForm.category} onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })} className="rounded border border-border bg-bg px-3 py-2 text-sm">
            <option>Hostel</option>
            <option>Lab / IT</option>
            <option>Transport</option>
            <option>General</option>
          </select>
          <input required placeholder="Describe the issue..." value={complaintForm.description} onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })} className="flex-1 rounded border border-border bg-bg px-3 py-2 text-sm" />
          <button type="submit" className="rounded bg-primary px-4 py-2 text-sm font-medium text-white">Submit Ticket</button>
        </form>
        <DataTable
          rows={complaints}
          exportName="complaints.csv"
          columns={[
            { key: 'category', label: 'Category' },
            { key: 'description', label: 'Description' },
            {
              key: 'status',
              label: 'Status',
              render: (r) => <StatusBadge label={String(r.status)} tone={r.status === 'ESCALATED' ? 'danger' : 'primary'} />,
            },
            {
              key: 'escalate',
              label: 'Escalate',
              render: (r) =>
                r.status !== 'ESCALATED' && ['INSTITUTION_SUPER_ADMIN', 'PRINCIPAL', 'VICE_PRINCIPAL', 'GRIEVANCE_OFFICER', 'HOD'].includes(role) ? (
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await apiFetch(`/services/complaints/${r.id}/escalate`, { method: 'POST' });
                        onToast('Ticket escalated');
                        await load();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : 'Escalation failed');
                      }
                    }}
                    className="rounded border border-danger px-2 py-1 text-xs text-danger"
                  >
                    Escalate
                  </button>
                ) : (
                  '-'
                ),
            },
          ]}
        />
      </div>
    );
  }

  if (section === 'mess') {
    return (
      <div className="space-y-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiFetch('/services/mess-feedback', { method: 'POST', body: JSON.stringify(messForm) });
              setMessForm({ mealType: 'LUNCH', rating: 5, comment: '' });
              onToast('Mess rating saved');
              await load();
            } catch (err) {
              onToast(err instanceof Error ? err.message : 'Could not save mess feedback');
            }
          }}
          className="flex flex-wrap gap-2 rounded-lg border border-border bg-surface p-4"
        >
          <select value={messForm.mealType} onChange={(e) => setMessForm({ ...messForm, mealType: e.target.value })} className="rounded border border-border bg-bg px-3 py-2 text-sm">
            <option>BREAKFAST</option>
            <option>LUNCH</option>
            <option>DINNER</option>
          </select>
          <select value={messForm.rating} onChange={(e) => setMessForm({ ...messForm, rating: Number(e.target.value) })} className="rounded border border-border bg-bg px-3 py-2 text-sm">
            {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} / 5</option>)}
          </select>
          <input placeholder="Feedback comment..." value={messForm.comment} onChange={(e) => setMessForm({ ...messForm, comment: e.target.value })} className="flex-1 rounded border border-border bg-bg px-3 py-2 text-sm" />
          <button type="submit" className="rounded bg-primary px-4 py-2 text-sm font-medium text-white">Rate Meal</button>
        </form>
        <DataTable rows={mess} columns={[{ key: 'mealType', label: 'Meal' }, { key: 'rating', label: 'Rating' }, { key: 'comment', label: 'Comment' }]} />
      </div>
    );
  }

  if (section === 'security') {
    return (
      <div className="space-y-4">
        <div className="rounded-lg border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-text">TOTP Two-Factor Authentication</h3>
              <p className="text-xs text-muted">Required for privileged administrative & exam cell roles.</p>
            </div>
            <button
              type="button"
              onClick={async () => setMfaSetup(await apiFetch('/auth/mfa/setup', { method: 'POST' }))}
              className="inline-flex items-center gap-1.5 rounded bg-primary px-4 py-2 text-xs font-medium text-white"
            >
              <ShieldCheck className="h-4 w-4" /> Enable TOTP MFA
            </button>
          </div>
          {mfaSetup && (
            <div className="mt-4 space-y-2 rounded border border-border bg-bg p-3 text-xs">
              <div><strong>Secret Key:</strong> <code>{mfaSetup.secret}</code></div>
              <div className="flex gap-2">
                <input placeholder="6-digit TOTP code" value={mfaCode} onChange={(e) => setMfaCode(e.target.value)} className="rounded border border-border bg-surface px-3 py-1.5" />
                <button
                  type="button"
                  onClick={async () => {
                    await apiFetch('/auth/mfa/verify', { method: 'POST', body: JSON.stringify({ code: mfaCode }) });
                    onToast('TOTP MFA enabled');
                    setMfaSetup(null);
                  }}
                  className="rounded bg-accent px-3 py-1.5 font-medium text-white"
                >
                  Verify & Activate
                </button>
              </div>
            </div>
          )}
        </div>
        <DataTable rows={sessions} columns={[{ key: 'id', label: 'Session ID' }, { key: 'ipAddress', label: 'IP' }, { key: 'createdAt', label: 'Started' }, { key: 'expiresAt', label: 'Expires' }]} />
      </div>
    );
  }

  return (
    <DataTable
      rows={auditLogs}
      exportName="audit_logs.csv"
      columns={[
        { key: 'action', label: 'Action' },
        { key: 'entity', label: 'Entity' },
        { key: 'entityId', label: 'Record ID' },
        { key: 'createdAt', label: 'Timestamp' },
      ]}
    />
  );
}
