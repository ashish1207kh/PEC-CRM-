import { CanActivate, ExecutionContext, ForbiddenException, Injectable, Optional, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role as PrismaRole } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { AuditService } from '../../rbac/audit.service';
import { PERMISSION_KEY, RequiredPermission } from '../../rbac/permission.decorator';
import { RbacService } from '../../rbac/rbac.service';
import { SaasService } from '../../saas/saas.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Optional() private rbac?: RbacService,
    @Optional() private audit?: AuditService,
    @Optional() private saas?: SaasService,
  ) {}

  canActivate(context: ExecutionContext): boolean | Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredPerm = this.reflector.getAllAndOverride<RequiredPermission>(PERMISSION_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if ((!requiredRoles || requiredRoles.length === 0) && !requiredPerm) {
      return false; // Deny by default
    }

    const req = context.switchToHttp().getRequest<{
      user?: JwtPayload;
      method?: string;
      url?: string;
      correlationId?: string;
      policyRevision?: number;
      accessScopes?: string[];
    }>();
    const user = req?.user;
    if (!user) return false;

    // Non-negotiable invariant: Internal Auditor is strictly read-only across mutating HTTP calls
    if (
      user.role === Role.INTERNAL_AUDITOR &&
      req.method &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())
    ) {
      void this.logDenial(req, user, requiredPerm?.moduleKey ?? 'audit', 'INTERNAL_AUDITOR_MUTATION_BLOCKED');
      return false;
    }

    if (requiredPerm && this.rbac) {
      return this.checkDbPermission(req, user, requiredRoles, requiredPerm);
    }

    const allowed = Boolean(requiredRoles && requiredRoles.includes(user.role));
    if (!allowed) {
      void this.logDenial(req, user, 'rbac', 'ROLE_NOT_PERMITTED');
    }
    return allowed;
  }

  private async logDenial(
    req: { url?: string; method?: string; correlationId?: string; policyRevision?: number },
    user: JwtPayload,
    moduleKey: string,
    reasonCode: string,
  ) {
    if (!this.audit || !user.institutionId || !user.sub) return;
    try {
      await this.audit.recordStandalone(user.institutionId, {
        actorId: user.sub,
        actorRole: user.role,
        moduleKey,
        action: 'ACCESS_DENIED',
        entity: 'Route',
        entityId: `${req.method ?? 'HTTP'} ${req.url ?? ''}`.slice(0, 120),
        outcome: 'DENY',
        reasonCode,
        correlationId: req.correlationId,
        policyRevision: req.policyRevision,
      });
    } catch {
      // Never break fail-closed HTTP denial if logging catches
    }
  }

  private async checkDbPermission(
    req: { url?: string; method?: string; correlationId?: string; policyRevision?: number; accessScopes?: string[] },
    user: JwtPayload,
    requiredRoles: Role[] | undefined,
    requiredPerm: RequiredPermission,
  ): Promise<boolean> {
    if (!this.rbac) return false;
    const check = await this.rbac.evaluatePermission(
      user.institutionId,
      user.sub,
      user.role as unknown as PrismaRole,
      requiredPerm.moduleKey,
      requiredPerm.action,
    );
    if (check.allowed) {
      if (this.saas && user.role !== Role.PLATFORM_OWNER) {
        const ent = await this.saas.evaluateModuleAccess(user.institutionId, requiredPerm.moduleKey);
        if (!ent.allowed) {
          await this.logDenial(req, user, requiredPerm.moduleKey, 'PLAN_ENTITLEMENT_DISABLED');
          throw new ForbiddenException(ent.reason);
        }
      }
      req.accessScopes = check.scopes;
      return true;
    }
    if (requiredPerm.action !== PermissionAction.VIEW && user.role === Role.INTERNAL_AUDITOR) {
      await this.logDenial(req, user, requiredPerm.moduleKey, 'AUDITOR_WRITE_BLOCKED');
      return false;
    }
    if (check.explicitRuleExists) {
      await this.logDenial(req, user, requiredPerm.moduleKey, `EXPLICIT_DENY_${requiredPerm.action}`);
      return false;
    }
    const allowed = Boolean(requiredRoles && requiredRoles.includes(user.role));
    if (!allowed) {
      await this.logDenial(req, user, requiredPerm.moduleKey, 'ROLE_OR_PERMISSION_MISSING');
      return false;
    }
    if (this.saas && user.role !== Role.PLATFORM_OWNER) {
      const ent = await this.saas.evaluateModuleAccess(user.institutionId, requiredPerm.moduleKey);
      if (!ent.allowed) {
        await this.logDenial(req, user, requiredPerm.moduleKey, 'PLAN_ENTITLEMENT_DISABLED');
        throw new ForbiddenException(ent.reason);
      }
    }
    return true;
  }
}
