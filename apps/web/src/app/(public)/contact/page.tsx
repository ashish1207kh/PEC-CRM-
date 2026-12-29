import React from 'react';
import { Mail, MapPin, Phone } from 'lucide-react';
import { PEC_PUBLIC } from '../../../data/publicSiteData';
import { PublicEnquiryForm } from '../../../components/public/PublicEnquiryForm';

export default function ContactPublicPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="rounded-xl border border-border bg-surface p-7">
        <h1 className="text-2xl font-bold text-text">Contact {PEC_PUBLIC.name}</h1>
        <p className="mt-1 text-sm text-muted">Official campus address and institutional contact details.</p>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-border bg-bg p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <MapPin className="h-4 w-4" aria-hidden="true" /> Campus Address
            </div>
            <p className="mt-2 text-xs leading-relaxed text-text">{PEC_PUBLIC.address}</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Phone className="h-4 w-4" aria-hidden="true" /> Campus Helpline
            </div>
            <p className="mt-2 text-xs text-text">{PEC_PUBLIC.phone}</p>
          </div>
          <div className="rounded-lg border border-border bg-bg p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-primary">
              <Mail className="h-4 w-4" aria-hidden="true" /> Official Email
            </div>
            <p className="mt-2 text-xs text-text">{PEC_PUBLIC.email}</p>
          </div>
        </div>
      </div>

      <PublicEnquiryForm
        sourceLabel="Website Contact Form"
        heading="Send a General Campus Inquiry (PEC01)"
        subtitle="Messages are logged securely for Prathyusha Engineering College Admission & Admin Help Desk. For Campusone software sales, visit /book-demo."
      />
    </div>
  );
}
