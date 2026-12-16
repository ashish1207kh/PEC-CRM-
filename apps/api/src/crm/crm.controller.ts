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
    Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.PRINCIPAL,
    Role.MANAGEMENT_ADMIN, Role.REGISTRAR, Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('crm', PermissionAction.VIEW)
  list(@Req() req: { user: JwtPayload }) {
    return this.crm.listEnquiries(req.user.institutionId);
  }

  @Post('enquiries')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.CREATE)
  create(@Req() req: { user: JwtPayload }, @Body() body: EnquiryInputDto) {
    return this.crm.createEnquiry(req.user.institutionId, body);
  }

  @Patch('enquiries/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.EDIT)
  updateEnquiry(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: UpdateEnquiryDto,
  ) {
    return this.crm.updateEnquiry(req.user.institutionId, req.user.sub, id, body);
  }

  @Patch('enquiries/:id/stage')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER)
  @RequirePermission('crm', PermissionAction.EDIT)
  updateStage(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { stage: EnquiryStage; notes?: string; lostReason?: string },
  ) {
    return this.crm.updateStage(req.user.institutionId, id, body.stage, body.notes, body.lostReason);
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
    return this.crm.convertToStudent(req.user.institutionId, req.user.sub, id, body.sectionId, body.registerNumber);
  }
}
