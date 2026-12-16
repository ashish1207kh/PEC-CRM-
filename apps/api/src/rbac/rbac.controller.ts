import { Body, Controller, Delete, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AccessScope, Role as PrismaRole } from '@prisma/client';
import { JwtPayload, PermissionAction, Role, ROLE_PROFILES } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from './permission.decorator';
import { RbacService } from './rbac.service';

@Controller('rbac')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class RbacController {
  constructor(private rbac: RbacService) {}

  @Get('matrix')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.INTERNAL_AUDITOR, Role.PRINCIPAL, Role.IT_ADMINISTRATOR)
  @RequirePermission('rbac', PermissionAction.VIEW)
  async listMatrix(@Req() req: { user: JwtPayload }) {
    const matrix = await this.rbac.listMatrix(req.user.institutionId);
    return { ...matrix, roleProfiles: Object.values(ROLE_PROFILES) };
  }

  @Post('role-permission')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  assignRolePermission(
    @Req() req: { user: JwtPayload },
    @Body() body: { roleId: string; permissionId: string; scope: AccessScope },
  ) {
    return this.rbac.assignRolePermission(req.user.institutionId, req.user.sub, body.roleId, body.permissionId, body.scope);
  }

  @Delete('role-permission/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  revokeRolePermission(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.rbac.revokeRolePermission(req.user.institutionId, req.user.sub, id);
  }

  @Post('delegate')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.ASSIGN)
  delegateRole(
    @Req() req: { user: JwtPayload },
    @Body() body: { userId: string; roleCode: PrismaRole; expiresAt: string; reason: string },
  ) {
    return this.rbac.delegateRole(req.user.institutionId, req.user.sub, body.userId, body.roleCode, body.expiresAt, body.reason);
  }

  @Post('revoke/:assignmentId')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  revokeAssignment(
    @Req() req: { user: JwtPayload },
    @Param('assignmentId') assignmentId: string,
    @Body() body: { reason: string },
  ) {
    return this.rbac.revokeUserRole(req.user.institutionId, req.user.sub, assignmentId, body.reason || 'Revoked by admin');
  }

  @Post('scopes')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD)
  @RequirePermission('rbac', PermissionAction.ASSIGN)
  assignScope(
    @Req() req: { user: JwtPayload },
    @Body() body: { userId: string; roleCode: PrismaRole; scope: AccessScope; targetId: string; label?: string },
  ) {
    return this.rbac.assignScope(req.user.institutionId, req.user.sub, body.userId, body.roleCode, body.scope, body.targetId, body.label);
  }

  @Delete('scopes/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  revokeScope(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.rbac.revokeScope(req.user.institutionId, req.user.sub, id);
  }

  @Post('roles')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  upsertRole(
    @Req() req: { user: JwtPayload },
    @Body() body: { code: PrismaRole; name: string; description: string; isPrivileged?: boolean },
  ) {
    return this.rbac.upsertRoleDefinition(req.user.institutionId, req.user.sub, body.code, body.name, body.description, Boolean(body.isPrivileged));
  }
}
