import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtPayload, Role as SharedRole } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import {
  ChangeRequestsService,
  CreateChangeRequestInput,
  TicketSetupConfig,
} from './requests.service';

@Controller('requests')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class ChangeRequestsController {
  constructor(private requests: ChangeRequestsService) {}

  @Get('ticket-setup')
  @Roles(...Object.values(SharedRole))
  getTicketSetup(@Req() req: { user: JwtPayload }) {
    return this.requests.getTicketSetup(req.user.institutionId);
  }

  @Put('ticket-setup')
  @Roles(
    SharedRole.INSTITUTION_SUPER_ADMIN,
    SharedRole.PRINCIPAL,
    SharedRole.GRIEVANCE_OFFICER,
    SharedRole.IT_ADMINISTRATOR,
  )
  saveTicketSetup(@Req() req: { user: JwtPayload }, @Body() body: TicketSetupConfig) {
    return this.requests.saveTicketSetup(req.user.institutionId, req.user.sub, body);
  }

  @Get()
  @Roles(...Object.values(SharedRole))
  listRequests(
    @Req() req: { user: JwtPayload },
    @Query('scope') scope?: 'mine' | 'inbox' | 'all',
  ) {
    return this.requests.listRequests(
      req.user.institutionId,
      req.user.sub,
      req.user.role,
      scope ?? 'all',
    );
  }

  @Post()
  @Roles(...Object.values(SharedRole))
  createRequest(
    @Req() req: { user: JwtPayload },
    @Body() body: CreateChangeRequestInput & { targetRole?: Role },
  ) {
    return this.requests.createRequest(req.user.institutionId, req.user.sub, req.user.role, body);
  }

  @Get('workflows')
  @Roles(...Object.values(SharedRole))
  listWorkflows(@Req() req: { user: JwtPayload }) {
    return this.requests.listWorkflows(req.user.institutionId);
  }

  @Post('workflows')
  @Roles(
    SharedRole.INSTITUTION_SUPER_ADMIN,
    SharedRole.PRINCIPAL,
    SharedRole.VICE_PRINCIPAL,
    SharedRole.DEAN,
    SharedRole.HOD,
    SharedRole.EXAM_CONTROLLER,
    SharedRole.ACCOUNTS_MANAGER,
    SharedRole.REGISTRAR,
    SharedRole.PROGRAMME_COORDINATOR,
  )
  createWorkflow(
    @Req() req: { user: JwtPayload },
    @Body() body: { entityType: string; entityId: string; approverRoles: Role[] },
  ) {
    return this.requests.createWorkflow(req.user.institutionId, req.user.sub, body);
  }

  @Post('workflows/:id/advance')
  @Roles(...Object.values(SharedRole))
  advanceWorkflow(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { decision?: 'APPROVED' | 'REJECTED' | 'ESCALATED'; remarks?: string; resubmit?: boolean },
  ) {
    return this.requests.advanceWorkflow(req.user.institutionId, req.user.sub, req.user.role, id, body);
  }

  @Post(':id/escalate')
  @Roles(...Object.values(SharedRole))
  escalateRequest(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { reason?: string },
  ) {
    return this.requests.escalateRequest(req.user.institutionId, req.user.sub, req.user.role, id, body?.reason);
  }

  @Post(':id/decide')
  @Roles(...Object.values(SharedRole))
  decideRequest(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { decision: 'APPROVED' | 'REJECTED'; remarks?: string },
  ) {
    return this.requests.decideRequest(
      req.user.institutionId,
      req.user.sub,
      req.user.role,
      id,
      body.decision,
      body.remarks,
    );
  }
}
