import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { CampaignCsvRow, MarketingService } from './marketing.service';

@Controller('marketing')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class MarketingController {
  constructor(private marketing: MarketingService) {}

  @Get('campaigns')
  @Roles(
    Role.DIGITAL_MARKETING,
    Role.ADMISSION_OFFICER,
    Role.MANAGEMENT_ADMIN,
    Role.PRINCIPAL,
    Role.INTERNAL_AUDITOR,
    Role.INSTITUTION_SUPER_ADMIN,
  )
  @RequirePermission('marketing', PermissionAction.VIEW)
  campaigns(@Req() req: { user: JwtPayload }) {
    return this.marketing.listCampaigns(req.user.institutionId);
  }

  @Post('campaigns')
  @Roles(Role.DIGITAL_MARKETING, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('marketing', PermissionAction.CREATE)
  createCampaign(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      code: string;
      name: string;
      channel: string;
      sourceTag: string;
      utmCampaign?: string;
      programmeInterest?: string;
      intakeYear?: string;
      budgetPaise?: number;
    },
  ) {
    return this.marketing.createCampaign(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Patch('campaigns/:id')
  @Roles(Role.DIGITAL_MARKETING, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('marketing', PermissionAction.EDIT)
  updateCampaign(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { name?: string; status?: string; budgetPaise?: number; programmeInterest?: string },
  ) {
    return this.marketing.updateCampaign(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Get('spend')
  @Roles(
    Role.DIGITAL_MARKETING,
    Role.ADMISSION_OFFICER,
    Role.MANAGEMENT_ADMIN,
    Role.PRINCIPAL,
    Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('marketing', PermissionAction.VIEW)
  spend(@Req() req: { user: JwtPayload }) {
    return this.marketing.listSpend(req.user.institutionId);
  }

  @Post('spend')
  @Roles(Role.DIGITAL_MARKETING)
  @RequirePermission('marketing', PermissionAction.CREATE)
  addSpend(
    @Req() req: { user: JwtPayload },
    @Body() body: { campaignId: string; spendDate: string; amountInr: number; notes?: string },
  ) {
    return this.marketing.recordSpend(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('import/preview')
  @Roles(Role.DIGITAL_MARKETING)
  @RequirePermission('marketing', PermissionAction.CREATE)
  previewImport(@Req() req: { user: JwtPayload }, @Body() body: { rows: CampaignCsvRow[] }) {
    return this.marketing.previewImport(req.user.institutionId, body.rows || []);
  }

  @Post('import/commit')
  @Roles(Role.DIGITAL_MARKETING)
  @RequirePermission('marketing', PermissionAction.CREATE)
  commitImport(
    @Req() req: { user: JwtPayload },
    @Body() body: { fileName: string; rows: CampaignCsvRow[] },
  ) {
    return this.marketing.commitImport(req.user.institutionId, req.user.sub, req.user.role, body.fileName, body.rows || []);
  }

  @Get('import/batches')
  @Roles(Role.DIGITAL_MARKETING, Role.INTERNAL_AUDITOR)
  @RequirePermission('marketing', PermissionAction.VIEW)
  batches(@Req() req: { user: JwtPayload }) {
    return this.marketing.listImportBatches(req.user.institutionId);
  }

  @Get('reports/funnel')
  @Roles(
    Role.DIGITAL_MARKETING,
    Role.ADMISSION_OFFICER,
    Role.MANAGEMENT_ADMIN,
    Role.PRINCIPAL,
    Role.INTERNAL_AUDITOR,
    Role.INSTITUTION_SUPER_ADMIN,
  )
  @RequirePermission('marketing', PermissionAction.VIEW)
  funnel(@Req() req: { user: JwtPayload }, @Query('intakeYear') intakeYear?: string) {
    return this.marketing.getFunnelReport(req.user.institutionId, req.user.role, intakeYear);
  }

  @Get('integrations')
  @Roles(Role.DIGITAL_MARKETING, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR)
  @RequirePermission('marketing', PermissionAction.VIEW)
  integrations() {
    return this.marketing.listIntegrations();
  }
}
