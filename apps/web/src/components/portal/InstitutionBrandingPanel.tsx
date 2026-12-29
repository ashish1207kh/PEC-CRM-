'use client';

import React, { useContext, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Palette, RotateCcw, Save, Upload } from 'lucide-react';
import { Role } from '@campusone/shared-types';
import { computeContrastRatio, generateBrandCssVariables } from '@campusone/branding';
import { apiFetch } from '../../lib/api';
import { Button, StatusBadge, TextInput } from '../DesignSystemComponents';
import { PortalContext } from './PortalShell';

interface BrandingPayload {
  institutionName: string;
  shortName: string;
  tagline: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  logoDataUrl: string;
  darkLogoDataUrl: string;
  faviconUrl: string;
  loginBgStyle: string;
  welcomeMessage: string;
  websiteUrl: string;
  supportEmail: string;
  supportPhone: string;
  address: string;
  universityAffiliation: string;
  accreditationDetails: string;
  emailHeader: string;
  emailSignature: string;
  invoiceHeader: string;
  receiptHeader: string;
  certificateHeader: string;
  certFooter: string;
  idCardBranding: string;
  mobileBranding: string;
}

interface RevisionItem {
  id: string;
  revisionNumber: number;
  note?: string | null;
  createdAt: string;
}

const EMPTY_FORM: BrandingPayload = {
  institutionName: '',
  shortName: '',
  tagline: '',
  primaryColor: '#981A1E',
  secondaryColor: '#555555',
  accentColor: '#EB8240',
  logoDataUrl: '',
  darkLogoDataUrl: '',
  faviconUrl: '',
  loginBgStyle: '',
  welcomeMessage: '',
  websiteUrl: '',
  supportEmail: '',
  supportPhone: '',
  address: '',
  universityAffiliation: '',
  accreditationDetails: '',
  emailHeader: '',
  emailSignature: '',
  invoiceHeader: '',
  receiptHeader: '',
  certificateHeader: '',
  certFooter: '',
  idCardBranding: '',
  mobileBranding: '',
};

