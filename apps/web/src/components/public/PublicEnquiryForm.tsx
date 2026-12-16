'use client';

import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { PEC_DEPARTMENTS } from '../../data/publicSiteData';

export function PublicEnquiryForm({
  sourceLabel = 'Official Website Enquiry Form',
  heading = 'Submit Admission Enquiry',
  subtitle = 'Your enquiry enters Prathyusha Engineering College Admissions CRM immediately for counsellor review.',
}: {
  sourceLabel?: string;
  heading?: string;
  subtitle?: string;
}) {
  const [form, setForm] = useState({
    applicantName: '',
    email: '',
    phone: '',
    courseInterest: 'Computer Science and Engineering',
    quota: 'TNEA Counselling',
    cutoffScore: '',
    city: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/v1/public/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          institutionCode: 'PEC01',
          applicantName: form.applicantName,
          email: form.email,
          phone: form.phone,
          courseInterest: form.courseInterest,
          quota: form.quota,
          cutoffScore: form.cutoffScore ? Number(form.cutoffScore) : undefined,
          city: form.city || undefined,
          notes: form.notes || undefined,
          source: sourceLabel,
        }),
      });
      const json = (await res.json()) as { id?: string; message?: string };
      if (!res.ok) throw new Error(json.message || 'Unable to submit enquiry');
      setSubmittedRef(json.id || 'RECEIVED');
      setForm({
        applicantName: '',
        email: '',
        phone: '',
        courseInterest: 'Computer Science and Engineering',
        quota: 'TNEA Counselling',
        cutoffScore: '',
        city: '',
        notes: '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-6">
      <h2 className="text-lg font-bold text-text">{heading}</h2>
      <p className="mt-1 text-xs text-muted">{subtitle}</p>

      {submittedRef && (
        <div role="status" className="mt-4 flex items-start gap-2.5 rounded-lg border border-success/40 bg-emerald-50 p-4 text-xs text-success">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <strong>Enquiry logged successfully (Ref: {submittedRef.slice(0, 8)}).</strong> Our Admission Office team will contact you during campus working hours.
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-danger/30 bg-red-50 p-3 text-xs text-danger">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="pub-name" className="block text-xs font-semibold text-muted">Full Name *</label>
          <input
            id="pub-name"
            required
            value={form.applicantName}
            onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
            placeholder="Applicant / Student name"
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          />
        </div>
        <div>
          <label htmlFor="pub-phone" className="block text-xs font-semibold text-muted">Mobile Number *</label>
          <input
            id="pub-phone"
            required
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            placeholder="10-digit mobile number"
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          />
        </div>
        <div>
          <label htmlFor="pub-email" className="block text-xs font-semibold text-muted">Email Address *</label>
          <input
            id="pub-email"
            type="email"
            required
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="applicant@example.com"
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          />
        </div>
        <div>
          <label htmlFor="pub-course" className="block text-xs font-semibold text-muted">Preferred Programme *</label>
          <select
            id="pub-course"
            value={form.courseInterest}
            onChange={(e) => setForm({ ...form, courseInterest: e.target.value })}
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          >
            {PEC_DEPARTMENTS.filter((d) => d.level !== 'FOUNDATION').map((d) => (
              <option key={d.code} value={d.name}>{d.name} ({d.level})</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pub-quota" className="block text-xs font-semibold text-muted">Admission Category</label>
          <select
            id="pub-quota"
            value={form.quota}
            onChange={(e) => setForm({ ...form, quota: e.target.value })}
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          >
            <option>TNEA Counselling (Code 1110)</option>
            <option>Management Quota</option>
            <option>Lateral Entry (2nd Year)</option>
            <option>PG (TANCET / CEETA-PG)</option>
            <option>General Campus Query</option>
          </select>
        </div>
        <div>
          <label htmlFor="pub-city" className="block text-xs font-semibold text-muted">City / District</label>
          <input
            id="pub-city"
            value={form.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
            placeholder="e.g. Chennai / Tiruvallur"
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="pub-notes" className="block text-xs font-semibold text-muted">Additional Notes / Questions</label>
          <textarea
            id="pub-notes"
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional: TNEA rank/cutoff, hostel requirement, transport route, or scholarship question"
            className="mt-1 w-full rounded-lg border border-border bg-bg px-3 py-2 text-sm text-text"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-white transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Enquiry'}
          </button>
        </div>
      </form>
    </div>
  );
}
