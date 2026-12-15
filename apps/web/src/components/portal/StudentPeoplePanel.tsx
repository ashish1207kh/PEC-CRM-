'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Mail, Pencil, Phone, Plus, Search, Ticket, UserCheck } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import {
  Button,
  DataTable,
  Drawer,
  Modal,
  SelectInput,
  StatusBadge,
  TextInput,
} from '../DesignSystemComponents';
import { DocumentVaultPanel } from './DocumentVaultPanel';

interface LiveStudent extends Record<string, unknown> {
  id: string;
  registerNumber: string;
  fullName: string;
  email: string;
  phone?: string | null;
  sectionId: string;
  status: string;
  section?: { id: string; name: string };
}

interface SectionOption {
  id: string;
  name: string;
}

export function StudentPeoplePanel({
  activeRole,
  onToast,
}: {
  activeRole: Role;
  onToast: (msg: string) => void;
}) {
  const [students, setStudents] = useState<LiveStudent[]>([]);
  const [sections, setSections] = useState<SectionOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<LiveStudent | null>(null);
  const [drawerMode, setDrawerMode] = useState<'view' | 'edit'>('view');
  const [saving, setSaving] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [editForm, setEditForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    sectionId: '',
    status: 'ACTIVE',
  });

  const [createForm, setCreateForm] = useState({
    registerNumber: '',
    fullName: '',
    email: '',
    sectionId: '',
  });

  const canEditStudents = [
    Role.INSTITUTION_SUPER_ADMIN,
    Role.REGISTRAR,
    Role.ADMISSION_OFFICER,
    Role.ADMIN_OFFICER,
  ].includes(activeRole);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, overview] = await Promise.all([
        apiFetch<LiveStudent[]>('/college/students'),
        apiFetch<{ sections: SectionOption[] }>('/setup/overview').catch(() => ({ sections: [] })),
      ]);
      setStudents(list);
      setSections(overview.sections ?? []);
      if (overview.sections?.[0]) {
        setCreateForm((prev) => ({ ...prev, sectionId: prev.sectionId || overview.sections[0].id }));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to load student directory');
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  function openStudent(stu: LiveStudent, mode: 'view' | 'edit' = 'view') {
    setSelected(stu);
    setDrawerMode(mode);
    setEditForm({
      fullName: stu.fullName,
      email: stu.email,
      phone: stu.phone ?? '',
      sectionId: stu.sectionId,
      status: stu.status || 'ACTIVE',
    });
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      const updated = await apiFetch<LiveStudent>(`/college/students/${selected.id}`, {
        method: 'PATCH',
        body: JSON.stringify(editForm),
      });
      setStudents((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      setSelected(updated);
      setDrawerMode('view');
      onToast(`Updated profile for ${updated.fullName}`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save student changes');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateStudent(e: React.FormEvent) {
    e.preventDefault();
    try {
      await apiFetch('/college/students', {
        method: 'POST',
        body: JSON.stringify(createForm),
      });
      setCreateForm({ registerNumber: '', fullName: '', email: '', sectionId: sections[0]?.id ?? '' });
      setAddOpen(false);
      onToast('Student added to college directory');
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not add student');
    }
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.registerNumber.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        (s.section?.name ?? '').toLowerCase().includes(q),
    );
  }, [students, search]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search register no, name, or section..."
            className="w-full rounded-md border border-border bg-bg py-2 pl-9 pr-3 text-sm text-text focus:border-primary focus:outline-none"
            aria-label="Search students"
          />
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge label={`${filtered.length} Students`} tone="primary" />
          {canEditStudents && (
            <Button onClick={() => setAddOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add Student
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-8 text-sm text-muted">Loading students...</div>
      ) : (
        <DataTable
          rows={filtered.map((s) => ({
            ...s,
            sectionName: s.section?.name ?? 'CSE-A',
          }))}
          exportFile="campusone_students.csv"
          columns={[
            { key: 'registerNumber', label: 'Register No', numeric: true },
            {
              key: 'fullName',
              label: 'Student Name',
              render: (r) => (
                <button
                  type="button"
                  onClick={() => openStudent(r as unknown as LiveStudent, 'view')}
                  className="font-semibold text-primary hover:underline text-left"
                >
                  {String(r.fullName)}
                </button>
              ),
            },
            { key: 'sectionName', label: 'Section' },
            { key: 'email', label: 'Email' },
            {
              key: 'status',
              label: 'Status',
              render: (r) => (
                <StatusBadge
                  label={String(r.status)}
                  tone={String(r.status) === 'ACTIVE' ? 'success' : 'neutral'}
                />
              ),
            },
            {
              key: 'id',
              label: 'Actions',
              render: (r) => {
                const stu = r as unknown as LiveStudent;
                return (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openStudent(stu, 'view')}
                      className="rounded border border-border bg-bg px-2.5 py-1 text-xs font-medium text-text hover:border-primary"
                    >
                      View &amp; Files
                    </button>
                    {canEditStudents && (
                      <button
                        type="button"
                        onClick={() => openStudent(stu, 'edit')}
                        className="rounded border border-primary/40 bg-selected px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-white"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                );
              },
            },
          ]}
        />
      )}

      {/* Separate Clean View Design vs Edit Design Drawer */}
      <Drawer
        open={Boolean(selected)}
        title={selected ? `${selected.fullName} • ${drawerMode === 'edit' ? 'Edit Profile' : 'Student Card'}` : 'Student'}
        onClose={() => setSelected(null)}
      >
        {selected && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <StatusBadge label={selected.registerNumber} tone="primary" />
                <StatusBadge
                  label={selected.status}
                  tone={selected.status === 'ACTIVE' ? 'success' : 'neutral'}
                />
              </div>
              <div className="flex items-center gap-2">
                {canEditStudents && (
                  <Button
                    variant="secondary"
                    onClick={() => setDrawerMode(drawerMode === 'view' ? 'edit' : 'view')}
                    className="!min-h-[34px] text-xs"
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    {drawerMode === 'view' ? 'Edit Details' : 'View Card'}
                  </Button>
                )}
              </div>
            </div>

            {drawerMode === 'view' ? (
              <div className="space-y-5">
                <div className="grid gap-3 rounded-xl border border-border bg-bg p-4 text-sm">
                  <div className="flex items-center gap-2 text-text">
                    <UserCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                    <strong>Section:</strong> {selected.section?.name ?? 'CSE-A'}
                  </div>
                  <div className="flex items-center gap-2 text-text">
                    <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{selected.email}</span>
                  </div>
                  <div className="flex items-center gap-2 text-text">
                    <Phone className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>{selected.phone || 'Not added yet'}</span>
                  </div>
                </div>

                <DocumentVaultPanel
                  entityType="Student"
                  entityId={selected.id}
                  category="STUDENT_DOC"
                  canUpload={canEditStudents}
                  canDelete={activeRole === Role.INSTITUTION_SUPER_ADMIN || activeRole === Role.REGISTRAR}
                  title="Student Documents & Certificates"
                  onToast={onToast}
                />

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-bg p-3.5 text-xs">
                  <span className="text-muted">Notice a mistake or need a certificate?</span>
                  <Link
                    href={`/tickets?entity=Student&id=${encodeURIComponent(selected.id)}`}
                    className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 font-semibold text-white hover:bg-primary-hover"
                  >
                    <Ticket className="h-3.5 w-3.5" aria-hidden="true" /> Raise Fix Ticket
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSaveEdit} className="space-y-4">
                <TextInput
                  id="stu-name"
                  label="Full Name"
                  value={editForm.fullName}
                  onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                  required
                />
                <TextInput
                  id="stu-email"
                  label="Campus Email"
                  type="email"
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  required
                />
                <TextInput
                  id="stu-phone"
                  label="Mobile Number"
                  value={editForm.phone}
                  onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                />
                {sections.length > 0 && (
                  <SelectInput
                    id="stu-sec"
                    label="Class Section"
                    value={editForm.sectionId}
                    onChange={(e) => setEditForm({ ...editForm, sectionId: e.target.value })}
                    options={sections.map((sec) => ({ value: sec.id, label: sec.name }))}
                  />
                )}
                <SelectInput
                  id="stu-status"
                  label="Status"
                  value={editForm.status}
                  onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}
                  options={[
                    { value: 'ACTIVE', label: 'Active' },
                    { value: 'GRADUATED', label: 'Graduated' },
                    { value: 'DISCONTINUED', label: 'Discontinued' },
                  ]}
                />
                <div className="flex items-center gap-2 pt-2">
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Student Changes'}
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => setDrawerMode('view')}>
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>
        )}
      </Drawer>

      {/* Add Student Modal */}
      <Modal open={addOpen} title="Add New Student" onClose={() => setAddOpen(false)}>
        <form onSubmit={handleCreateStudent} className="space-y-3">
          <TextInput
            id="new-stu-reg"
            label="Register Number"
            value={createForm.registerNumber}
            onChange={(e) => setCreateForm({ ...createForm, registerNumber: e.target.value })}
            required
          />
          <TextInput
            id="new-stu-name"
            label="Full Name"
            value={createForm.fullName}
            onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })}
            required
          />
          <TextInput
            id="new-stu-email"
            label="Email"
            type="email"
            value={createForm.email}
            onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
            required
          />
          {sections.length > 0 && (
            <SelectInput
              id="new-stu-sec"
              label="Section"
              value={createForm.sectionId}
              onChange={(e) => setCreateForm({ ...createForm, sectionId: e.target.value })}
              options={sections.map((sec) => ({ value: sec.id, label: sec.name }))}
            />
          )}
          <Button type="submit" className="w-full">
            Save Student
          </Button>
        </form>
      </Modal>
    </div>
  );
}
