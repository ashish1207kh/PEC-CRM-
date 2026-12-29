'use client';

import React, { useContext, useState } from 'react';
import Link from 'next/link';
import { Building2, ClipboardCheck, FileText, Lock, Shield, ShieldCheck, SlidersHorizontal, Users } from 'lucide-react';
import { APP_VERSION, Role } from '@campusone/shared-types';
import { Tabs } from '../DesignSystemComponents';
import { RoleDirectoryPanel } from './RoleDirectoryPanel';
import { FoundationView } from '../modules/FoundationView';
import { ServicesView } from '../modules/ServicesView';
import { PortalContext } from './PortalShell';
import { AdminAcademicSetupPanel } from './AdminAcademicSetupPanel';
import { ChangeRequestsPanel } from './ChangeRequestsPanel';
import { DynamicAccessManager } from './DynamicAccessManager';
import { GrcWorkspacePanel } from './GrcWorkspacePanel';
import { InstitutionBrandingPanel } from './InstitutionBrandingPanel';
import {
  AuditExplorerPanel,
  CommunicationsAdminPanel,
  InvitationsAdminPanel,
  MediaStorageGovernancePanel,
  SuperAdminSettingsCentre,
} from './EnterpriseAdminPanels';
import { ApprovalWorkflowsPanel, PolicyCompliancePanel, RbacMatrixPanel } from './EnterpriseModules';
import { ROLE_HOME_ROUTES } from '../../registry/screens';

const ALLOWED_ADMIN_ROLES: Role[] = [
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PLATFORM_OWNER,
  Role.PRINCIPAL,
  Role.VICE_PRINCIPAL,
  Role.DEAN,
  Role.REGISTRAR,
  Role.IT_ADMINISTRATOR,
  Role.INTERNAL_AUDITOR,
];

const ADMIN_TABS = [
  { key: 'dashboard', label: 'Overview' },
  { key: 'settings', label: 'Settings Centre' },
  { key: 'users', label: 'Users' },
  { key: 'invitations', label: 'Invitations' },
  { key: 'roles', label: 'Roles' },
  { key: 'permissions', label: 'Permissions & Scopes' },
  { key: 'departments', label: 'Departments' },
  { key: 'programmes', label: 'Programmes' },
  { key: 'academic-years', label: 'Academic Years' },
  { key: 'semesters', label: 'Semesters' },
  { key: 'sections', label: 'Sections' },
  { key: 'policies', label: 'Policies' },
  { key: 'workflows', label: 'Workflows' },
  { key: 'approvals', label: 'Approvals' },
  { key: 'communications', label: 'Communications & Cost' },
  { key: 'storage', label: 'Media & Cloudinary' },
  { key: 'grc', label: 'GRC & Risk' },
  { key: 'integrations', label: 'Integrations' },
  { key: 'audit-logs', label: 'Audit Explorer' },
  { key: 'security', label: 'Security' },
  { key: 'system-settings', label: 'System Settings' },
];

