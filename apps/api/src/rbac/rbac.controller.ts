import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AccessScope, Role as PrismaRole } from '@prisma/client';
import { CatalogAction, JwtPayload, PermissionAction, Role, ROLE_PROFILES } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AuditService } from './audit.service';
import { RequirePermission } from './permission.decorator';
import { ConditionPatchInput, GrantPatchInput, PolicyEngineService } from './policy-engine.service';
import { RbacService } from './rbac.service';

@Controller('rbac')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class RbacController {
  constructor(
    private rbac: RbacService,
    private policyEngine: PolicyEngineService,
    private audit: AuditService,
  ) {}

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

  // === Section 2D: Dynamic Custom Role & Policy Management APIs ===

  @Get('dynamic/overview')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.INTERNAL_AUDITOR, Role.HOD)
  @RequirePermission('rbac', PermissionAction.VIEW)
  dynamicOverview(@Req() req: { user: JwtPayload }) {
    return this.policyEngine.getOverview(req.user.institutionId);
  }

  @Post('dynamic/roles')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  createCustomRole(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      name: string;
      purpose?: string;
      workspaceTemplate?: string;
      landingRoute?: string;
      copyFromBuiltInRole?: PrismaRole;
      copyFromCustomRoleId?: string;
    },
  ) {
    return this.policyEngine.createCustomRole(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, body);
  }

  @Patch('dynamic/roles/:id/draft')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  patchCustomRoleDraft(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { expectedVersion: number; purpose?: string; grants: GrantPatchInput[]; conditions?: ConditionPatchInput[] },
  ) {
    return this.policyEngine.patchDraftRole(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, id, body);
  }

  @Post('dynamic/roles/:id/submit')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.HOD)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  submitCustomRoleDraft(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { reason: string },
  ) {
    return this.policyEngine.submitChangeRequest(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, id, body.reason);
  }

  @Post('dynamic/change-requests/:id/decide')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.APPROVE)
  decideCustomRoleChange(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVED' | 'RETURNED'; remarks?: string },
  ) {
    return this.policyEngine.decideChangeRequest(
      req.user.institutionId,
      req.user.sub,
      req.user.role as unknown as PrismaRole,
      id,
      body.decision,
      body.remarks,
    );
  }

  @Post('dynamic/roles/:id/state')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  changeCustomRoleState(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { mode: 'ARCHIVE' | 'RESTORE' | 'SUSPEND'; reason: string },
  ) {
    return this.policyEngine.archiveOrRestoreRole(
      req.user.institutionId,
      req.user.sub,
      req.user.role as unknown as PrismaRole,
      id,
      body.mode,
      body.reason || `${body.mode} action`,
    );
  }

  @Post('dynamic/bindings')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('rbac', PermissionAction.ASSIGN)
  manageBindings(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      userId: string;
      customRoleId: string;
      action: 'ASSIGN' | 'REVOKE';
      scopeType: string;
      scopeTargetId?: string;
      scopeLabel?: string;
      preferredWorkspace?: boolean;
      validFrom?: string;
      validTo?: string;
      reason: string;
    },
  ) {
    return this.policyEngine.updateUserBindings(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, body);
  }

  @Post('dynamic/simulate')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  @RequirePermission('rbac', PermissionAction.VIEW)
  simulateAccess(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      subjectUserId: string;
      builtInRole?: PrismaRole;
      customRoleId?: string;
      moduleCode: string;
      action: CatalogAction;
      atTime?: string;
      resourceAttrs?: Record<string, string | boolean | undefined>;
    },
  ) {
    return this.policyEngine.simulateEffectiveAccess(req.user.institutionId, req.user.sub, body);
  }

  // === Section 10: Durable Audit Search & Outbox ===

  @Get('audit/search')
  @Roles(Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  @RequirePermission('audit', PermissionAction.VIEW)
  searchAudit(
    @Req() req: { user: JwtPayload },
    @Query('moduleKey') moduleKey?: string,
    @Query('action') action?: string,
    @Query('outcome') outcome?: string,
    @Query('actorId') actorId?: string,
    @Query('correlationId') correlationId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.audit.searchLogs(req.user.institutionId, {
      moduleKey,
      action,
      outcome,
      actorId,
      correlationId,
      from,
      to,
      masked: req.user.role === Role.INTERNAL_AUDITOR,
    });
  }

  @Get('audit/outbox')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR)
  @RequirePermission('audit', PermissionAction.VIEW)
  outboxStatus(@Req() req: { user: JwtPayload }) {
    return this.audit.getOutboxStatus(req.user.institutionId);
  }

  @Post('audit/outbox/deliver')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('rbac', PermissionAction.CONFIGURE)
  deliverOutbox(@Req() req: { user: JwtPayload }, @Body() body: { simulateFailure?: boolean }) {
    return this.audit.deliverPendingOutbox(req.user.institutionId, Boolean(body?.simulateFailure));
  }
}
