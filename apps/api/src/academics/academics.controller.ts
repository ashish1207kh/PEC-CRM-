import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { AcademicsService } from './academics.service';

@Controller('academics')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class AcademicsController {
  constructor(private academics: AcademicsService) {}

  @Get('learning-items')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.PRINCIPAL,
    Role.VICE_PRINCIPAL,
    Role.DEAN,
    Role.HOD,
    Role.PROGRAMME_COORDINATOR,
    Role.FACULTY,
    Role.CLASS_ADVISOR,
    Role.STUDENT,
    Role.INTERNAL_AUDITOR,
  )
  listLearningItems(@Req() req: { user: JwtPayload }) {
    return this.academics.listLearningItems(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('learning-items')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.PROGRAMME_COORDINATOR, Role.FACULTY)
  createLearningItem(
    @Req() req: { user: JwtPayload },
    @Body() body: { title: string; kind: 'RESOURCE' | 'ASSIGNMENT'; sectionId: string; subjectId: string; dueAt?: string; publish?: boolean },
  ) {
    return this.academics.createLearningItem(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Patch('learning-items/:id')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.FACULTY)
  updateLearningItem(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'PUBLISHED' | 'ARCHIVED' },
  ) {
    return this.academics.publishLearningItem(req.user.institutionId, req.user.sub, req.user.role, id, body.status || 'PUBLISHED');
  }

  @Get('submissions')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.PRINCIPAL,
    Role.HOD,
    Role.FACULTY,
    Role.CLASS_ADVISOR,
    Role.STUDENT,
    Role.PARENT,
    Role.INTERNAL_AUDITOR,
  )
  listSubmissions(@Req() req: { user: JwtPayload }) {
    return this.academics.listSubmissions(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('learning-items/:id/submit')
  @Roles(Role.STUDENT)
  submitAssignment(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.academics.submitAssignment(req.user.institutionId, req.user.sub, req.user.role, id);
  }

  @Post('submissions/:id/review')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.FACULTY)
  reviewSubmission(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { status: 'REVIEWED' | 'RETURNED' },
  ) {
    return this.academics.reviewSubmission(req.user.institutionId, req.user.sub, req.user.role, id, body.status || 'REVIEWED');
  }

  @Get('mentoring')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.PRINCIPAL,
    Role.HOD,
    Role.CLASS_ADVISOR,
    Role.FACULTY,
    Role.STUDENT,
    Role.PARENT,
    Role.INTERNAL_AUDITOR,
  )
  listMentoring(@Req() req: { user: JwtPayload }) {
    return this.academics.listMentoring(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('mentoring')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.CLASS_ADVISOR, Role.FACULTY)
  createMentoring(
    @Req() req: { user: JwtPayload },
    @Body() body: { studentId: string; meetingAt: string; followUpAt?: string; status?: 'SCHEDULED' | 'COMPLETED' },
  ) {
    return this.academics.createMentoring(req.user.institutionId, req.user.sub, req.user.role, body);
  }
}
