'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Banner, StatusBadge } from '../../components/DesignSystemComponents';

const FLOWS = [
  { id: 'F-01', title: '1. Account Activation & Two-Step Verification', route: '/profile', steps: 'Admin creates account -> First-time Activate + Privacy Consent -> Set password -> Setup 2FA + 6 backup codes', failure: 'Expired code or missing consent stops activation', notified: 'User & College Admin' },
  { id: 'F-02', title: '2. Enquiry -> Admitted Student -> Parent Linked', route: '/admissions/pipeline', steps: 'Add Enquiry -> Duplicate check -> Move across Admissions Board -> Convert to Student without retyping', failure: 'Duplicate phone warns staff; Lost asks for a reason', notified: 'Admissions Staff & Admin' },
  { id: 'F-03', title: '3. Upload Student Spreadsheet with Error Check', route: '/college-admin/import', steps: 'Upload CSV/Excel -> Match columns -> Preview -> Fix row errors -> Confirm valid rows', failure: 'Duplicate register numbers are skipped with downloadable error list', notified: 'College Admin' },
  { id: 'F-04', title: '4. Build Timetable with Automatic Clash Warning', route: '/hod/timetable', steps: 'Pick subject -> Place in Day & Period -> System checks teacher and room clashes -> Save', failure: 'Double-booked teacher or classroom blocks save with clear warning', notified: 'Faculty & Students' },
  { id: 'F-05', title: '5. Mark 60 Students in Under 1 Minute & Rotating QR', route: '/faculty/attendance', steps: 'Everyone starts Present -> Tap only absent students (or project 4s rotating QR) -> Save Attendance', failure: 'Expired QR, wrong class, or duplicate scan rejected', notified: 'Student, Parent (if low), HOD' },
  { id: 'F-06', title: '6. Marks Entry -> HOD Approval -> Exam Cell Publish', route: '/faculty/marks', steps: 'Type or paste from Excel -> Teacher Verify -> HOD Approve -> Exam Cell Publish (Locked Version)', failure: 'Out-of-range marks flagged inline; HOD can return with notes', notified: 'Faculty, HOD, Exam Cell, Student & Parent' },
  { id: 'F-07', title: '7. Scan Paper Marks & Side-by-Side AI Review', route: '/faculty/ai-review', steps: 'Upload scan -> Local AI reads numbers -> Uncertain boxes sorted to top -> Human edits & approves', failure: 'Blurry/unreadable sheet routes to manual entry', notified: 'Faculty & Exam Cell' },
  { id: 'F-08', title: '8. Fee Bill -> Counter Payment -> Printable Receipt', route: '/accounts/payments', steps: 'Create bill -> Take Cash/Cheque/DD/Ref at counter -> Print official receipt -> Approval needed to cancel', failure: 'Closed cash register locks further edits', notified: 'Student, Parent, Accounts, Principal' },
  { id: 'F-09', title: '9. Raise Complaint -> Assign -> Escalate -> Solve', route: '/student/services', steps: 'Raise ticket -> Assigned to Hostel/Mess/Dept -> Escalated if delayed -> Marked solved', failure: 'Overdue tickets escalate to Principal', notified: 'Student, Staff, HOD/Principal' },
  { id: 'F-10', title: '10. Promote Class to Next Semester', route: '/college-admin/people', steps: 'Choose batch -> Apply promotion rules -> Preview eligible vs held-back students -> Confirm', failure: 'Detained students held back with reason logged', notified: 'College Admin, HOD, Students' },
];

export default function FlowsPage() {
  return (
    <main className="min-h-screen bg-bg p-6 text-text md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold">CampusOne End-to-End Workflows</h1>
            <p className="text-sm text-muted">Click any workflow to open its real dedicated page.</p>
          </div>
          <Link href="/preview" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white">
            All Portals
          </Link>
        </div>

        <Banner tone="info" title="Design preview, sample data" message="Every workflow launches directly into its separate page route." />

        <div className="space-y-3">
          {FLOWS.map((f) => (
            <div key={f.id} className="rounded-xl border border-border bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <StatusBadge label={f.id} tone="primary" />
                  <h2 className="text-base font-semibold">{f.title}</h2>
                </div>
                <Link href={f.route} className="inline-flex items-center gap-1.5 rounded-lg border border-primary px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-selected">
                  Open Page <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-2.5 text-sm text-text">{f.steps}</div>
              <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
                <span><strong>Safety check:</strong> {f.failure}</span>
                <span><strong>Who is notified:</strong> {f.notified}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
