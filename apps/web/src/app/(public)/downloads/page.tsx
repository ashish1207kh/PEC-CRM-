'use client';

import React from 'react';
import Link from 'next/link';
import { Download } from 'lucide-react';

const DOCS = [
  { title: 'UG Autonomous Regulations R2024 Summary', fileName: 'PEC-R2024-Summary.txt', content: 'Prathyusha Engineering College - UG R2024 Summary\nAttendance min: 75% overall (Zero OD waiver; 65-74% DCC relaxation).\nAssessment splits: Theory 40/60, Integrated 50/50, Practical 60/40.\nPassing: >=45% ESE and >=50% Total.\n' },
  { title: 'TNEA Counselling Code 1110 Admissions Checklist', fileName: 'PEC-Admissions-Checklist.txt', content: 'PEC TNEA Counselling Code: 1110\nRequired Originals: 10th & 12th Mark Sheets, TC, Community Certificate, Allotment Order, Passport Photos.\nSubmit enquiry online at /admissions.\n' },
  { title: 'Campusone Sign-In & Security Checklist', fileName: 'Campusone-Student-Parent-Guide.txt', content: 'Sign in at /login using your college email or username.\nStudents & Parents view strictly scoped records.\nReport any incorrect record via Campusone Tickets after login.\n' },
];

export default function DownloadsPage() {
  function downloadText(fileName: string, content: string) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Public Downloads &amp; Institutional Handbooks</h1>
        <p className="mt-1 text-sm text-muted">
          Public checklists and summaries. Signed-in confidential files remain in Campusone Vault at <Link href="/login" className="text-primary underline">/login</Link>.
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        {DOCS.map((doc) => (
          <div key={doc.fileName} className="flex flex-col justify-between rounded-xl border border-border bg-surface p-5">
            <div>
              <h2 className="text-sm font-bold text-text">{doc.title}</h2>
              <p className="mt-1 text-xs text-muted">Text summary for offline campus reference.</p>
            </div>
            <button
              type="button"
              onClick={() => downloadText(doc.fileName, doc.content)}
              className="mt-4 inline-flex items-center gap-1.5 self-start rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