export function AdminGovernanceRouter({ section = 'dashboard' }: { section?: string }) {
  const { user, toast } = useContext(PortalContext);
  const [rolesTab, setRolesTab] = useState<'dynamic' | 'directory' | 'matrix'>('dynamic');

  if (!user || !ALLOWED_ADMIN_ROLES.includes(user.role)) {
    return (
      <div className="mx-auto max-w-lg rounded-xl border border-border bg-surface p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-danger/10 text-danger">
          <Lock className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-text">403 — Administration Portal Restricted</h2>
        <p className="mt-2 text-xs text-muted">
          Only authorized institutional governance roles can open Administration (`/admin/*`).
        </p>
        <Link href={user ? ROLE_HOME_ROUTES[user.role] : '/login'} className="mt-5 inline-block rounded-lg bg-primary px-4 py-2 text-xs font-semibold text-white">
          Return to My Portal
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sub-navigation across all /admin/* modules */}
      <nav aria-label="Administration modules" className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-border bg-surface p-3">
        <div className="flex flex-wrap gap-1.5">
        {ADMIN_TABS.map((t) => {
          const active = section === t.key;
          return (
            <Link
              key={t.key}
              href={`/admin/${t.key}`}
              className={`rounded-[10px] px-3 py-1.5 text-xs font-semibold transition ${
                active ? 'bg-primary text-white' : 'bg-bg text-text hover:bg-hover'
              }`}
            >
              {t.label}
            </Link>
          );
        })}
        </div>
        <span className="rounded-[10px] border border-border bg-bg px-2.5 py-1 text-[11px] font-medium text-muted">
          v{APP_VERSION}
        </span>
      </nav>

      {section === 'dashboard' && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/admin/users" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <Users className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Users &amp; Activation</div>
            <p className="mt-1 text-xs text-muted">Create accounts, reset passwords &amp; toggle active state.</p>
          </Link>
          <Link href="/admin/permissions" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <Lock className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Roles, Permissions &amp; Scopes</div>
            <p className="mt-1 text-xs text-muted">Grant permissions, set data scopes &amp; temporary delegations.</p>
          </Link>
          <Link href="/admin/departments" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <Building2 className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Academic Structures</div>
            <p className="mt-1 text-xs text-muted">Departments, programmes, years, semesters, sections &amp; promotion.</p>
          </Link>
          <Link href="/admin/policies" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Policy &amp; Compliance Engine</div>
            <p className="mt-1 text-xs text-muted">Versioned regulations, approval authority &amp; compliance status.</p>
          </Link>
          <Link href="/admin/workflows" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Workflows &amp; Approvals</div>
            <p className="mt-1 text-xs text-muted">Set reply times and review requests.</p>
          </Link>
          <Link href="/admin/audit-logs" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <FileText className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Immutable Audit Logs</div>
            <p className="mt-1 text-xs text-muted">Track every marks, attendance, fee &amp; RBAC event.</p>
          </Link>
          <Link href="/reports" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <ClipboardCheck className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Institutional Reports (Export)</div>
            <p className="mt-1 text-xs text-muted">Role-scoped academic, finance &amp; shortage CSV exports.</p>
          </Link>
          <Link href="/admin/security" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <Shield className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Security &amp; MFA Sessions</div>
            <p className="mt-1 text-xs text-muted">TOTP MFA, active sessions &amp; password security.</p>
          </Link>
          <Link href="/admin/system-settings" className="rounded-xl border border-border bg-surface p-5 hover:border-primary">
            <SlidersHorizontal className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="mt-3 text-sm font-bold text-text">Institution &amp; Modules</div>
            <p className="mt-1 text-xs text-muted">College branding profile, TNEA details &amp; module flags.</p>
          </Link>
        </div>
      )}

      {section === 'users' && <FoundationView mode="accounts" onToast={toast} />}
      {section === 'roles' && (
        <div className="space-y-4">
          <Tabs
            tabs={[
              { id: 'dynamic', label: 'Manage roles' },
              { id: 'directory', label: 'All roles' },
              { id: 'matrix', label: 'Compare permissions' },
            ]}
            active={rolesTab}
            onChange={(id) => setRolesTab(id as 'dynamic' | 'directory' | 'matrix')}
          />
          {rolesTab === 'dynamic' ? (
            <DynamicAccessManager onToast={toast} />
          ) : rolesTab === 'directory' ? (
            <RoleDirectoryPanel />
          ) : (
            <RbacMatrixPanel onToast={toast} />
          )}
        </div>
      )}
      {section === 'grc' && (
        <GrcWorkspacePanel readOnly={user.role === Role.INTERNAL_AUDITOR} onToast={toast} />
      )}
      {section === 'permissions' && <RbacMatrixPanel onToast={toast} />}
      {(section === 'departments' || section === 'programmes' || section === 'academic-years' || section === 'semesters' || section === 'sections') && (
        <AdminAcademicSetupPanel focusTab={section} onToast={toast} />
      )}
      {section === 'policies' && <PolicyCompliancePanel onToast={toast} canApprove={[Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.DEAN].includes(user.role)} />}
      {(section === 'workflows' || section === 'approvals') && (
        <div className="space-y-6">
          <ApprovalWorkflowsPanel onToast={toast} />
          <ChangeRequestsPanel activeRole={user.role} onToast={toast} />
        </div>
      )}
      {section === 'settings' && <SuperAdminSettingsCentre institutionId={user.institutionId} onToast={toast} />}
      {section === 'invitations' && <InvitationsAdminPanel onToast={toast} />}
      {section === 'communications' && <CommunicationsAdminPanel onToast={toast} />}
      {section === 'storage' && <MediaStorageGovernancePanel institutionId={user.institutionId} />}
      {section === 'audit-logs' && (
        <div className="space-y-6">
          <AuditExplorerPanel />
          <ServicesView section="audit" role={user.role} onToast={toast} />
        </div>
      )}
      {section === 'security' && <FoundationView mode="profile" onToast={toast} />}
      {section === 'integrations' && <FoundationView mode="super-admin" onToast={toast} />}
      {section === 'system-settings' && (
        <div className="space-y-6">
          <InstitutionBrandingPanel onToast={toast} />
          {user.role === Role.INSTITUTION_SUPER_ADMIN || user.role === Role.PLATFORM_OWNER ? <FoundationView mode="super-admin" onToast={toast} /> : null}
        </div>
      )}
    </div>
  );
}
