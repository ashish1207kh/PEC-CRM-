import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { EnquiryStage } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { CrmService, EnquiryInputDto, UpdateEnquiryDto } from './crm.service';

@Controller('crm')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class CrmController {
  constructor(private crm: CrmService) {}

  @Get('enquiries')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.ADMISSION_OFFICER,
    Role.ADMISSION_COUNSELLOR,
    Role.PRINCIPAL,
    Role.MANAGEMENT_ADMIN,
    Role.REGISTRAR,
    Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('crm', PermissionAction.VIEW)
  list(@Req() req: { user: JwtPayload }) {
    return this.crm.listEnquiries(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('counsellors')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL)
  @RequirePermission('crm', PermissionAction.VIEW)
  counsellors(@Req() req: { user: JwtPayload }) {
    return this.crm.listCounsellors(req.user.institutionId);
  }

  @Get('counsellor/queue')
  @Roles(Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('crm', PermissionAction.VIEW)
  counsellorQueue(@Req() req: { user: JwtPayload }) {
    return this.crm.getCounsellorQueue(req.user.institutionId, req.user.sub);
  }

  @Post('enquiries')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.CREATE)
  create(@Req() req: { user: JwtPayload }, @Body() body: EnquiryInputDto) {
    return this.crm.createEnquiry(req.user.institutionId, body);
  }

  @Patch('enquiries/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.ADMISSION_COUNSELLOR)
  @RequirePermission('crm', PermissionAction.EDIT)
  updateEnquiry(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: UpdateEnquiryDto,
  ) {
    return this.crm.updateEnquiry(req.user.institutionId, req.user.sub, id, body, req.user.role);
  }

  @Post('enquiries/:id/assign')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.ASSIGN)
  assignEnquiry(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { counsellorUserId: string; reason?: string },
  ) {
    return this.crm.assignEnquiry(
      req.user.institutionId,
      req.user.sub,
      req.user.role,
      id,
      body.counsellorUserId,
      body.reason,
    );
  }

  @Post('enquiries/:id/activities')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.ADMISSION_COUNSELLOR)
  @RequirePermission('crm', PermissionAction.EDIT)
  logActivity(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body()
    body: {
      activityType: 'CALL' | 'NOTE' | 'FOLLOW_UP' | 'VISIT' | 'SUPPRESSION';
      summary: string;
      followUpAt?: string;
      visitAt?: string;
      contactOptOut?: boolean;
    },
  ) {
    return this.crm.logActivity(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Post('enquiries/:id/handoff')
  @Roles(Role.ADMISSION_COUNSELLOR, Role.ADMISSION_OFFICER, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('crm', PermissionAction.EDIT)
  handoff(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { remarks?: string },
  ) {
    return this.crm.handoffForVerification(req.user.institutionId, req.user.sub, req.user.role, id, body?.remarks);
  }

  @Patch('enquiries/:id/stage')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.ADMISSION_COUNSELLOR)
  @RequirePermission('crm', PermissionAction.EDIT)
  updateStage(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { stage: EnquiryStage; notes?: string; lostReason?: string },
  ) {
    return this.crm.updateStage(
      req.user.institutionId,
      id,
      body.stage,
      body.notes,
      body.lostReason,
      { sub: req.user.sub, role: req.user.role },
    );
  }

  @Get('reports/sources')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN)
  @RequirePermission('crm', PermissionAction.VIEW)
  sourceReport(@Req() req: { user: JwtPayload }) {
    return this.crm.sourceReport(req.user.institutionId);
  }

  @Post('enquiries/:id/convert')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR)
  @RequirePermission('crm', PermissionAction.EDIT)
  convert(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { sectionId: string; registerNumber: string },
  ) {
    return this.crm.convertToStudent(req.user.institutionId, req.user.sub, id, body.sectionId, body.registerNumber, req.user.role);
  }

  @Get('transfers')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR, Role.INTERNAL_AUDITOR)
  @RequirePermission('crm', PermissionAction.VIEW)
  transfers(@Req() req: { user: JwtPayload }) {
    return this.crm.listTransfers(req.user.institutionId);
  }

  @Post('enquiries/import')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.CREATE)
  importEnquiries(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      rows: Array<{ applicantName: string; email: string; phone: string; source?: string; courseInterest?: string; utmSource?: string; utmCampaign?: string }>;
    },
  ) {
    return this.crm.importEnquiries(req.user.institutionId, req.user.sub, req.user.role, body.rows || []);
  }

  @Get('enquiries/export')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL)
  @RequirePermission('crm', PermissionAction.EXPORT)
  exportEnquiries(@Req() req: { user: JwtPayload }) {
    return this.crm.exportEnquiries(req.user.institutionId, req.user.sub, req.user.role);
  }

  @Get('duplicates')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.VIEW)
  duplicates(@Req() req: { user: JwtPayload }) {
    return this.crm.findDuplicates(req.user.institutionId);
  }

  @Post('enquiries/:id/merge-duplicate')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.EDIT)
  mergeDuplicate(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { primaryId: string },
  ) {
    return this.crm.markDuplicate(req.user.institutionId, req.user.sub, req.user.role, id, body.primaryId);
  }
}
