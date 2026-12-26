import {
  CATALOG_ACTIONS,
  CATALOG_MODULES,
  evaluateBaselineCatalogDecision,
  JwtPayload,
} from '@campusone/shared-types';
import { Prisma, Role } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';

// These are domain-level grant hints, never an authorization decision.
export const domains: Record<string, string[]> = {
  W: 'dashboard profile platform setup people rbac rbac setup people website announcements rbac'.split(
    ' ',
  ),
  A: 'students people certificates setup setup timetable learning submissions advising attendance attendance attendance marks marks marks marks marks results results reports'.split(
    ' ',
  ),
  C: 'marketing marketing marketing marketing crm crm crm crm crm crm crm crm crm crm'.split(' '),
  F: 'fees fees fees fees fees reports'.split(' '),
  S: 'students library library hostel transport mess requests placement placement complaints complaints storage requests devices reports'.split(
    ' ',
  ),
  G: 'grc grc grc rbac grc grc audit grc grc grc privacy devices grc'.split(' '),
};
export async function explainAccess(tx: Prisma.TransactionClient, user: JwtPayload, code: string) {
  const entry = CATALOG_MODULES.find((m) => m.code === code);
  const key = domains[code[0]]?.[Number(code.slice(1)) - 1];
  if (!entry || !key) throw new ForbiddenException();
  const grants = await tx.rolePermission.findMany({
    where: {
      institutionId: user.institutionId,
      role: { institutionId: user.institutionId, code: user.role as unknown as Role },
      permission: { moduleKey: key },
    },
    select: { permission: { select: { action: true } }, scope: true },
  });
  const baseline = CATALOG_ACTIONS.filter(
    (a) => evaluateBaselineCatalogDecision(user.role, code, a).allowed,
  );
  const current = grants.map(
    (g) =>
      g.permission.action.toLowerCase().replaceAll('_', ' ') +
      ' (' +
      g.scope.toLowerCase().replaceAll('_', ' ') +
      ')',
  );
  return [
    entry.name,
    'Built-in role guide: ' + (baseline.join(', ') || 'no default actions'),
    current.length
      ? 'Current ' + key + ' grants: ' + current.join(', ')
      : 'No separate ' + key + ' grants listed.',
    'The page checks your actual access for each record.',
  ].join('\n');
}
