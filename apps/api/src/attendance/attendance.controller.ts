import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AttendanceStatus } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { AttendanceService, DeviceEventPayload } from './attendance.service';

@Controller('attendance')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private attendance: AttendanceService) {}

  @Get('sessions')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.HOD, Role.FACULTY,
    Role.CLASS_ADVISOR, Role.ATTENDANCE_OPERATOR, Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('attendance', PermissionAction.VIEW)
  listSessions(@Req() req: { user: JwtPayload }) {
    return this.attendance.listSessions(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('devices')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.ATTENDANCE_OPERATOR, Role.PRINCIPAL)
  @RequirePermission('devices', PermissionAction.VIEW)
  listDevices(@Req() req: { user: JwtPayload }) {
    return this.attendance.listDevices(req.user.institutionId);
  }

  @Post('sessions')
  @Roles(Role.FACULTY, Role.HOD, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('attendance', PermissionAction.CREATE)
  createSession(@Req() req: { user: JwtPayload }, @Body() body: { sectionId: string; subjectId: string; weightHours?: number }) {
    return this.attendance.createSession(req.user.institutionId, req.user.sub, body.sectionId, body.subjectId, body.weightHours ?? 1.0);
  }

  @Post('sessions/:id/rotate-qr')
  @Roles(Role.FACULTY, Role.HOD)
  rotateQr(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.attendance.rotateQr(req.user.institutionId, id);
  }

  @Post('sessions/:id/mark-bulk')
  @Roles(Role.FACULTY, Role.HOD, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('attendance', PermissionAction.CREATE)
  markBulk(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { absentStudentIds: string[] }) {
    return this.attendance.markBulk(req.user.institutionId, req.user.sub, id, body.absentStudentIds || []);
  }

  @Post('qr/scan')
  @Roles(Role.STUDENT)
  @RequirePermission('attendance', PermissionAction.SUBMIT)
  scanQr(@Req() req: { user: JwtPayload }, @Body() body: { sessionId: string; qrToken: string }) {
    return this.attendance.scanQrForUser(req.user.institutionId, req.user.sub, body.sessionId, body.qrToken);
  }

  @Post('corrections')
  @Roles(Role.FACULTY, Role.CLASS_ADVISOR, Role.STUDENT)
  requestCorrection(
    @Req() req: { user: JwtPayload },
    @Body() body: { recordId: string; newStatus: AttendanceStatus; reason: string },
  ) {
    return this.attendance.requestCorrection(req.user.institutionId, req.user.sub, body.recordId, body.newStatus, body.reason);
  }

  @Post('corrections/:id/decision')
  @Roles(Role.HOD, Role.CLASS_ADVISOR, Role.PRINCIPAL)
  @RequirePermission('attendance', PermissionAction.APPROVE)
  decideCorrection(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { approved: boolean }) {
    return this.attendance.approveCorrection(req.user.institutionId, req.user.sub, id, body.approved);
  }

  @Post('exemptions')
  @Roles(Role.HOD, Role.CLASS_ADVISOR, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN)
  recordExemption(
    @Req() req: { user: JwtPayload },
    @Body() body: { studentId: string; category: 'MEDICAL' | 'SPORTS_NCC_NSS'; dccRecommended: boolean; hoiApproved: boolean; remarks?: string },
  ) {
    return this.attendance.submitExemption(
      req.user.institutionId,
      req.user.sub,
      body.studentId,
      body.category,
      body.dccRecommended,
      body.hoiApproved,
      body.remarks,
    );
  }

  @Get('summary/me')
  @Roles(Role.STUDENT)
  @RequirePermission('attendance', PermissionAction.VIEW)
  mySummary(@Req() req: { user: JwtPayload }) {
    return this.attendance.studentSummary(req.user.institutionId, req.user.sub, { sub: req.user.sub, role: req.user.role });
  }

  @Get('summary/:studentId')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.HOD, Role.FACULTY,
    Role.CLASS_ADVISOR, Role.STUDENT, Role.PARENT, Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('attendance', PermissionAction.VIEW)
  studentSummary(@Req() req: { user: JwtPayload }, @Param('studentId') studentId: string) {
    return this.attendance.studentSummary(req.user.institutionId, studentId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('timetable')
  @Roles(...Object.values(Role))
  timetable(@Req() req: { user: JwtPayload }) {
    return this.attendance.listTimetable(req.user.institutionId);
  }

  @Post('timetable')
  @Roles(Role.HOD, Role.INSTITUTION_SUPER_ADMIN, Role.PROGRAMME_COORDINATOR)
  createTimetableEntry(
    @Req() req: { user: JwtPayload },
    @Body() body: { sectionId: string; subjectId: string; facultyId: string; dayOfWeek: number; period: number; room: string },
  ) {
    return this.attendance.createTimetableEntry(req.user.institutionId, req.user.sub, body);
  }

  @Post('device/simulate')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.FACULTY, Role.ATTENDANCE_OPERATOR, Role.IT_ADMINISTRATOR)
  simulateDevice(@Req() req: { user: JwtPayload }, @Body() body: DeviceEventPayload) {
    return this.attendance.simulateDeviceScan(req.user.institutionId, body);
  }

  @Get('substitutions')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.FACULTY, Role.CLASS_ADVISOR)
  listSubstitutions(@Req() req: { user: JwtPayload }) {
    return this.attendance.listSubstitutions(req.user.institutionId);
  }

  @Post('substitutions')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.FACULTY, Role.PROGRAMME_COORDINATOR)
  requestSubstitution(
    @Req() req: { user: JwtPayload },
    @Body() body: { timetableEntryId: string; date: string; substituteUserId: string },
  ) {
    return this.attendance.requestSubstitution(req.user.institutionId, req.user.sub, body);
  }

  @Post('substitutions/:id/decide')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PRINCIPAL)
  decideSubstitution(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED' },
  ) {
    return this.attendance.decideSubstitution(req.user.institutionId, req.user.sub, id, body.status || 'APPROVED');
  }
}
