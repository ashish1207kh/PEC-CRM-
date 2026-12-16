import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { CollegeService, StudentCsvRow, UpdateStudentDto } from './college.service';

@Controller('college')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class CollegeController {
  constructor(private college: CollegeService) {}

  @Get('students')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN,
    Role.REGISTRAR, Role.ADMIN_OFFICER, Role.HOD, Role.PROGRAMME_COORDINATOR,
    Role.FACULTY, Role.CLASS_ADVISOR, Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF,
    Role.ADMISSION_OFFICER, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF,
    Role.LIBRARIAN, Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.PLACEMENT_OFFICER,
    Role.INTERNAL_AUDITOR, Role.ATTENDANCE_OPERATOR,
  )
  @RequirePermission('students', PermissionAction.VIEW)
  listStudents(@Req() req: { user: JwtPayload }, @Query('sectionId') sectionId?: string) {
    return this.college.listStudents(req.user.institutionId, sectionId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('faculty')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN,
    Role.REGISTRAR, Role.ADMIN_OFFICER, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.INTERNAL_AUDITOR,
  )
  listFaculty(@Req() req: { user: JwtPayload }) {
    return this.college.listFaculty(req.user.institutionId);
  }

  @Post('students')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR, Role.ADMIN_OFFICER)
  @RequirePermission('students', PermissionAction.CREATE)
  createStudent(@Req() req: { user: JwtPayload }, @Body() body: StudentCsvRow) {
    return this.college.createStudent(req.user.institutionId, body);
  }

  @Patch('students/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR, Role.ADMIN_OFFICER)
  @RequirePermission('students', PermissionAction.EDIT)
  updateStudent(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: UpdateStudentDto) {
    return this.college.updateStudent(req.user.institutionId, req.user.sub, id, body);
  }

  @Post('students/import')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR)
  importStudents(@Req() req: { user: JwtPayload }, @Body() body: { rows: StudentCsvRow[] }) {
    return this.college.importStudentsCsv(req.user.institutionId, body.rows);
  }

  @Post('parent/link')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ADMISSION_OFFICER, Role.REGISTRAR)
  linkParent(
    @Req() req: { user: JwtPayload },
    @Body() body: { parentId: string; studentId: string; relationship: string; verified?: boolean },
  ) {
    return this.college.linkParentToStudent(
      req.user.institutionId,
      req.user.sub,
      body.parentId,
      body.studentId,
      body.relationship,
      Boolean(body.verified),
    );
  }

  @Post('parent/verify/:linkId')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR)
  verifyParentLink(@Req() req: { user: JwtPayload }, @Param('linkId') linkId: string) {
    return this.college.verifyParentLink(req.user.institutionId, req.user.sub, linkId);
  }

  @Get('parent/children')
  @Roles(Role.PARENT)
  getMyChildren(@Req() req: { user: JwtPayload }) {
    return this.college.getLinkedChildren(req.user.institutionId, req.user.sub);
  }

  @Get('parents')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.ADMISSION_OFFICER, Role.ADMIN_OFFICER)
  listParents(@Req() req: { user: JwtPayload }) {
    return this.college.listParentsWithLinks(req.user.institutionId);
  }

  @Post('students/promote')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.REGISTRAR, Role.PRINCIPAL, Role.HOD)
  promoteStudents(
    @Req() req: { user: JwtPayload },
    @Body() body: { fromSectionId: string; toSectionId: string; holdStudentIds?: string[] },
  ) {
    return this.college.promoteSection(
      req.user.institutionId,
      req.user.sub,
      body.fromSectionId,
      body.toSectionId,
      body.holdStudentIds || [],
    );
  }
}
