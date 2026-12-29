import { Role } from '@campusone/shared-types';

export type ApplicationId = 'ERP' | 'CRM' | 'ANALYTICS' | 'SUPPORT' | 'PLATFORM';

export interface AuthorizedApp {
  id: ApplicationId;
  name: string;
  shortLabel: string;
  description: string;
  defaultPath: string;
}

const CRM_ROLES = new Set<Role>([
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PRINCIPAL,
  Role.VICE_PRINCIPAL,
  Role.MANAGEMENT_ADMIN,
  Role.ADMISSION_OFFICER,
  Role.ADMISSION_COUNSELLOR,
  Role.DIGITAL_MARKETING,
  Role.INTERNAL_AUDITOR,
]);

const ANALYTICS_ROLES = new Set<Role>([
  Role.INSTITUTION_SUPER_ADMIN,
  Role.MANAGEMENT_ADMIN,
  Role.PRINCIPAL,
  Role.VICE_PRINCIPAL,
  Role.DEAN,
  Role.HOD,
  Role.EXAM_CONTROLLER,
  Role.ACCOUNTS_MANAGER,
  Role.INTERNAL_AUDITOR,
]);

const SUPPORT_ROLES = new Set<Role>([
  Role.INSTITUTION_SUPER_ADMIN,
  Role.IT_ADMINISTRATOR,
  Role.GRIEVANCE_OFFICER,
]);

const PURE_CRM_ONLY_ROLES = new Set<Role>([
  Role.ADMISSION_OFFICER,
  Role.ADMISSION_COUNSELLOR,
  Role.DIGITAL_MARKETING,
]);

export function getAuthorizedApplications(
  role: Role,
  availableRoles: Role[] = [],
  enabledModules?: string[],
): AuthorizedApp[] {
  const effectiveRoles = new Set<Role>([role, ...availableRoles]);
  const hasModule = (key: string) => !enabledModules || enabledModules.length === 0 || enabledModules.includes(key);
  const apps: AuthorizedApp[] = [];

  if (effectiveRoles.has(Role.PLATFORM_OWNER)) {
    apps.push({
      id: 'PLATFORM',
      name: 'Campusone Platform',
      shortLabel: 'Platform Admin',
      description: 'Multi-college SaaS control plane, plans, billing & profitability',
      defaultPath: '/platform/dashboard',
    });
  }

  const onlyCrmRole = Array.from(effectiveRoles).every((r) => PURE_CRM_ONLY_ROLES.has(r));
  if (!onlyCrmRole && !effectiveRoles.has(Role.PLATFORM_OWNER)) {
    apps.push({
      id: 'ERP',
      name: 'Campusone ERP',
      shortLabel: 'College ERP',
      description: 'Academics, attendance, exams, fees & campus operations',
      defaultPath: '/erp',
    });
  }

  if (Array.from(effectiveRoles).some((r) => CRM_ROLES.has(r)) && hasModule('crm')) {
    apps.push({
      id: 'CRM',
      name: 'Campusone CRM',
      shortLabel: 'Admissions CRM',
      description: 'Leads, counsellors, campus visits, campaigns & admission conversion',
      defaultPath: '/crm',
    });
  }

  if (Array.from(effectiveRoles).some((r) => ANALYTICS_ROLES.has(r)) && hasModule('reports')) {
    apps.push({
      id: 'ANALYTICS',
      name: 'Campusone Analytics',
      shortLabel: 'Analytics',
      description: 'Executive institutional metrics, compliance & GRC reports',
      defaultPath: '/reports',
    });
  }

  if (Array.from(effectiveRoles).some((r) => SUPPORT_ROLES.has(r))) {
    apps.push({
      id: 'SUPPORT',
      name: 'Campusone Support',
      shortLabel: 'Helpdesk',
      description: 'Institutional tickets, IT health & change requests',
      defaultPath: '/tickets',
    });
  }

  return apps;
}

export function canRoleOpenApplication(role: Role, appId: ApplicationId, availableRoles: Role[] = []): boolean {
  return getAuthorizedApplications(role, availableRoles).some((app) => app.id === appId);
}
