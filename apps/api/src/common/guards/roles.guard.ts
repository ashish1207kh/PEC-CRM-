import { CanActivate, ExecutionContext, Injectable, Optional, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role as PrismaRole } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { PERMISSION_KEY, RequiredPermission } from '../../rbac/permission.decorator';
import { RbacService } from '../../rbac/rbac.service';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    @Optional() private rbac?: RbacService,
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

    const req = context.switchToHttp().getRequest<{ user?: JwtPayload; method?: string; accessScopes?: string[] }>();
    const user = req?.user;
    if (!user) return false;

    // Non-negotiable invariant: Internal Auditor is strictly read-only across mutating HTTP calls
    if (
      user.role === Role.INTERNAL_AUDITOR &&
      req.method &&
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())
    ) {
      return false;
    }

    if (requiredPerm && this.rbac) {
      return this.checkDbPermission(req, user, requiredRoles, requiredPerm);
    }

    return Boolean(requiredRoles && requiredRoles.includes(user.role));
  }

  private async checkDbPermission(
    req: { accessScopes?: string[] },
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
      req.accessScopes = check.scopes;
      return true;
    }
    if (requiredPerm.action !== PermissionAction.VIEW && user.role === Role.INTERNAL_AUDITOR) {
      return false;
    }
    if (check.explicitRuleExists && requiredRoles && requiredRoles.includes(Role.INSTITUTION_SUPER_ADMIN) && user.role === Role.INSTITUTION_SUPER_ADMIN) {
      return true;
    }
    if (check.explicitRuleExists) {
      return false;
    }
    return Boolean(requiredRoles && requiredRoles.includes(user.role));
  }
}
