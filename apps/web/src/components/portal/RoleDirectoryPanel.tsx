'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Shield } from 'lucide-react';
import { Role, ROLE_DISPLAY_NAMES, ROLE_PROFILES } from '@campusone/shared-types';
import { apiFetch } from '../../lib/api';
import { SCREEN_REGISTRY } from '../../registry/screens';
import { Drawer, StatusBadge } from '../DesignSystemComponents';

interface RoleCategorySpec {
  id: string;
  label: string;
  roles: Role[];
}

const DIRECTORY_CATEGORIES: RoleCategorySpec[] = [
  {
    id: 'management',
    label: 'Institutional Management',
    roles: [
      Role.PLATFORM_OWNER,
      Role.INSTITUTION_SUPER_ADMIN,
      Role.MANAGEMENT_ADMIN,
      Role.PRINCIPAL,
      Role.VICE_PRINCIPAL,
      Role.DEAN,
      Role.REGISTRAR,
      Role.ADMIN_OFFICER,
    ],
  },
  {
    id: 'academic',
    label: 'Academic Department',
    roles: [Role.HOD, Role.PROGRAMME_COORDINATOR, Role.FACULTY, Role.CLASS_ADVISOR],
  },
  {
    id: 'examination',
    label: 'Examination',
    roles: [Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF],
  },
  {
    id: 'admissions_finance',
    label: 'Admissions, Marketing and Finance',
    roles: [
      Role.ADMISSION_OFFICER,
      Role.DIGITAL_MARKETING,
      Role.ADMISSION_COUNSELLOR,
      Role.ACCOUNTS_MANAGER,
      Role.ACCOUNTS_STAFF,
    ],
  },
  {
    id: 'services',
    label: 'Campus Services',
    roles: [
      Role.LIBRARIAN,
      Role.HOSTEL_WARDEN,
      Role.TRANSPORT_MANAGER,
      Role.MESS_MANAGER,
      Role.PLACEMENT_OFFICER,
      Role.GRIEVANCE_OFFICER,
    ],
  },
  {
    id: 'tech_compliance',
    label: 'Technology and Compliance',
    roles: [Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR, Role.ATTENDANCE_OPERATOR],
  },
  {
    id: 'student_parent',
    label: 'Student and Parent',
    roles: [Role.STUDENT, Role.PARENT],
  },
];

interface RbacMatrixData {
  rolePermissions: Array<{
    role: { code: string };
    permission: { moduleKey: string; action: string };
    scope: string;
  }>;
}

