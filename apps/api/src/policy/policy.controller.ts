import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Role as PrismaRole } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { PolicyService } from './policy.service';

@Controller('policies')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class PolicyController {
  constructor(private policy: PolicyService) {}

  @Get()
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN,
    Role.REGISTRAR, Role.HOD, Role.EXAM_CONTROLLER, Role.INTERNAL_AUDITOR, Role.FACULTY,
  )
  @RequirePermission('policies', PermissionAction.VIEW)
  list(@Req() req: { user: JwtPayload }) {
    return this.policy.listPolicies(req.user.institutionId);
  }

  @Get('compliance')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.DEAN,
    Role.INTERNAL_AUDITOR, Role.MANAGEMENT_ADMIN, Role.EXAM_CONTROLLER, Role.HOD,
  )
  compliance(@Req() req: { user: JwtPayload }) {
    return this.policy.getComplianceDashboard(req.user.institutionId);
  }

  @Post()
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.DEAN, Role.EXAM_CONTROLLER)
  @RequirePermission('policies', PermissionAction.CONFIGURE)
  create(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      policyCode: string;
      category: string;
      title: string;
      officialSource: string;
      sourceVersion: string;
      academicYear: string;
      programmeScope?: string;
      rulesJson: Record<string, unknown>;
    },
  ) {
    return this.policy.createPolicy(req.user.institutionId, req.user.sub, body);
  }

  @Post('versions/:versionId/decision')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.DEAN, Role.EXAM_CONTROLLER)
  @RequirePermission('policies', PermissionAction.APPROVE)
  decide(
    @Req() req: { user: JwtPayload },
    @Param('versionId') versionId: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; remarks?: string },
  ) {
    return this.policy.approvePolicyVersion(
      req.user.institutionId,
      req.user.sub,
      req.user.role as unknown as PrismaRole,
      versionId,
      body.decision,
      body.remarks,
    );
  }
}
