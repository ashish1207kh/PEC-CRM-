import { describe, it, expect, vi, afterEach } from 'vitest';
import { Role, JwtPayload } from '@campusone/shared-types';
import { Prisma } from '@prisma/client';
import { moduleAnswer, extraTopics } from '../src/services/campchamp-modules';
import { planTopics } from '../src/services/campchamp-planner';
import { RbacService } from '../src/rbac/rbac.service';
const actor = (role: Role) => ({ institutionId: 'college', sub: 'member', role }) as JwtPayload;
const counts = vi.fn(async () => 4);
const tx = {
  admissionEnquiry: { count: counts },
  student: { count: counts },
  complaint: { count: counts },
  userScopeAssignment: { findMany: async () => [] },
  libraryBook: { aggregate: async () => ({ _sum: { totalCopies: 5, availCopies: 2 } }) },
} as unknown as Prisma.TransactionClient;
const grant = (scope: string, allowed = true) =>
  ({
    evaluatePermission: async () => ({ allowed, explicitRuleExists: true, scopes: [scope] }),
  }) as unknown as RbacService;
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
describe('Scoped tools', () => {
  it.each(extraTopics.filter((k) => !['sessions', 'reports', 'permissions'].includes(k)))(
    'respects explicit refusal for %s',
    async (topic) => {
      await expect(
        moduleAnswer(tx, actor(Role.DIGITAL_MARKETING), topic, grant('INSTITUTION', false)),
      ).rejects.toThrow('Unavailable');
    },
  );
  it('filters assigned leads', async () => {
    await moduleAnswer(tx, actor(Role.ADMISSION_COUNSELLOR), 'leads', grant('ASSIGNED_LEAD'));
    expect(counts).toHaveBeenCalledWith({
      where: {
        institutionId: 'college',
        counsellorId: 'member',
        assignments: {
          some: {
            institutionId: 'college',
            active: true,
            unassignedAt: null,
            counsellorUserId: 'member',
          },
        },
      },
    });
  });
  it('filters assigned cases', async () => {
    await moduleAnswer(tx, actor(Role.GRIEVANCE_OFFICER), 'complaints', grant('ASSIGNED_CASES'));
    expect(counts).toHaveBeenCalledWith({
      where: { institutionId: 'college', assignedToId: 'member', status: { not: 'RESOLVED' } },
    });
  });
  it('does not promote a department grant to a college grant', async () => {
    await expect(moduleAnswer(tx, actor(Role.HOD), 'students', grant('DEPARTMENT'))).rejects.toThrow(
      'Unavailable',
    );
    expect(counts).not.toHaveBeenCalled();
  });
  it('answers catalogue availability', async () => {
    expect(await moduleAnswer(tx, actor(Role.LIBRARIAN), 'library', grant('INSTITUTION'))).toContain(
      '2 of 5',
    );
  });
  it('keeps only recognized model selections', async () => {
    vi.stubEnv('CAMPCHAMP_LOCAL_MODEL', 'local');
    vi.stubGlobal('fetch', async () => ({
      ok: true,
      json: async () => ({ message: { content: '{"topics":["unknown","fees","fees"]}' } }),
    }));
    expect(await planTopics('How much is left to pay?')).toEqual(['fees']);
  });
  it('works without model access', async () => {
    vi.stubEnv('CAMPCHAMP_LOCAL_MODEL', '');
    expect(await planTopics('Hello')).toEqual([]);
  });
});

import { explainAccess } from '../src/services/campchamp-catalog';
import { CATALOG_MODULES } from '@campusone/shared-types';
it.each(Object.values(Role))('maps every module to the current actor for %s', async (role) => {
  const grants = vi.fn(async () => []);
  const tenant = { rolePermission: { findMany: grants } } as unknown as Prisma.TransactionClient;
  expect(CATALOG_MODULES).toHaveLength(80);
  for (const item of CATALOG_MODULES) {
    expect(await explainAccess(tenant, actor(role), item.code)).toContain(item.name);
    expect(grants).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          institutionId: 'college',
          role: { institutionId: 'college', code: role },
        }),
      }),
    );
  }
});
