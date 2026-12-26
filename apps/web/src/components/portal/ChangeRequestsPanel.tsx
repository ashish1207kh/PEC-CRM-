'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileUp,
  Plus,
  Send,
  Settings,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import {
  Button,
  SelectInput,
  StatusBadge,
  Switch,
  Tabs,
  TextInput,
} from '../DesignSystemComponents';
import { StoredFileItem } from './DocumentVaultPanel';

interface TicketCategoryRule {
  code: string;
  label: string;
  targetRole: Role;
  slaHours: number;
  defaultPriority: 'NORMAL' | 'HIGH' | 'URGENT';
  requireProof: boolean;
  escalationRole: Role;
}

interface TicketSetupConfig {
  autoEscalateAfterHours: number;
  allowStudentTickets: boolean;
  allowParentTickets: boolean;
  categories: TicketCategoryRule[];
}

interface ChangeRequestRecord {
  id: string;
  requestType: string;
  requesterRole: Role;
  targetRole: Role;
  targetEntity: string;
  targetEntityId: string | null;
  title: string;
  description: string;
  proposedPatchJson: Record<string, unknown> | null;
  attachmentFileId: string | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerRemarks: string | null;
  createdAt: string;
  reviewedAt: string | null;
  requester?: { id: string; fullName: string; email: string; role: string } | null;
  reviewer?: { id: string; fullName: string; email: string; role: string } | null;
}

const TARGET_AUTHORITY_OPTIONS = [
  { value: Role.INSTITUTION_SUPER_ADMIN, label: 'College Admin (Access & Settings)' },
  { value: Role.HOD, label: 'HOD (Dept Records & Attendance)' },
  { value: Role.ADMISSION_OFFICER, label: 'Admissions Officer (CRM Enquiries)' },
  { value: Role.EXAM_CONTROLLER, label: 'Exam Controller (Marks & Results)' },
  { value: Role.REGISTRAR, label: 'Registrar (Certificates & Student Profiles)' },
  { value: Role.ACCOUNTS_MANAGER, label: 'Accounts Manager (Fees & Receipts)' },
  { value: Role.IT_ADMINISTRATOR, label: 'IT Helpdesk (Wi-Fi, Login & Devices)' },
  { value: Role.GRIEVANCE_OFFICER, label: 'Grievance Desk (Campus & Hostel)' },
  { value: Role.PRINCIPAL, label: 'Principal (Urgent Escalations)' },
];

const ENTITY_ROUTES: Record<string, string> = {
  Student: '/college-admin/people',
  AdmissionEnquiry: '/admissions-crm',
  Institution: '/college-admin/branding',
  MarkEntry: '/faculty/marks',
  FeeInvoice: '/accounts',
};