export function InstitutionBrandingPanel({ onToast }: { onToast: (msg: string) => void }) {
  const { user, reloadInstitution } = useContext(PortalContext);
  const canEdit = user?.role === Role.INSTITUTION_SUPER_ADMIN;

  const [form, setForm] = useState<BrandingPayload>(EMPTY_FORM);
  const [revisions, setRevisions] = useState<RevisionItem[]>([]);
  const [hasDraft, setHasDraft] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    try {
      const res = await apiFetch<{
        published: BrandingPayload & { revisionNumber: number };
        draft: Partial<BrandingPayload> | null;
        revisions: RevisionItem[];
      }>('/branding/current');
      setForm({ ...EMPTY_FORM, ...res.published, ...(res.draft || {}) });
      setHasDraft(Boolean(res.draft));
      setRevisions(res.revisions || []);
    } catch {
      // Retain defaults if offline
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const contrastRatio = computeContrastRatio(form.primaryColor || '#981A1E', '#FFFFFF');
  const previewCssVars = previewMode ? generateBrandCssVariables(form) : {};

  async function saveDraft() {
    setBusy(true);
    try {
      await apiFetch('/branding/draft', { method: 'PATCH', body: JSON.stringify(form) });
      setHasDraft(true);
      setPreviewMode(true);
      onToast('Branding draft saved for live preview before publishing.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to save draft');
    } finally {
      setBusy(false);
    }
  }

  async function publishChanges(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiFetch('/branding/publish', { method: 'POST', body: JSON.stringify(form) });
      await reloadInstitution();
      await load();
      setHasDraft(false);
      setPreviewMode(false);
      onToast('Institution branding published across Login, ERP, CRM, PDFs & Emails.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to publish branding');
    } finally {
      setBusy(false);
    }
  }

  async function handleRollback(revisionId: string) {
    setBusy(true);
    try {
      await apiFetch(`/branding/rollback/${revisionId}`, { method: 'POST' });
      await reloadInstitution();
      await load();
      onToast('Rolled back branding to selected revision.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Rollback failed');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={previewCssVars as React.CSSProperties} className="space-y-6">
      {/* Live Brand Header Card */}
      <div className="rounded-[10px] border border-border bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            {form.logoDataUrl ? (
              <img src={form.logoDataUrl} alt={form.institutionName} className="h-12 w-12 rounded-[8px] border border-border object-contain p-1 bg-white" />
            ) : (
              <span
                className="inline-flex h-12 w-12 items-center justify-center rounded-[10px] text-sm font-bold text-white"
                style={{ backgroundColor: form.primaryColor }}
              >
                {(form.shortName || 'CO').slice(0, 3)}
              </span>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-bold text-text">{form.institutionName || 'Institution Branding'}</h2>
                <StatusBadge label={`WCAG Contrast ${contrastRatio}:1`} tone={contrastRatio >= 4.5 ? 'success' : 'warning'} />
                {hasDraft && <StatusBadge label="Unpublished Draft" tone="warning" />}
              </div>
              <p className="text-xs text-muted">{form.welcomeMessage || form.tagline}</p>
            </div>
          </div>

          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="secondary" onClick={() => setPreviewMode(!previewMode)}>
                <Eye className="h-4 w-4" aria-hidden="true" />
                {previewMode ? 'Exit Preview' : 'Preview Live'}
              </Button>
              <Button type="button" variant="secondary" onClick={() => void saveDraft()} disabled={busy}>
                <Save className="h-4 w-4" aria-hidden="true" /> Save Draft
              </Button>
            </div>
          )}
        </div>

        <form onSubmit={publishChanges} className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <TextInput id="b-name" label="Full Institution Name" value={form.institutionName} onChange={(e) => setForm({ ...form, institutionName: e.target.value })} disabled={!canEdit} required />
            <TextInput id="b-short" label="Short Name" value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-welcome" label="Login Welcome Message" value={form.welcomeMessage} onChange={(e) => setForm({ ...form, welcomeMessage: e.target.value })} disabled={!canEdit} />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <label className="block text-xs font-semibold text-text">
              Primary Colour ({form.primaryColor})
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} disabled={!canEdit} className="h-9 w-12 rounded border border-border" />
                <input type="text" value={form.primaryColor} onChange={(e) => setForm({ ...form, primaryColor: e.target.value })} disabled={!canEdit} className="flex-1 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs" />
              </div>
            </label>
            <label className="block text-xs font-semibold text-text">
              Secondary Colour ({form.secondaryColor})
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} disabled={!canEdit} className="h-9 w-12 rounded border border-border" />
                <input type="text" value={form.secondaryColor} onChange={(e) => setForm({ ...form, secondaryColor: e.target.value })} disabled={!canEdit} className="flex-1 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs" />
              </div>
            </label>
            <label className="block text-xs font-semibold text-text">
              Accent Colour ({form.accentColor})
              <div className="mt-1 flex items-center gap-2">
                <input type="color" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} disabled={!canEdit} className="h-9 w-12 rounded border border-border" />
                <input type="text" value={form.accentColor} onChange={(e) => setForm({ ...form, accentColor: e.target.value })} disabled={!canEdit} className="flex-1 rounded-[10px] border border-border bg-bg px-3 py-1.5 text-xs" />
              </div>
            </label>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <TextInput id="b-logo" label="Logo URL / Data URI" value={form.logoDataUrl} onChange={(e) => setForm({ ...form, logoDataUrl: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-favicon" label="Favicon URL / Data URI" value={form.faviconUrl} onChange={(e) => setForm({ ...form, faviconUrl: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-sup-email" label="Support Email" value={form.supportEmail} onChange={(e) => setForm({ ...form, supportEmail: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-sup-phone" label="Support Phone" value={form.supportPhone} onChange={(e) => setForm({ ...form, supportPhone: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-affil" label="University Affiliation" value={form.universityAffiliation} onChange={(e) => setForm({ ...form, universityAffiliation: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-accr" label="Accreditation Details" value={form.accreditationDetails} onChange={(e) => setForm({ ...form, accreditationDetails: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-email-sig" label="Email Signature" value={form.emailSignature} onChange={(e) => setForm({ ...form, emailSignature: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-inv-hdr" label="Invoice & Receipt Header" value={form.invoiceHeader} onChange={(e) => setForm({ ...form, invoiceHeader: e.target.value, receiptHeader: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-cert-hdr" label="Certificate & ID Card Header" value={form.certificateHeader} onChange={(e) => setForm({ ...form, certificateHeader: e.target.value, idCardBranding: e.target.value })} disabled={!canEdit} />
            <TextInput id="b-mob-brand" label="Mobile App Brand Title" value={form.mobileBranding} onChange={(e) => setForm({ ...form, mobileBranding: e.target.value })} disabled={!canEdit} />
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button type="submit" disabled={busy}>
                <Upload className="h-4 w-4" aria-hidden="true" />
                {busy ? 'Publishing...' : 'Publish Branding Across Institution'}
              </Button>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Palette className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Changes apply strictly to your institution tenant.
              </span>
            </div>
          )}
        </form>
      </div>

      {/* Revision History & Rollback */}
      <div className="rounded-[10px] border border-border bg-surface p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-text">Branding Revision History &amp; Rollback ({revisions.length})</h3>
          <span className="inline-flex items-center gap-1 text-[11px] text-success">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Audit Logged
          </span>
        </div>
        {revisions.length === 0 ? (
          <p className="text-xs text-muted">Publish a revision above to track history and rollback checkpoints.</p>
        ) : (
          <div className="space-y-2 text-xs">
            {revisions.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-bg p-3">
                <div>
                  <strong>Revision v{r.revisionNumber}</strong> — {r.note || 'Published branding update'}
                  <div className="text-[11px] text-muted">{new Date(r.createdAt).toLocaleString('en-IN')}</div>
                </div>
                {canEdit && (
                  <button
                    type="button"
                    onClick={() => void handleRollback(r.id)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-[8px] border border-border bg-surface px-3 py-1.5 font-semibold text-text hover:border-primary"
                  >
                    <RotateCcw className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Rollback
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
