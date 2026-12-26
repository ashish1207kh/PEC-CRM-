import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { GrcService } from './grc.service';

@Controller('grc')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class GrcController {
  constructor(private grc: GrcService) {}

  @Get('dashboard')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.PRINCIPAL,
    Role.MANAGEMENT_ADMIN,
    Role.IT_ADMINISTRATOR,
    Role.HOD,
    Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('grc', PermissionAction.VIEW)
  dashboard(@Req() req: { user: JwtPayload }) {
    return this.grc.getDashboard(req.user.institutionId);
  }

  @Post('controls')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  createControl(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      code: string;
      objective: string;
      csfFunction?: string;
      systemName: string;
      ownerRole: string;
      operatorRole: string;
      reviewerRole: string;
      frequency?: string;
      procedureText: string;
      isLegalObligation?: boolean;
    },
  ) {
    return this.grc.createControl(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('controls/:id/tests')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  recordTest(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { result: 'PASS' | 'GAP' | 'NOT_TESTED'; gapNotes?: string; evidenceRef?: string; evidenceFileId?: string },
  ) {
    return this.grc.recordControlTest(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Post('risks')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  createRisk(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      code: string;
      asset: string;
      scenario: string;
      affectedPeople: string;
      likelihood: number;
      impact: number;
      existingControls?: string;
      treatment?: string;
      status?: string;
    },
  ) {
    return this.grc.createRisk(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('findings')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  createFinding(
    @Req() req: { user: JwtPayload },
    @Body() body: { code: string; title: string; riskId?: string; controlId?: string; ownerUserId: string; remediationPlan?: string },
  ) {
    return this.grc.createFinding(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('findings/:id/transition')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.APPROVE)
  transitionFinding(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'REMEDIATED' | 'VERIFIED' | 'CLOSED' | 'RETURNED'; remediationPlan?: string; closureEvidenceFileId?: string },
  ) {
    return this.grc.transitionFinding(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Post('exceptions')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  requestException(
    @Req() req: { user: JwtPayload },
    @Body() body: { code: string; controlCode: string; reason: string; compensatingControl: string; expiresAt: string },
  ) {
    return this.grc.requestException(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('exceptions/:id/decide')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('grc', PermissionAction.APPROVE)
  decideException(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED' },
  ) {
    return this.grc.decideException(req.user.institutionId, req.user.sub, req.user.role, id, body.decision);
  }

  @Post('access-reviews')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL)
  @RequirePermission('grc', PermissionAction.CREATE)
  startAccessReview(
    @Req() req: { user: JwtPayload },
    @Body() body: { title: string; scopeType?: string; dueDate?: string },
  ) {
    return this.grc.createAccessReviewCampaign(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('access-reviews/items/:id/decide')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.HOD)
  @RequirePermission('grc', PermissionAction.APPROVE)
  decideAccessReviewItem(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { decision: 'RETAIN' | 'MODIFY' | 'REVOKE'; rationale: string },
  ) {
    return this.grc.decideAccessReviewItem(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Post('incidents')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL)
  @RequirePermission('grc', PermissionAction.CREATE)
  upsertIncident(
    @Req() req: { user: JwtPayload },
    @Body() body: { code: string; title: string; severity?: string; category?: string; note?: string; status?: string },
  ) {
    return this.grc.createOrUpdateIncident(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('patches')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  logPatch(
    @Req() req: { user: JwtPayload },
    @Body() body: { packageName: string; currentVersion: string; targetVersion: string; advisorySource: string; status?: string; notes?: string },
  ) {
    return this.grc.recordPatch(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Get('recovery-evidence')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL, Role.INTERNAL_AUDITOR, Role.PLATFORM_OWNER)
  @RequirePermission('grc', PermissionAction.VIEW)
  recoveryEvidence(@Req() req: { user: JwtPayload }) {
    return this.grc.listRecoveryEvidence(req.user.institutionId);
  }

  @Post('recovery-evidence')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  @RequirePermission('grc', PermissionAction.CREATE)
  recordRecoveryEvidence(
    @Req() req: { user: JwtPayload },
    @Body() body: { kind: 'BACKUP' | 'RESTORE_DRILL'; status?: 'VERIFIED' | 'FAILED'; performedAt?: string },
  ) {
    return this.grc.recordRecoveryEvidence(req.user.institutionId, req.user.sub, req.user.role, body);
  }
}