export function ChangeRequestsPanel({
  activeRole,
  onToast,
  defaultEntity,
  defaultEntityId,
}: {
  activeRole: Role;
  onToast: (msg: string) => void;
  defaultEntity?: string;
  defaultEntityId?: string;
}) {
  const [requests, setRequests] = useState<ChangeRequestRecord[]>([]);
  const [setup, setSetup] = useState<TicketSetupConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [mainView, setMainView] = useState<'tickets' | 'setup'>('tickets');
  const [tab, setTab] = useState<'all' | 'mine' | 'inbox'>('all');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});

  // Ticket creation form state
  const [requestType, setRequestType] = useState<string>('DATA_CORRECTION');
  const [targetRole, setTargetRole] = useState<Role>(
    defaultEntity === 'AdmissionEnquiry' ? Role.ADMISSION_OFFICER : Role.HOD,
  );
  const [targetEntity, setTargetEntity] = useState<string>(defaultEntity || 'Student');
  const [targetEntityId, setTargetEntityId] = useState<string>(defaultEntityId || '');
  const [priority, setPriority] = useState<'NORMAL' | 'HIGH' | 'URGENT'>('NORMAL');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [requestedRoleCode, setRequestedRoleCode] = useState<string>(Role.FACULTY);
  const [validDays, setValidDays] = useState('7');
  const [patchField, setPatchField] = useState('phone');
  const [patchValue, setPatchValue] = useState('');
  const [attachmentFile, setAttachmentFile] = useState<StoredFileItem | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Admin setup draft state
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatRole, setNewCatRole] = useState<Role>(Role.IT_ADMINISTRATOR);
  const [newCatSla, setNewCatSla] = useState('24');
  const [savingSetup, setSavingSetup] = useState(false);

  const canEditSetup = [
    Role.INSTITUTION_SUPER_ADMIN,
    Role.PRINCIPAL,
    Role.GRIEVANCE_OFFICER,
    Role.IT_ADMINISTRATOR,
  ].includes(activeRole);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [list, ticketSetup] = await Promise.all([
        apiFetch<ChangeRequestRecord[]>(`/requests?scope=${tab}`),
        apiFetch<TicketSetupConfig>('/requests/ticket-setup'),
      ]);
      setRequests(list);
      setSetup(ticketSetup);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load tickets.');
    } finally {
      setLoading(false);
    }
  }, [tab, onToast]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const qs = new URLSearchParams(window.location.search);
    const entity = qs.get('entity');
    const id = qs.get('id');
    const reqType = qs.get('reqType');
    if (entity) {
      setTargetEntity(entity);
      if (entity === 'AdmissionEnquiry') setTargetRole(Role.ADMISSION_OFFICER);
      if (entity === 'Institution') setTargetRole(Role.INSTITUTION_SUPER_ADMIN);
    }
    if (id) setTargetEntityId(id);
    if (reqType) setRequestType(reqType);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  function handleRequestTypeChange(nextCode: string) {
    setRequestType(nextCode);
    const rule = setup?.categories.find((c) => c.code === nextCode);
    if (rule) {
      setTargetRole(rule.targetRole);
      setPriority(rule.defaultPriority);
    }
    if (nextCode === 'ACCESS_PERMISSION') setTargetEntity('UserRole');
    else if (nextCode === 'MARKS_REOPEN') setTargetEntity('MarkEntry');
    else if (nextCode === 'FEE_ADJUSTMENT') setTargetEntity('FeeInvoice');
    else setTargetEntity(defaultEntity || 'Student');
  }

  async function uploadProof(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('entityType', 'ChangeRequest');
      fd.append('entityId', targetEntityId || 'ticket-proof');
      fd.append('category', 'REQUEST_PROOF');
      const stored = await apiFetch<StoredFileItem>('/storage/upload', { method: 'POST', body: fd });
      setAttachmentFile(stored);
      onToast(`Attached file: ${stored.fileName}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'File upload failed');
    } finally {
      e.target.value = '';
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      onToast('Please enter both a short summary and details.');
      return;
    }
    setSubmitting(true);
    try {
      let proposedPatchJson: Record<string, unknown> | undefined;
      if (requestType === 'ACCESS_PERMISSION') {
        proposedPatchJson = {
          roleCode: requestedRoleCode,
          validDays: Number(validDays) || 7,
        };
      } else if (patchValue.trim() && patchField.trim()) {
        proposedPatchJson = { [patchField.trim()]: patchValue.trim() };
      }

      await apiFetch('/requests', {
        method: 'POST',
        body: JSON.stringify({
          requestType,
          targetRole,
          targetEntity,
          priority,
          ...(targetEntityId.trim() ? { targetEntityId: targetEntityId.trim() } : {}),
          title: title.trim(),
          description: description.trim(),
          ...(proposedPatchJson ? { proposedPatchJson } : {}),
          ...(attachmentFile ? { attachmentFileId: attachmentFile.id } : {}),
        }),
      });
      setTitle('');
      setDescription('');
      setPatchValue('');
      setAttachmentFile(null);
      onToast(`Ticket sent to ${ROLE_DISPLAY_NAMES[targetRole]}`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDecision(id: string, decision: 'APPROVED' | 'REJECTED') {
    try {
      await apiFetch(`/requests/${id}/decide`, {
        method: 'POST',
        body: JSON.stringify({
          decision,
          remarks: remarksMap[id] || (decision === 'APPROVED' ? 'Approved and completed.' : 'Returned for more info.'),
        }),
      });
      onToast(`Ticket marked ${decision.toLowerCase()}`);
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Action not permitted');
    }
  }

  async function handleEscalate(id: string) {
    try {
      await apiFetch(`/requests/${id}/escalate`, {
        method: 'POST',
        body: JSON.stringify({ reason: remarksMap[id] || 'Needs Principal attention' }),
      });
      onToast('Ticket escalated to Principal');
      await loadAll();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not escalate ticket');
    }
  }

  async function saveTicketSetupConfig(nextConfig: TicketSetupConfig) {
    setSavingSetup(true);
    try {
      const saved = await apiFetch<TicketSetupConfig>('/requests/ticket-setup', {
        method: 'PUT',
        body: JSON.stringify(nextConfig),
      });
      setSetup(saved);
      onToast('Ticket routing & SLA rules saved');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save ticket rules');
    } finally {
      setSavingSetup(false);
    }
  }

  function handleAddCategory(e: React.FormEvent) {
    e.preventDefault();
    if (!setup || !newCatLabel.trim()) return;
    const code = newCatLabel
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '_');
    const next: TicketSetupConfig = {
      ...setup,
      categories: [
        ...setup.categories,
        {
          code,
          label: newCatLabel.trim(),
          targetRole: newCatRole,
          slaHours: Number(newCatSla) || 24,
          defaultPriority: 'NORMAL',
          requireProof: false,
          escalationRole: Role.PRINCIPAL,
        },
      ],
    };
    setNewCatLabel('');
    void saveTicketSetupConfig(next);
  }

  const canDecide = useCallback(
    (req: ChangeRequestRecord) => {
      if (req.status !== 'PENDING') return false;
      if (activeRole === Role.INTERNAL_AUDITOR || activeRole === Role.IT_ADMINISTRATOR) return false;
      return (
        req.targetRole === activeRole ||
        activeRole === Role.INSTITUTION_SUPER_ADMIN ||
        activeRole === Role.PRINCIPAL
      );
    },
    [activeRole],
  );

  const pendingInboxCount = useMemo(() => requests.filter((r) => canDecide(r)).length, [requests, canDecide]);
  const selectedRule = setup?.categories.find((c) => c.code === requestType);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-bold text-text">Tickets &amp; Requests</h2>
        <div className="flex items-center gap-2">
          <Button
            variant={mainView === 'tickets' ? 'primary' : 'secondary'}
            onClick={() => setMainView('tickets')}
          >
            Raise &amp; Track Tickets ({requests.length})
          </Button>
          <Button
            variant={mainView === 'setup' ? 'primary' : 'secondary'}
            onClick={() => setMainView('setup')}
          >
            <Settings className="h-4 w-4" aria-hidden="true" /> Ticket Setup Rules
          </Button>
        </div>
      </div>

      {mainView === 'setup' && setup ? (
        <div className="space-y-5 rounded-xl border border-border bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <div>
              <h3 className="text-base font-bold text-text">Ticket Categories, Routing &amp; SLA Setup</h3>
              <p className="text-xs text-muted">
                Choose who handles each type of ticket, how quickly it should be solved, and whether a proof file is needed.
              </p>
            </div>
            <StatusBadge
              label={canEditSetup ? 'Editable by Your Role' : 'View Only'}
              tone={canEditSetup ? 'success' : 'neutral'}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-border bg-bg p-3.5">
              <TextInput
                id="setup-esc"
                label="Escalate After (Hours)"
                type="number"
                disabled={!canEditSetup || savingSetup}
                value={String(setup.autoEscalateAfterHours)}
                onChange={(e) =>
                  setSetup({ ...setup, autoEscalateAfterHours: Number(e.target.value) || 24 })
                }
              />
            </div>
            <div className="rounded-lg border border-border bg-bg p-3.5 flex items-center justify-between">
              <Switch
                label="Students can raise tickets"
                checked={setup.allowStudentTickets}
                onChange={(v) => {
                  const next = { ...setup, allowStudentTickets: v };
                  setSetup(next);
                  if (canEditSetup) void saveTicketSetupConfig(next);
                }}
              />
            </div>
            <div className="rounded-lg border border-border bg-bg p-3.5 flex items-center justify-between">
              <Switch
                label="Parents can raise tickets"
                checked={setup.allowParentTickets}
                onChange={(v) => {
                  const next = { ...setup, allowParentTickets: v };
                  setSetup(next);
                  if (canEditSetup) void saveTicketSetupConfig(next);
                }}
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-bg text-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Category</th>
                  <th className="px-3 py-2.5 font-semibold">Assigned Officer</th>
                  <th className="px-3 py-2.5 font-semibold">Target SLA</th>
                  <th className="px-3 py-2.5 font-semibold">Priority</th>
                  <th className="px-3 py-2.5 font-semibold">Proof Required</th>
                  {canEditSetup && <th className="px-3 py-2.5 font-semibold">Remove</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-surface">
                {setup.categories.map((cat, idx) => (
                  <tr key={cat.code}>
                    <td className="px-3 py-2.5 font-semibold text-text">{cat.label}</td>
                    <td className="px-3 py-2.5">
                      {canEditSetup ? (
                        <select
                          value={cat.targetRole}
                          onChange={(e) => {
                            const updated = setup.categories.map((c, i) =>
                              i === idx ? { ...c, targetRole: e.target.value as Role } : c,
                            );
                            setSetup({ ...setup, categories: updated });
                          }}
                          className="rounded border border-border bg-bg px-2 py-1 text-xs"
                        >
                          {TARGET_AUTHORITY_OPTIONS.map((o) => (
                            <option key={o.value} value={o.value}>
                              {o.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        ROLE_DISPLAY_NAMES[cat.targetRole]
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      {canEditSetup ? (
                        <input
                          type="number"
                          min={1}
                          max={168}
                          value={cat.slaHours}
                          onChange={(e) => {
                            const updated = setup.categories.map((c, i) =>
                              i === idx ? { ...c, slaHours: Number(e.target.value) || 24 } : c,
                            );
                            setSetup({ ...setup, categories: updated });
                          }}
                          className="w-20 rounded border border-border bg-bg px-2 py-1 text-xs"
                        />
                      ) : (
                        `${cat.slaHours} hrs`
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge
                        label={cat.defaultPriority}
                        tone={cat.defaultPriority === 'URGENT' ? 'danger' : cat.defaultPriority === 'HIGH' ? 'warning' : 'neutral'}
                      />
                    </td>
                    <td className="px-3 py-2.5">
                      {canEditSetup ? (
                        <input
                          type="checkbox"
                          checked={cat.requireProof}
                          onChange={(e) => {
                            const updated = setup.categories.map((c, i) =>
                              i === idx ? { ...c, requireProof: e.target.checked } : c,
                            );
                            setSetup({ ...setup, categories: updated });
                          }}
                          aria-label={`Require proof for ${cat.label}`}
                        />
                      ) : cat.requireProof ? (
                        'Yes'
                      ) : (
                        'Optional'
                      )}
                    </td>
                    {canEditSetup && (
                      <td className="px-3 py-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (setup.categories.length <= 1) return;
                            const updated = setup.categories.filter((_, i) => i !== idx);
                            setSetup({ ...setup, categories: updated });
                          }}
                          className="text-danger hover:underline"
                          aria-label={`Remove ${cat.label}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {canEditSetup && (
            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-border pt-4">
              <form onSubmit={handleAddCategory} className="flex flex-wrap items-end gap-2">
                <TextInput
                  id="new-cat-name"
                  label="Add New Ticket Category"
                  value={newCatLabel}
                  onChange={(e) => setNewCatLabel(e.target.value)}
                  placeholder="e.g., Bus Pass / Lab Repair"
                />
                <SelectInput
                  id="new-cat-role"
                  label="Assigned To"
                  value={newCatRole}
                  onChange={(e) => setNewCatRole(e.target.value as Role)}
                  options={TARGET_AUTHORITY_OPTIONS}
                />
                <TextInput
                  id="new-cat-sla"
                  label="SLA (Hrs)"
                  type="number"
                  value={newCatSla}
                  onChange={(e) => setNewCatSla(e.target.value)}
                />
                <Button type="submit" variant="secondary">
                  <Plus className="h-4 w-4" aria-hidden="true" /> Add Category
                </Button>
              </form>

              <Button disabled={savingSetup} onClick={() => void saveTicketSetupConfig(setup)}>
                {savingSetup ? 'Saving Rules...' : 'Save Ticket Setup Rules'}
              </Button>
            </div>
          )}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          {activeRole === Role.INTERNAL_AUDITOR ? (
            <aside className="lg:col-span-5 rounded-xl border border-border bg-surface p-5 text-sm text-muted">
              You have read-only access. You can review tickets here.
            </aside>
          ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-4 rounded-xl border border-border bg-surface p-5 lg:col-span-5"
          >
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <Send className="h-4 w-4 text-primary" aria-hidden="true" />
              <h3 className="text-base font-bold text-text">New Ticket</h3>
            </div>

            <SelectInput
              id="req-type"
              label="Ticket Category"
              value={requestType}
              onChange={(e) => handleRequestTypeChange(e.target.value)}
              options={(setup?.categories ?? [])
                .filter((c) => activeRole !== Role.PLATFORM_OWNER || c.code !== 'IT_SUPPORT')
                .map((c) => ({
                  value: c.code,
                  label: `${c.label} (${c.slaHours}h target)`,
                }))}
            />

            <div className="grid gap-3 sm:grid-cols-2">
              <SelectInput
                id="req-target-role"
                label="Send To Office"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as Role)}
                options={TARGET_AUTHORITY_OPTIONS}
              />
              <SelectInput
                id="req-priority"
                label="Urgency"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'NORMAL' | 'HIGH' | 'URGENT')}
                options={[
                  { value: 'NORMAL', label: 'Normal' },
                  { value: 'HIGH', label: 'High Priority' },
                  { value: 'URGENT', label: 'Urgent' },
                ]}
              />
            </div>

            <TextInput
              id="req-title"
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Fix mobile number or Wi-Fi not working in CSE Block"
              required
            />

            <div className="space-y-1">
              <label htmlFor="req-desc" className="block text-sm font-medium text-text">
                Explain What You Need
              </label>
              <textarea
                id="req-desc"
                rows={3}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Write clearly so the office can fix this quickly..."
                className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text focus:border-primary focus:outline-none"
              />
            </div>

            {requestType === 'ACCESS_PERMISSION' ? (
              <div className="grid gap-3 rounded-lg border border-border bg-bg p-3 sm:grid-cols-2">
                <SelectInput
                  id="req-del-role"
                  label="Role Needed"
                  value={requestedRoleCode}
                  onChange={(e) => setRequestedRoleCode(e.target.value)}
                  options={Object.values(Role).map((r) => ({
                    value: r,
                    label: ROLE_DISPLAY_NAMES[r],
                  }))}
                />
                <TextInput
                  id="req-days"
                  label="Days Needed"
                  type="number"
                  min={1}
                  max={90}
                  value={validDays}
                  onChange={(e) => setValidDays(e.target.value)}
                />
              </div>
            ) : requestType === 'DATA_CORRECTION' ? (
              <div className="grid gap-3 rounded-lg border border-border bg-bg p-3 sm:grid-cols-2">
                <SelectInput
                  id="req-entity"
                  label="Related Record"
                  value={targetEntity}
                  onChange={(e) => setTargetEntity(e.target.value)}
                  options={[
                    { value: 'Student', label: 'Student Profile' },
                    { value: 'AdmissionEnquiry', label: 'Admission Enquiry' },
                    { value: 'Institution', label: 'College Details' },
                    { value: 'MarkEntry', label: 'Marks Record' },
                    { value: 'FeeInvoice', label: 'Fee Bill' },
                  ]}
                />
                <TextInput
                  id="req-entity-id"
                  label="Record ID (Optional)"
                  value={targetEntityId}
                  onChange={(e) => setTargetEntityId(e.target.value)}
                  placeholder="Auto-filled from record"
                />
                <TextInput
                  id="req-field"
                  label="Field to Fix"
                  value={patchField}
                  onChange={(e) => setPatchField(e.target.value)}
                  placeholder="phone, email, city..."
                />
                <TextInput
                  id="req-val"
                  label="Correct Value"
                  value={patchValue}
                  onChange={(e) => setPatchValue(e.target.value)}
                  placeholder="Enter new value"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed border-border bg-bg px-3 py-2.5 text-xs">
              <span className="text-muted">
                {attachmentFile
                  ? `Attached: ${attachmentFile.fileName}`
                  : selectedRule?.requireProof
                    ? 'Required: Upload supporting proof (PDF or Photo)'
                    : 'Optional: Attach a screenshot or document'}
              </span>
              <label className="inline-flex cursor-pointer items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 font-semibold text-primary hover:border-primary">
                <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
                Attach File
                <input
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp"
                  className="sr-only"
                  onChange={uploadProof}
                />
              </label>
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? 'Sending...' : `Send Ticket to ${ROLE_DISPLAY_NAMES[targetRole]}`}
            </Button>
          </form>
          )}

          {/* Right: Ticket Tracker */}
          <div className="space-y-4 rounded-xl border border-border bg-surface p-5 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-text">Tickets &amp; Approvals</h3>
                <p className="text-xs text-muted">
                  Signed in as <strong>{ROLE_DISPLAY_NAMES[activeRole]}</strong> • {pendingInboxCount} waiting for your action
                </p>
              </div>
              <Tabs
                active={tab}
                onChange={(id) => setTab(id as 'all' | 'mine' | 'inbox')}
                tabs={[
                  { id: 'all', label: 'All Visible' },
                  { id: 'inbox', label: `Needs Action (${pendingInboxCount})` },
                  { id: 'mine', label: 'My Tickets' },
                ]}
              />
            </div>

            {loading ? (
              <div className="py-6 text-xs text-muted">Loading tickets...</div>
            ) : requests.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-bg p-8 text-center text-sm text-muted">
                No tickets here right now.
              </div>
            ) : (
              <div className="space-y-3">
                {requests.map((r) => {
                  const actionable = canDecide(r);
                  const statusTone =
                    r.status === 'APPROVED' ? 'success' : r.status === 'REJECTED' ? 'danger' : 'warning';
                  const priorityBadge =
                    typeof r.proposedPatchJson?.priority === 'string' ? r.proposedPatchJson.priority : null;
                  const linkedRoute = ENTITY_ROUTES[r.targetEntity];

                  return (
                    <div key={r.id} className="rounded-xl border border-border bg-bg p-4 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-surface px-2 py-0.5 text-[11px] font-semibold text-primary border border-border">
                              {r.requestType.replace(/_/g, ' ')}
                            </span>
                            {priorityBadge && priorityBadge !== 'NORMAL' && (
                              <StatusBadge
                                label={priorityBadge}
                                tone={priorityBadge === 'URGENT' ? 'danger' : 'warning'}
                              />
                            )}
                            <span className="text-xs text-muted">
                              Assigned: <strong className="text-text">{ROLE_DISPLAY_NAMES[r.targetRole] ?? r.targetRole}</strong>
                            </span>
                          </div>
                          <h4 className="mt-1 text-sm font-bold text-text">{r.title}</h4>
                        </div>
                        <StatusBadge label={r.status} tone={statusTone} />
                      </div>

                      <p className="text-xs text-muted leading-relaxed">{r.description}</p>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <UserCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                          By: <strong className="text-text">{r.requester?.fullName ?? r.requesterRole}</strong>
                        </span>
                        {linkedRoute && (
                          <Link href={linkedRoute} className="font-semibold text-primary hover:underline">
                            Open {r.targetEntity} →
                          </Link>
                        )}
                        {r.attachmentFileId && (
                          <a
                            href={`/api/v1/storage/files/${r.attachmentFileId}/download`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-primary hover:underline"
                          >
                            Open Attached File <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>

                      {r.reviewerRemarks && (
                        <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs text-text">
                          <strong>Note:</strong> {r.reviewerRemarks}
                        </div>
                      )}

                      {actionable ? (
                        <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                          <input
                            type="text"
                            value={remarksMap[r.id] ?? ''}
                            onChange={(e) => setRemarksMap((p) => ({ ...p, [r.id]: e.target.value }))}
                            placeholder="Write reply or reason..."
                            className="min-w-[180px] flex-1 rounded-md border border-border bg-surface px-3 py-1.5 text-xs text-text"
                            aria-label={`Remarks for ${r.title}`}
                          />
                          <Button
                            onClick={() => void handleDecision(r.id, 'APPROVED')}
                            className="!min-h-[34px] !bg-success text-xs"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Approve &amp; Apply
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => void handleDecision(r.id, 'REJECTED')}
                            className="!min-h-[34px] text-xs"
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" /> Reject
                          </Button>
                        </div>
                      ) : r.status === 'PENDING' ? (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted">
                          <span>
                            Waiting for <strong>{ROLE_DISPLAY_NAMES[r.targetRole] ?? r.targetRole}</strong>
                          </span>
                          {r.targetRole !== Role.PRINCIPAL && activeRole !== Role.INTERNAL_AUDITOR && (
                            <button
                              type="button"
                              onClick={() => void handleEscalate(r.id)}
                              className="inline-flex items-center gap-1 font-semibold text-warning hover:underline"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> Escalate to Principal
                            </button>
                          )}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
