'use client';

import React, { useContext } from 'react';
import { Role } from '@campusone/shared-types';
import { PortalContext } from '../portal/PortalShell';
import { RoleDashboardHome } from '../portal/RoleDashboards';
import { AcademicsPanel } from '../portal/AcademicsPanel';
import { PeopleSetupView } from '../modules/PeopleSetupView';
import { StudentPeoplePanel } from '../portal/StudentPeoplePanel';
import { AttendanceView } from '../modules/AttendanceView';
import { MarksView } from '../modules/MarksView';
import { ServicesView } from '../modules/ServicesView';
import { DocumentVaultPanel } from '../portal/DocumentVaultPanel';
import { ReportsWorkspace } from '../portal/ReportsWorkspace';
import { InstitutionBrandingPanel } from '../portal/InstitutionBrandingPanel';
import { CoePublishPanel, OpsWorkspacePanel } from '../portal/EnterpriseModules';
import { ROLE_HOME_ROUTES } from '../../registry/screens';
import Link from 'next/link';

export function ErpWorkspaceView({
  institutionCode,
  section,
}: {
  institutionCode?: string;
  section?: string;
}) {
  const { user, toast } = useContext(PortalContext);
  const role = user?.role ?? Role.STUDENT;
  const sec = (section || '').toLowerCase();

  if (!sec || sec === 'dashboard') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-border bg-surface p-5">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {institutionCode || user?.institutionCode || 'CAMPUS'} · College ERP Application
            </div>
            <h1 className="mt-1 text-xl font-bold text-text">Welcome, {user?.fullName || 'Campus User'}</h1>
            <p className="text-xs text-muted">
              Role-scoped academic, timetable, attendance, examination, finance &amp; campus workspace.
            </p>
          </div>
          <Link
            href={ROLE_HOME_ROUTES[role] || '/student'}
            className="rounded-[10px] border border-border bg-bg px-3.5 py-2 text-xs font-semibold text-text hover:border-primary"
          >
            Classic Portal View →
          </Link>
        </div>

        <RoleDashboardHome role={role} fullName={user?.fullName} />
      </div>
    );
  }

  if (sec === 'academics' || sec === 'timetable' || sec === 'departments') {
    return <AcademicsPanel role={role} onToast={toast} />;
  }
  if (sec === 'students' || sec === 'parents' || sec === 'faculty') {
    if (role === Role.INSTITUTION_SUPER_ADMIN || role === Role.REGISTRAR) {
      return <StudentPeoplePanel activeRole={role} onToast={toast} />;
    }
    return <PeopleSetupView role={role} onToast={toast} />;
  }
  if (sec === 'attendance') {
    return <AttendanceView role={role} onToast={toast} />;
  }
  if (sec === 'examinations') {
    return <MarksView role={role} onToast={toast} />;
  }
  if (sec === 'results') {
    if (role === Role.EXAM_CONTROLLER || role === Role.PRINCIPAL || role === Role.INSTITUTION_SUPER_ADMIN) {
      return <CoePublishPanel onToast={toast} canPublish={role === Role.EXAM_CONTROLLER || role === Role.PRINCIPAL} />;
    }
    return <MarksView role={role} onToast={toast} />;
  }
  if (sec === 'finance') {
    return <ServicesView section="fees" role={role} onToast={toast} />;
  }
  if (sec === 'grievances') {
    return <ServicesView section="complaints" role={role} onToast={toast} />;
  }
  if (sec === 'mess') {
    return <ServicesView section="mess" role={role} onToast={toast} />;
  }
  if (sec === 'library') {
    return <OpsWorkspacePanel roleSlug="librarian" onToast={toast} />;
  }
  if (sec === 'hostel') {
    return <OpsWorkspacePanel roleSlug="hostel-warden" onToast={toast} />;
  }
  if (sec === 'transport') {
    return <OpsWorkspacePanel roleSlug="transport-manager" onToast={toast} />;
  }
  if (sec === 'placement') {
    return <OpsWorkspacePanel roleSlug="placement-officer" onToast={toast} />;
  }
  if (sec === 'documents') {
    return (
      <DocumentVaultPanel
        entityType="INSTITUTION"
        entityId={institutionCode || user?.institutionCode || 'DEFAULT'}
        onToast={toast}
      />
    );
  }
  if (sec === 'reports') {
    return <ReportsWorkspace />;
  }
  if (sec === 'settings') {
    return <InstitutionBrandingPanel onToast={toast} />;
  }

  return <RoleDashboardHome role={role} fullName={user?.fullName} />;
}
