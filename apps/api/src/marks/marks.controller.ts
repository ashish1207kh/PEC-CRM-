import { Body, Controller, Get, Param, Post, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { MarksState } from '@prisma/client';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { MarksService } from './marks.service';

@Controller('marks')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class MarksController {
  constructor(private marks: MarksService) {}

  @Get('assessments')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.DEAN,
    Role.HOD, Role.PROGRAMME_COORDINATOR, Role.FACULTY, Role.CLASS_ADVISOR,
    Role.EXAM_CONTROLLER, Role.EXAM_CELL_STAFF, Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('marks', PermissionAction.VIEW)
  assessments(@Req() req: { user: JwtPayload }) {
    return this.marks.listAssessments(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('entry')
  @Roles(Role.FACULTY, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER)
  @RequirePermission('marks', PermissionAction.EDIT_DRAFT)
  enterMark(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      assessmentId: string;
      studentId: string;
      score: number;
      camScore?: number;
      eseScore?: number;
      eseMax?: number;
      attemptNumber?: number;
    },
  ) {
    return this.marks.upsertDraftMark(req.user.institutionId, req.user.sub, body.assessmentId, body.studentId, body.score, {
      camScore: body.camScore,
      eseScore: body.eseScore,
      eseMax: body.eseMax,
      attemptNumber: body.attemptNumber,
      actorRole:req.user.role,
    });
  }

  @Post(':id/state')
  @Roles(Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.PRINCIPAL)
  transitionState(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { state: MarksState; reason?: string },
  ) {
    return this.marks.transitionState(req.user.institutionId, req.user.sub, req.user.role, id, body.state, body.reason);
  }

  @Get('student/me')
  @Roles(Role.STUDENT)
  @RequirePermission('marks', PermissionAction.VIEW)
  myMarks(@Req() req: { user: JwtPayload }) {
    return this.marks.getStudentPublishedMarks(req.user.institutionId, req.user.sub, { sub: req.user.sub, role: req.user.role });
  }

  @Get('student/:studentId')
  @Roles(Role.STUDENT, Role.PARENT, Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  @RequirePermission('marks', PermissionAction.VIEW)
  getPublishedMarks(@Req() req: { user: JwtPayload }, @Param('studentId') studentId: string) {
    return this.marks.getStudentPublishedMarks(req.user.institutionId, studentId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('ai-scans')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.FACULTY, Role.HOD, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.INTERNAL_AUDITOR)
  @RequirePermission('marks', PermissionAction.VIEW)
  listAiScans(@Req() req: { user: JwtPayload }) {
    return this.marks.listAiScans(req.user.institutionId,req.user);
  }

  @Post('ai-scans/:assessmentId')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.FACULTY, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER)
  @RequirePermission('marks', PermissionAction.EDIT_DRAFT)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  uploadAiScan(
    @Req() req: { user: JwtPayload },
    @Param('assessmentId') assessmentId: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.marks.processAiScan(
      req.user.institutionId,
      req.user.sub,
      assessmentId,
      file?.originalname ?? 'scan.png',
      file?.buffer ?? Buffer.from([]),
      req.user.role,
    );
  }

  @Post('ai-scans/:scanId/approve')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.FACULTY, Role.EXAM_CELL_STAFF, Role.EXAM_CONTROLLER, Role.HOD)
  approveAiScan(
    @Req() req: { user: JwtPayload },
    @Param('scanId') scanId: string,
    @Body() body: { rows: Array<{ registerNumber: string; score: number }> },
  ) {
    return this.marks.approveAiScan(req.user.institutionId, req.user.sub, scanId, body.rows,req.user.role);
  }
}