export function RoleDirectoryPanel() {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [selectedRole, setSelectedRole] = useState<Role | null>(null);
  const [matrix, setMatrix] = useState<RbacMatrixData | null>(null);

  useEffect(() => {
    apiFetch<RbacMatrixData>('/rbac/matrix').then(setMatrix).catch(() => {});
  }, []);

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: Array<{ role: Role; categoryLabel: string; categoryId: string }> = [];
    for (const cat of DIRECTORY_CATEGORIES) {
      if (category !== 'all' && cat.id !== category) continue;
      for (const r of cat.roles) {
        const prof = ROLE_PROFILES[r];
        const title = ROLE_DISPLAY_NAMES[r];
        if (
          !q ||
          title.toLowerCase().includes(q) ||
          r.toLowerCase().includes(q) ||
          prof.headline.toLowerCase().includes(q) ||
          prof.scopeLabel.toLowerCase().includes(q)
        ) {
          list.push({ role: r, categoryLabel: cat.label, categoryId: cat.id });
        }
      }
    }
    return list;
  }, [search, category]);

  const selectedProfile = selectedRole ? ROLE_PROFILES[selectedRole] : null;
  const selectedScreens = selectedRole ? SCREEN_REGISTRY.filter((s) => s.role === selectedRole) : [];
  const selectedPerms = useMemo(() => {
    if (!selectedRole || !matrix) return [];
    return matrix.rolePermissions.filter((rp) => rp.role.code === selectedRole);
  }, [selectedRole, matrix]);

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-border bg-surface p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-text">30-Role Institutional Directory</h2>
            <p className="text-xs text-muted">
              Reference directory of roles, responsibilities, live database permissions, data scopes, and restrictions.
            </p>
          </div>
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted" aria-hidden="true" />
            <input
              type="search"
              placeholder="Search role or responsibility..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-bg py-1.5 pl-9 pr-3 text-xs text-text"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              category === 'all' ? 'bg-primary text-white' : 'bg-bg text-muted hover:text-text'
            }`}
          >
            All (30)
          </button>
          {DIRECTORY_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                category === c.id ? 'bg-primary text-white' : 'bg-bg text-muted hover:text-text'
              }`}
            >
              {c.label} ({c.roles.length})
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {items.map(({ role, categoryLabel }) => {
          const prof = ROLE_PROFILES[role];
          const permCount = matrix?.rolePermissions.filter((rp) => rp.role.code === role).length ?? 0;
          return (
            <button
              key={role}
              type="button"
              onClick={() => setSelectedRole(role)}
              className="flex flex-col justify-between rounded-xl border border-border bg-surface p-4 text-left transition hover:border-primary hover:shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[11px] font-medium text-muted">{categoryLabel}</div>
                  <StatusBadge label={role} tone="neutral" />
                </div>
                <div className="mt-1.5 text-sm font-semibold text-text">{ROLE_DISPLAY_NAMES[role]}</div>
                <p className="mt-1.5 line-clamp-2 text-xs text-muted">{prof.headline}</p>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-border pt-2.5 text-[11px]">
                <span className="truncate font-medium text-primary">{prof.scopeLabel.split('(')[0].trim()}</span>
                <span className="text-muted">{permCount} DB rules</span>
              </div>
            </button>
          );
        })}
      </div>

      <Drawer
        open={Boolean(selectedRole && selectedProfile)}
        title={selectedRole ? `${ROLE_DISPLAY_NAMES[selectedRole]} (${selectedRole})` : 'Role Details'}
        onClose={() => setSelectedRole(null)}
      >
        {selectedRole && selectedProfile && (
          <div className="space-y-4 text-xs">
            <div className="rounded-lg border border-border bg-bg p-3">
              <div className="font-semibold text-text">Description &amp; Data Scope</div>
              <p className="mt-1 text-muted">{selectedProfile.headline}</p>
              <div className="mt-2 font-medium text-primary">Scope: {selectedProfile.scopeLabel}</div>
            </div>

            <div>
              <div className="font-semibold text-text">Responsibilities &amp; Accessible Modules ({selectedScreens.length})</div>
              <ul className="mt-1.5 space-y-1 text-muted">
                {selectedScreens.map((s) => (
                  <li key={s.id}>• <strong>{s.title}</strong> ({s.route}) — {s.purpose}</li>
                ))}
              </ul>
            </div>

            <div>
              <div className="font-semibold text-text">Capabilities Summary</div>
              <div className="mt-1 space-y-1 text-muted">
                <div><strong>View:</strong> {selectedProfile.canView.join('; ')}</div>
                <div><strong>Create / Edit:</strong> {selectedProfile.canEdit.join('; ')}</div>
                <div><strong>Approval Authority:</strong> {selectedProfile.canApprovePublish.join('; ')}</div>
                <div className="text-danger"><strong>Restrictions:</strong> {selectedProfile.cannotAccess.join('; ')}</div>
              </div>
            </div>

            <div>
              <div className="flex items-center gap-1.5 font-semibold text-text">
                <Shield className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                Live Assigned Database Permissions ({selectedPerms.length})
              </div>
              {selectedPerms.length === 0 ? (
                <p className="mt-1 text-muted">Uses default controller @Roles baseline until explicit matrix overrides are configured.</p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {selectedPerms.map((p, idx) => (
                    <span key={idx} className="rounded border border-border bg-bg px-2 py-1 font-medium text-text">
                      {p.permission.moduleKey}:{p.permission.action} ({p.scope})
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
