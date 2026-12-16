import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AccessScope, PermissionAction, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class RbacService {
  constructor(private prisma: PrismaService) {}

  async listMatrix(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const [roles, permissions, rolePermissions, userRoles, scopeAssignments, history] = await Promise.all([
        tx.roleDefinition.findMany({ where: { institutionId }, orderBy: { code: 'asc' } }),
        tx.permission.findMany({ where: { institutionId }, orderBy: [{ moduleKey: 'asc' }, { action: 'asc' }] }),
        tx.rolePermission.findMany({ where: { institutionId }, include: { role: true, permission: true } }),
        tx.userRoleAssignment.findMany({
          where: { institutionId },
          include: { user: { select: { id: true, fullName: true, email: true } }, role: true },
          orderBy: { createdAt: 'desc' },
        }),
        tx.userScopeAssignment.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' } }),
        tx.roleAssignmentHistory.findMany({ where: { institutionId }, orderBy: { createdAt: 'desc' }, take: 50 }),
      ]);
      return { roles, permissions, rolePermissions, userRoles, scopeAssignments, history };
    });
  }

  async assignRolePermission(
    institutionId: string,
    actorId: string,
    roleId: string,
    permissionId: string,
    scope: AccessScope,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const role = await tx.roleDefinition.findUnique({ where: { id: roleId } });
      const perm = await tx.permission.findUnique({ where: { id: permissionId } });
      if (!role || !perm) throw new NotFoundException('Role or Permission not found');

      // Non-negotiable separation of duties guards
      const auditorAllowed: PermissionAction[] = [PermissionAction.VIEW, PermissionAction.AUDIT, PermissionAction.EXPORT];
      if (role.code === Role.INTERNAL_AUDITOR && !auditorAllowed.includes(perm.action)) {
        throw new ForbiddenException('Internal Auditor is strictly read-only (VIEW, AUDIT, EXPORT only)');
      }
      if (role.code === Role.PLATFORM_OWNER && ['marks', 'fees', 'students', 'parents'].includes(perm.moduleKey)) {
        throw new ForbiddenException('Platform Owner cannot access private institutional academic or financial records');
      }

      const rp = await tx.rolePermission.upsert({
        where: { institutionId_roleId_permissionId: { institutionId, roleId, permissionId } },
        update: { scope },
        create: { institutionId, roleId, permissionId, scope },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'RBAC_PERMISSION_ASSIGNED',
          entity: 'RolePermission',
          entityId: rp.id,
          metadata: { roleCode: role.code, moduleKey: perm.moduleKey, permAction: perm.action, scope },
        },
      });
      return rp;
    });
  }

  async revokeRolePermission(institutionId: string, actorId: string, rolePermissionId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const rp = await tx.rolePermission.findUnique({ where: { id: rolePermissionId }, include: { role: true, permission: true } });
      if (!rp) throw new NotFoundException('Permission mapping not found');
      await tx.rolePermission.delete({ where: { id: rolePermissionId } });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'RBAC_PERMISSION_REMOVED',
          entity: 'RolePermission',
          entityId: rolePermissionId,
          metadata: { roleCode: rp.role.code, moduleKey: rp.permission.moduleKey, permAction: rp.permission.action },
        },
      });
      return { removed: true };
    });
  }

  async delegateRole(
    institutionId: string,
    actorId: string,
    userId: string,
    roleCode: Role,
    expiresAt: string,
    reason: string,
  ) {
    const expDate = new Date(expiresAt);
    if (Number.isNaN(expDate.getTime()) || expDate <= new Date()) {
      throw new BadRequestException('Delegation expiry must be a valid future timestamp');
    }

    return this.prisma.withTenant(institutionId, async (tx) => {
      const roleDef = await tx.roleDefinition.findUnique({
        where: { institutionId_code: { institutionId, code: roleCode } },
      });
      if (!roleDef) throw new NotFoundException(`Role ${roleCode} not found`);

      const assignment = await tx.userRoleAssignment.create({
        data: {
          institutionId,
          userId,
          roleId: roleDef.id,
          isPrimary: false,
          isDelegated: true,
          delegatedBy: actorId,
          reason,
          expiresAt: expDate,
        },
      });

      await tx.roleAssignmentHistory.create({
        data: { institutionId, userId, roleCode, event: 'DELEGATED', actorId, reason, expiresAt: expDate },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'ROLE_DELEGATED',
          entity: 'UserRoleAssignment',
          entityId: assignment.id,
          metadata: { userId, roleCode, expiresAt: expDate.toISOString(), reason },
        },
      });
      return assignment;
    });
  }

  async revokeUserRole(institutionId: string, actorId: string, assignmentId: string, reason: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const assignment = await tx.userRoleAssignment.findUnique({
        where: { id: assignmentId },
        include: { role: true },
      });
      if (!assignment) throw new NotFoundException('Assignment not found');

      const updated = await tx.userRoleAssignment.update({
        where: { id: assignmentId },
        data: { revokedAt: new Date() },
      });

      await tx.roleAssignmentHistory.create({
        data: { institutionId, userId: assignment.userId, roleCode: assignment.role.code, event: 'REVOKED', actorId, reason },
      });

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'ROLE_REVOKED',
          entity: 'UserRoleAssignment',
          entityId: assignmentId,
          metadata: { roleCode: assignment.role.code, userId: assignment.userId, reason },
        },
      });
      return updated;
    });
  }

  async assignScope(
    institutionId: string,
    actorId: string,
    userId: string,
    roleCode: Role,
    scope: AccessScope,
    targetId: string,
    label?: string,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const rec = await tx.userScopeAssignment.upsert({
        where: { institutionId_userId_roleCode_scope_targetId: { institutionId, userId, roleCode, scope, targetId } },
        update: { label },
        create: { institutionId, userId, roleCode, scope, targetId, label },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'USER_SCOPE_ASSIGNED', entity: 'UserScopeAssignment', entityId: rec.id, metadata: { userId, roleCode, scope, targetId } },
      });
      return rec;
    });
  }

  async revokeScope(institutionId: string, actorId: string, scopeAssignmentId: string) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const existing = await tx.userScopeAssignment.findFirst({ where: { id: scopeAssignmentId, institutionId } });
      if (!existing) throw new NotFoundException('Scope assignment not found');
      await tx.userScopeAssignment.delete({ where: { id: scopeAssignmentId } });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'USER_SCOPE_REVOKED',
          entity: 'UserScopeAssignment',
          entityId: scopeAssignmentId,
          metadata: { userId: existing.userId, roleCode: existing.roleCode, scope: existing.scope, targetId: existing.targetId },
        },
      });
      return { removed: true };
    });
  }

  async upsertRoleDefinition(
    institutionId: string,
    actorId: string,
    code: Role,
    name: string,
    description: string,
    isPrivileged = false,
  ) {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const def = await tx.roleDefinition.upsert({
        where: { institutionId_code: { institutionId, code } },
        update: { name, description, isPrivileged },
        create: { institutionId, code, name, description, isPrivileged, isSystem: false },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ROLE_DEFINITION_SAVED', entity: 'RoleDefinition', entityId: def.id, metadata: { code, name } },
      });
      return def;
    });
  }

  async evaluatePermission(
    institutionId: string,
    userId: string,
    activeRole: Role,
    moduleKey: string,
    action: PermissionAction,
  ): Promise<{ allowed: boolean; scopes: AccessScope[]; explicitRuleExists: boolean }> {
    return this.prisma.withTenant(institutionId, async (tx) => {
      const now = new Date();
      const roleDef = await tx.roleDefinition.findUnique({
        where: { institutionId_code: { institutionId, code: activeRole } },
      });
      if (!roleDef) return { allowed: false, scopes: [], explicitRuleExists: false };

      const validAssignment = await tx.userRoleAssignment.findFirst({
        where: {
          institutionId,
          userId,
          roleId: roleDef.id,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        },
      });
      const userRec = await tx.user.findUnique({ where: { id: userId } });
      const holdsStaticRole = Boolean(
        userRec && (userRec.role === activeRole || userRec.secondaryRoles.includes(activeRole)),
      );
      if (!validAssignment && !holdsStaticRole) return { allowed: false, scopes: [], explicitRuleExists: true };

      const anyRuleForModule = await tx.rolePermission.count({
        where: { institutionId, roleId: roleDef.id, permission: { moduleKey } },
      });

      const matchingPerms = await tx.rolePermission.findMany({
        where: {
          institutionId,
          roleId: roleDef.id,
          permission: { moduleKey, action },
        },
      });

      if (matchingPerms.length === 0) {
        return { allowed: false, scopes: [], explicitRuleExists: anyRuleForModule > 0 };
      }
      return { allowed: true, scopes: matchingPerms.map((m) => m.scope), explicitRuleExists: true };
    });
  }
}
