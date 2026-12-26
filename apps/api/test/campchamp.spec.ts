import { describe, it, expect, vi } from 'vitest';
import { Role } from '@campusone/shared-types';
import { balance, CampChampController } from '../src/services/campchamp.controller';

function setup(role: Role, scope = 'INDIVIDUAL', allowed = true) {
  const user = {
    role,
    sub: 'demo',
    sessionId: 'session',
    institutionId: 'college',
    fullName: 'Test',
    email: 'test@example.invalid',
  };
  const one = { id: 's1', fullName: 'Sample A', registerNumber: '1' };
  const tx = {
    moduleFlag:{findFirst:async()=>null},
    customRoleBinding:{findMany:async()=>[]},
    user: { findFirst: async () => ({ role, secondaryRoles: [] }) },
    session: { findFirst: async () => ({ id: 'session' }) },
    student: { findMany: async () => [one] },
    studentParent: {
      findMany: vi.fn(async () => [
        { student: one },
        { student: { ...one, id: 's2', fullName: 'Sample B' } },
      ]),
    },
    notification: { count: vi.fn(async () => 3) },
    changeRequest: { count: vi.fn(async () => 2) },
    markEntry: {
      findMany: vi.fn(async () => [{ assessment: { name: 'Quiz', maxMarks: 25 }, score: 20 }]),
    },
    feeInvoice: {
      findMany: vi.fn(async () => [{ amountPaise: 10000, paidPaise: 2500, status: 'PARTIAL' }]),
    },
    userScopeAssignment: { findMany: async () => [] },
    facultyAllocation: { findMany: async () => [{ sectionId: 'sec', subjectId: 'subject' }] },
    attendanceSession: { count: vi.fn(async () => 7) },
  };
  const audit = vi.fn();
  const args = [
    { withTenant: (_id: string, fn: (t: typeof tx) => unknown) => fn(tx) },
    { evaluatePermission: async () => ({ allowed, scopes: [scope] }) },
    { studentSummary: async () => ({ percentage: 87, total: 30 }) },
    { recordStandalone: audit },
  ] as unknown as ConstructorParameters<typeof CampChampController>;
  const controller = new CampChampController(...args);
  return {
    tx,
    audit,
    ask: (topic: string, child?: string) => controller.answer({ user }, topic, child),
  };
}
describe('CampChamp read-only summaries', () => {
  it.each(Object.values(Role))('scopes %s inbox and requests', async (role) => {
    const { ask, tx } = setup(role);
    expect(await ask('alerts')).toMatchObject({ role, text: 'Unread notifications: 3' });
    expect(tx.notification.count).toHaveBeenCalledWith({
      where: { institutionId: 'college', userId: 'demo', read: false },
    });
    await ask('requests');
    expect(tx.changeRequest.count).toHaveBeenCalledWith({
      where: { institutionId: 'college', requesterId: 'demo', requesterRole: role, status: 'PENDING' },
    });
  });
  it('returns personal summaries', async () => {
    const { ask, tx, audit } = setup(Role.STUDENT);
    expect(await ask('attendance')).toMatchObject({ text: expect.stringContaining('87%') });
    expect(await ask('marks')).toMatchObject({ text: expect.stringContaining('20 / 25') });
    expect(tx.markEntry.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          institutionId: 'college',
          studentId: 's1',
          state: 'PUBLISHED',
        }),
      }),
    );
    expect(await ask('fees')).toMatchObject({ text: expect.stringContaining('75.00') });
    expect(audit).toHaveBeenCalledTimes(3);
  });
  it('checks verified links and separates siblings', async () => {
    const { ask, tx } = setup(Role.PARENT, 'LINKED_INDIVIDUAL');
    expect(await ask('fees')).toMatchObject({ choices: expect.any(Array) });
    expect(tx.feeInvoice.findMany).not.toHaveBeenCalled();
    await expect(ask('fees', 'unlinked')).rejects.toThrow();
    expect(await ask('fees', 's2')).toMatchObject({ text: expect.stringContaining('Sample B') });
    expect(tx.studentParent.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          verified: true,
          parent: { institutionId: 'college', userId: 'demo' },
        }),
      }),
    );
    expect(tx.feeInvoice.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { institutionId: 'college', studentId: 's2' } }),
    );
  });
  it('respects denied grants, wrong scope and non-academic roles', async () => {
    await expect(setup(Role.STUDENT, 'INDIVIDUAL', false).ask('marks')).rejects.toThrow();
    await expect(setup(Role.PARENT, 'INDIVIDUAL').ask('fees')).rejects.toThrow();
    await expect(setup(Role.DIGITAL_MARKETING, 'INSTITUTION').ask('marks')).rejects.toThrow();
    await expect(setup(Role.FACULTY, 'SUBJECT').ask('fees')).rejects.toThrow();
  });
  it('filters faculty by allocation pair', async () => {
    const { ask, tx } = setup(Role.FACULTY, 'SUBJECT');
    await ask('attendance');
    expect(tx.attendanceSession.count).toHaveBeenCalledWith({
      where: { institutionId: 'college', OR: [{ sectionId: 'sec', subjectId: 'subject' }] },
    });
  });
  it('distinguishes no records and cancelled or paid invoices', () => {
    expect(balance([])).toContain('No fee invoices');
    expect(
      balance([
        { amountPaise: 3400, paidPaise: 0, status: 'CANCELLED' },
        { amountPaise: 500, paidPaise: 500, status: 'PAID' },
      ]),
    ).toContain('0.00');
  });
});
