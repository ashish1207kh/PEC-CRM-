'use client';

import React, { useContext, useEffect, useState } from 'react';
import { Building2, CheckCircle2, Globe, Mail, Pencil, Phone } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { COLLEGE_SETTINGS } from '../../data/repos';
import { Button, StatusBadge, TextInput } from '../DesignSystemComponents';
import { PortalContext } from './PortalShell';

export function InstitutionBrandingPanel({
  onToast,
}: {
  onToast: (msg: string) => void;
}) {
  const { user, institutionProfile, reloadInstitution } = useContext(PortalContext);
  const inst = institutionProfile?.institution;
  const depts = institutionProfile?.departments ?? [];
  const canEdit = user?.role === Role.INSTITUTION_SUPER_ADMIN;

  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: inst?.name ?? COLLEGE_SETTINGS.name,
    tneaCode: inst?.tneaCode ?? '1110',
    subtitle: inst?.subtitle ?? COLLEGE_SETTINGS.subtitle,
    accreditation: inst?.accreditation ?? COLLEGE_SETTINGS.affiliation,
    address: inst?.address ?? COLLEGE_SETTINGS.address,
    phone: inst?.phone ?? COLLEGE_SETTINGS.phone,
    email: inst?.email ?? COLLEGE_SETTINGS.email,
    website: inst?.website ?? 'https://prathyusha.edu.in',
  });

  useEffect(() => {
    if (inst) {
      setForm({
        name: inst.name,
        tneaCode: inst.tneaCode ?? '1110',
        subtitle: inst.subtitle ?? COLLEGE_SETTINGS.subtitle,
        accreditation: inst.accreditation ?? COLLEGE_SETTINGS.affiliation,
        address: inst.address ?? COLLEGE_SETTINGS.address,
        phone: inst.phone ?? COLLEGE_SETTINGS.phone,
        email: inst.email ?? COLLEGE_SETTINGS.email,
        website: inst.website ?? 'https://prathyusha.edu.in',
      });
    }
  }, [inst]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/setup/institution', {
        method: 'PATCH',
        body: JSON.stringify(form),
      });
      await reloadInstitution();
      setEditing(false);
      onToast('College profile updated across Campusone');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save college profile');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Structured View Design */}
      <div className="rounded-xl border border-border bg-surface p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-4">
            <img
              src={COLLEGE_SETTINGS.logoPath}
              alt={form.name}
              className="h-14 w-auto rounded-lg border border-border bg-white object-contain p-1"
            />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-text">{form.name}</h2>
                {form.tneaCode && <StatusBadge label={`TNEA Code ${form.tneaCode}`} tone="primary" />}
              </div>
              <p className="mt-0.5 text-sm text-muted">{form.subtitle}</p>
              <p className="mt-1 text-xs font-medium text-primary">{form.accreditation}</p>
            </div>
          </div>

          {canEdit && (
            <Button variant={editing ? 'secondary' : 'primary'} onClick={() => setEditing(!editing)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              {editing ? 'Cancel Edit' : 'Edit College Details'}
            </Button>
          )}
        </div>

        {!editing ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3 text-sm">
              <div className="rounded-lg border border-border bg-bg p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Building2 className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Campus Address
                </div>
                <div className="mt-1 text-text">{form.address}</div>
              </div>
              <div className="rounded-lg border border-border bg-bg p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Phone className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Admissions Helpline
                </div>
                <div className="mt-1 text-text">{form.phone}</div>
                <div className="mt-1 flex items-center gap-1 text-xs text-muted">
                  <Mail className="h-3 w-3" aria-hidden="true" /> {form.email}
                </div>
              </div>
              <div className="rounded-lg border border-border bg-bg p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> Official Website
                </div>
                <div className="mt-1 text-text">{form.website}</div>
                <div className="mt-1 flex items-center gap-1 text-xs text-success">
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Active Across Portal
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-bg p-4">
              <div className="text-xs font-semibold text-muted">
                Active Departments ({depts.length})
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                {depts.map((d) => (
                  <span
                    key={d.code}
                    className="rounded-md border border-border bg-surface px-2.5 py-1 text-xs font-medium text-text"
                  >
                    <strong>{d.code}</strong> • {d.name}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Clean Edit Design */
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <TextInput
                id="inst-name"
                label="College Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <TextInput
                id="inst-tnea"
                label="TNEA Counselling Code"
                value={form.tneaCode}
                onChange={(e) => setForm({ ...form, tneaCode: e.target.value })}
              />
              <TextInput
                id="inst-sub"
                label="Subtitle / University Affiliation"
                value={form.subtitle}
                onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
              />
              <TextInput
                id="inst-acc"
                label="Accreditation (AICTE / NAAC / NBA)"
                value={form.accreditation}
                onChange={(e) => setForm({ ...form, accreditation: e.target.value })}
              />
              <TextInput
                id="inst-addr"
                label="Campus Address"
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
              <TextInput
                id="inst-phone"
                label="Admissions Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <TextInput
                id="inst-email"
                label="Admissions Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <TextInput
                id="inst-web"
                label="Official Website"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
            </div>
            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save College Details'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                Cancel
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
