import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { OperationsService } from './operations.service';

@Controller('ops')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class OperationsController {
  constructor(private ops: OperationsService) {}

  @Get('hostel')
  @Roles(Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.STUDENT, Role.INTERNAL_AUDITOR)
  hostel(@Req() req: { user: JwtPayload }) {
    return this.ops.listHostel(req.user.institutionId);
  }

  @Post('hostel/allocate')
  @Roles(Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN)
  allocateHostel(@Req() req: { user: JwtPayload }, @Body() body: { studentId: string; hostelBlock: string; roomNumber: string }) {
    return this.ops.allocateHostel(req.user.institutionId, req.user.sub, body);
  }

  @Post('hostel/:id/transfer')
  @Roles(Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN)
  transferHostel(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { hostelBlock: string; roomNumber: string }) {
    return this.ops.transferHostelRoom(req.user.institutionId, req.user.sub, id, body.hostelBlock, body.roomNumber);
  }

  @Post('hostel/:id/vacate')
  @Roles(Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN)
  vacateHostel(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.ops.vacateHostelRoom(req.user.institutionId, req.user.sub, id);
  }

  @Get('transport')
  @Roles(...Object.values(Role))
  transport(@Req() req: { user: JwtPayload }) {
    return this.ops.listTransport(req.user.institutionId);
  }

  @Post('transport/routes')
  @Roles(Role.TRANSPORT_MANAGER, Role.INSTITUTION_SUPER_ADMIN)
  createRoute(
    @Req() req: { user: JwtPayload },
    @Body() body: { routeCode: string; origin: string; vehicleNo: string; capacity?: number; feePaise?: number },
  ) {
    return this.ops.createTransportRoute(req.user.institutionId, body);
  }

  @Post('transport/routes/:routeId/allocate')
  @Roles(Role.TRANSPORT_MANAGER, Role.INSTITUTION_SUPER_ADMIN)
  allocateTransport(@Req() req: { user: JwtPayload }, @Param('routeId') routeId: string, @Body() body: { studentId: string }) {
    return this.ops.allocateTransport(req.user.institutionId, req.user.sub, routeId, body.studentId);
  }

  @Get('library/books')
  @Roles(...Object.values(Role))
  books(@Req() req: { user: JwtPayload }) {
    return this.ops.listLibraryBooks(req.user.institutionId);
  }

  @Post('library/books')
  @Roles(Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN)
  createBook(@Req() req: { user: JwtPayload }, @Body() body: { isbn: string; title: string; author: string; totalCopies?: number }) {
    return this.ops.createLibraryBook(req.user.institutionId, req.user.sub, body);
  }

  @Post('library/issue')
  @Roles(Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN)
  issueBook(@Req() req: { user: JwtPayload }, @Body() body: { bookId: string; studentId: string; days?: number }) {
    return this.ops.issueBook(req.user.institutionId, body.bookId, body.studentId, body.days);
  }

  @Post('library/renew/:issueId')
  @Roles(Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN)
  renewBook(@Req() req: { user: JwtPayload }, @Param('issueId') issueId: string, @Body() body: { extraDays?: number }) {
    return this.ops.renewBook(req.user.institutionId, req.user.sub, issueId, body?.extraDays ?? 7);
  }

  @Post('library/return/:issueId')
  @Roles(Role.LIBRARIAN, Role.INSTITUTION_SUPER_ADMIN)
  returnBook(@Req() req: { user: JwtPayload }, @Param('issueId') issueId: string) {
    return this.ops.returnBook(req.user.institutionId, issueId);
  }

  @Get('placement/drives')
  @Roles(...Object.values(Role))
  drives(@Req() req: { user: JwtPayload }) {
    return this.ops.listPlacementDrives(req.user.institutionId);
  }

  @Post('placement/drives')
  @Roles(Role.PLACEMENT_OFFICER, Role.INSTITUTION_SUPER_ADMIN)
  createDrive(
    @Req() req: { user: JwtPayload },
    @Body() body: { companyName: string; roleTitle: string; minCgpa: number; maxArrears: number; driveDate: string },
  ) {
    return this.ops.createPlacementDrive(req.user.institutionId, body);
  }

  @Post('placement/drives/:id/register')
  @Roles(Role.STUDENT, Role.PLACEMENT_OFFICER)
  registerPlacement(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { studentId: string }) {
    return this.ops.registerPlacement(req.user.institutionId, id, body.studentId);
  }

  @Post('placement/registrations/:id/status')
  @Roles(Role.PLACEMENT_OFFICER, Role.INSTITUTION_SUPER_ADMIN)
  updatePlacementStatus(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'REGISTERED' | 'SHORTLISTED' | 'SELECTED' | 'OFFERED' | 'REJECTED' },
  ) {
    return this.ops.updatePlacementStatus(req.user.institutionId, req.user.sub, id, body.status || 'SHORTLISTED');
  }

  @Get('service-access')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.LIBRARIAN, Role.HOSTEL_WARDEN,
    Role.TRANSPORT_MANAGER, Role.MESS_MANAGER, Role.PLACEMENT_OFFICER,
    Role.REGISTRAR, Role.INTERNAL_AUDITOR,
  )
  listServiceAccess(@Req() req: { user: JwtPayload }) {
    return this.ops.listServiceAccess(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('service-access')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.LIBRARIAN, Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.MESS_MANAGER, Role.PLACEMENT_OFFICER, Role.REGISTRAR)
  grantServiceAccess(
    @Req() req: { user: JwtPayload },
    @Body() body: { studentId: string; serviceRole?: Role; expiresAt?: string },
  ) {
    return this.ops.grantServiceAccess(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Post('service-access/:id/revoke')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.LIBRARIAN, Role.HOSTEL_WARDEN, Role.TRANSPORT_MANAGER, Role.MESS_MANAGER, Role.PLACEMENT_OFFICER, Role.REGISTRAR)
  revokeServiceAccess(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.ops.revokeServiceAccess(req.user.institutionId, req.user.sub, id);
  }

  @Get('certificates')
  @Roles(Role.STUDENT, Role.REGISTRAR, Role.ADMIN_OFFICER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  certificates(@Req() req: { user: JwtPayload }) {
    return this.ops.listCertificates(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('certificates')
  @Roles(Role.STUDENT, Role.REGISTRAR, Role.ADMIN_OFFICER)
  requestCertificate(@Req() req: { user: JwtPayload }, @Body() body: { studentId?: string; certType: string; purpose: string }) {
    return this.ops.requestCertificate(req.user.institutionId, { sub: req.user.sub, role: req.user.role }, body.studentId, body.certType, body.purpose);
  }

  @Post('certificates/:id/decide')
  @Roles(Role.REGISTRAR, Role.ADMIN_OFFICER, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN)
  decideCertificate(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { status: 'APPROVED' | 'ISSUED' | 'REJECTED' }) {
    return this.ops.approveCertificate(req.user.institutionId, req.user.sub, id, body.status);
  }

  @Post('results/publish')
  @Roles(Role.EXAM_CONTROLLER, Role.PRINCIPAL)
  publishResults(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      semesterNo: number;
      subjectId: string;
      cohortScores: Array<{ studentId: string; camScore: number; eseScore: number; total: number }>;
    },
  ) {
    return this.ops.publishCohortResults(req.user.institutionId, req.user.sub, req.user.role, body.semesterNo, body.subjectId, body.cohortScores);
  }

  @Get('results/student/:studentId')
  @Roles(Role.STUDENT, Role.PARENT, Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF, Role.PRINCIPAL, Role.HOD, Role.INTERNAL_AUDITOR)
  studentResults(@Req() req: { user: JwtPayload }, @Param('studentId') studentId: string) {
    return this.ops.getPublishedSemesterResults(req.user.institutionId, studentId, { sub: req.user.sub, role: req.user.role });
  }
}
