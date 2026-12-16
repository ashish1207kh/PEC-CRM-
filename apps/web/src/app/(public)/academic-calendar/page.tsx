import React from 'react';
import { AcademicCalendarWidget } from '../../../components/DesignSystemComponents';

export default function AcademicCalendarPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Academic Calendar (2026–27 Framework)</h1>
        <p className="mt-1 text-sm text-muted">
          Semester schedules and CIA test windows (exact circular dates confirmed by Principal &amp; COE per semester).
        </p>
      </div>
      <AcademicCalendarWidget />
    </div>
  );
}
