import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { SetupService, UpdateInstitutionProfileDto } from './setup.service';

@Controller('setup')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class SetupController {
  constructor(private setup: SetupService) {}

  @Get('overview')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.VICE_PRINCIPAL,
    Role.DEAN, Role.REGISTRAR, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.FACULTY,
    Role.CLASS_ADVISOR, Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF, Role.ADMISSION_OFFICER,
    Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR,
  )
  overview(@Req() req: { user: JwtPayload }) {
    return this.setup.getOverview(req.user.institutionId);
  }

  @Post('departments')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER)
  @RequirePermission('setup', PermissionAction.CREATE)
  createDepartment(@Req() req: { user: JwtPayload }, @Body() body: { campusId: string; name: string; code: string }) {
    return this.setup.createDepartment(req.user.institutionId, body);
  }

  @Post('programmes')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.DEAN, Role.REGISTRAR)
  createProgramme(
    @Req() req: { user: JwtPayload },
    @Body() body: { departmentId: string; name: string; code: string; degreeLevel?: string },
  ) {
    return this.setup.createProgramme(req.user.institutionId, body);
  }

  @Post('subjects')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.DEAN)
  @RequirePermission('setup', PermissionAction.CREATE)
  createSubject(
    @Req() req: { user: JwtPayload },
    @Body() body: { departmentId: string; code: string; name: string; credits: number; courseType?: string; semesterNo?: number },
  ) {
    return this.setup.createSubject(req.user.institutionId, body);
  }

  @Post('allocations')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PROGRAMME_COORDINATOR)
  assignFaculty(
    @Req() req: { user: JwtPayload },
    @Body() body: { facultyUserId: string; subjectId: string; sectionId: string },
  ) {
    return this.setup.assignFaculty(req.user.institutionId, body);
  }

  @Post('academic-years')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.PRINCIPAL)
  createAcademicYear(
    @Req() req: { user: JwtPayload },
    @Body() body: { name: string; startDate: string; endDate: string; isCurrent?: boolean },
  ) {
    return this.setup.createAcademicYear(req.user.institutionId, body);
  }

  @Post('semesters')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.DEAN)
  createSemester(@Req() req: { user: JwtPayload }, @Body() body: { academicYearId: string; number: number }) {
    return this.setup.createSemester(req.user.institutionId, body);
  }

  @Post('batches')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.DEAN)
  createBatch(
    @Req() req: { user: JwtPayload },
    @Body() body: { courseId: string; regulationId: string; startYear: number; endYear: number },
  ) {
    return this.setup.createBatch(req.user.institutionId, body);
  }

  @Post('sections')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.HOD)
  createSection(
    @Req() req: { user: JwtPayload },
    @Body() body: { batchId: string; name: string; classAdvisorId?: string },
  ) {
    return this.setup.createSection(req.user.institutionId, body);
  }

  @Patch('institution')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  updateInstitution(
    @Req() req: { user: JwtPayload },
    @Body() body: UpdateInstitutionProfileDto,
  ) {
    return this.setup.updateInstitutionProfile(req.user.institutionId, req.user.sub, body);
  }

  @Get('website-items')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.REGISTRAR, Role.DIGITAL_MARKETING, Role.INTERNAL_AUDITOR)
  listWebsiteItems(@Req() req: { user: JwtPayload }) {
    return this.setup.listWebsiteItems(req.user.institutionId);
  }

  @Post('website-items')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.REGISTRAR)
  createWebsiteItem(
    @Req() req: { user: JwtPayload },
    @Body() body: { title: string; kind: 'PAGE' | 'DOWNLOAD' | 'REGULATION'; publish?: boolean },
  ) {
    return this.setup.createWebsiteItem(req.user.institutionId, req.user.sub, body);
  }

  @Patch('website-items/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL)
  publishWebsiteItem(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'PUBLISHED' | 'ARCHIVED' },
  ) {
    return this.setup.publishWebsiteItem(req.user.institutionId, req.user.sub, id, body.status || 'PUBLISHED');
  }

  @Get('announcements')
  @Roles(...Object.values(Role))
  listAnnouncements(@Req() req: { user: JwtPayload }) {
    return this.setup.listAnnouncements(req.user.institutionId);
  }

  @Post('announcements')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.REGISTRAR, Role.HOD, Role.PLACEMENT_OFFICER)
  createAnnouncement(
    @Req() req: { user: JwtPayload },
    @Body() body: { title: string; kind: 'EVENT' | 'ANNOUNCEMENT' | 'CIRCULAR'; startsAt?: string; endsAt?: string; departmentId?: string; publish?: boolean },
  ) {
    return this.setup.createAnnouncement(req.user.institutionId, req.user.sub, body);
  }

  @Patch('announcements/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.HOD)
  publishAnnouncement(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'PUBLISHED' | 'ARCHIVED' },
  ) {
    return this.setup.publishAnnouncement(req.user.institutionId, req.user.sub, id, body.status || 'PUBLISHED');
  }

  @Get('holidays')
  @Roles(...Object.values(Role))
  listHolidays(@Req() req: { user: JwtPayload }) {
    return this.setup.listHolidays(req.user.institutionId);
  }

  @Post('holidays')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.PRINCIPAL, Role.ADMIN_OFFICER)
  createHoliday(@Req() req: { user: JwtPayload }, @Body() body: { date: string; title: string }) {
    return this.setup.createHoliday(req.user.institutionId, req.user.sub, body);
  }
}
