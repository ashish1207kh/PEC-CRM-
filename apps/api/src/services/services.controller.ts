import { Body, Controller, Get, Param, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtPayload, PermissionAction, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RequirePermission } from '../rbac/permission.decorator';
import { StudentServicesService } from './services.service';

@Controller('services')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class StudentServicesController {
  constructor(private svc: StudentServicesService) {}

  @Get('search')
  @Roles(...Object.values(Role))
  globalSearch(@Req() req: { user: JwtPayload }, @Query('q') q?: string) {
    return this.svc.roleScopedSearch(req.user.institutionId, q || '', { sub: req.user.sub, role: req.user.role });
  }

  @Get('dashboard')
  @Roles(...Object.values(Role))
  dashboard(@Req() req: { user: JwtPayload }) {
    return this.svc.getDashboardStats(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('reports/summary')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN,
    Role.MANAGEMENT_ADMIN,
    Role.PRINCIPAL,
    Role.VICE_PRINCIPAL,
    Role.DEAN,
    Role.REGISTRAR,
    Role.HOD,
    Role.PROGRAMME_COORDINATOR,
    Role.EXAM_CONTROLLER,
    Role.ADMISSION_OFFICER,
    Role.ACCOUNTS_MANAGER,
    Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('reports', PermissionAction.EXPORT)
  reportsSummary(@Req() req: { user: JwtPayload }) {
    return this.svc.getReportsSummary(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Get('fee-structures')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR)
  feeStructures(@Req() req: { user: JwtPayload }) {
    return this.svc.listFeeStructures(req.user.institutionId);
  }

  @Post('fee-structures')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER)
  @RequirePermission('fees', PermissionAction.CREATE)
  createFeeStructure(
    @Req() req: { user: JwtPayload },
    @Body() body: { name: string; amountInr: number; dueDate: string; categoryCode?: string },
  ) {
    return this.svc.createFeeStructure(req.user.institutionId, req.user.sub, body);
  }

  @Get('invoices')
  @Roles(
    Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF,
    Role.STUDENT, Role.PARENT, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR,
  )
  @RequirePermission('fees', PermissionAction.VIEW)
  invoices(@Req() req: { user: JwtPayload }) {
    return this.svc.listInvoices(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('invoices')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF)
  @RequirePermission('fees', PermissionAction.CREATE)
  issueInvoice(
    @Req() req: { user: JwtPayload },
    @Body() body: { studentId: string; title: string; amountInr: number },
  ) {
    return this.svc.issueStudentInvoice(req.user.institutionId, req.user.sub, body);
  }

  @Get('finance/reconciliation')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.INTERNAL_AUDITOR)
  @RequirePermission('fees', PermissionAction.VIEW)
  financeReconciliation(@Req() req: { user: JwtPayload }) {
    return this.svc.getFinanceReconciliation(req.user.institutionId);
  }

  @Post('invoices/:id/pay-counter')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF)
  @RequirePermission('fees', PermissionAction.CREATE)
  payCounter(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { mode?: string; referenceNo?: string }) {
    return this.svc.recordCounterPayment(req.user.institutionId, req.user.sub, id, body?.mode, body?.referenceNo);
  }

  @Post('invoices/:id/cancel')
  @Roles(Role.ACCOUNTS_MANAGER, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN)
  @RequirePermission('fees', PermissionAction.APPROVE)
  cancelInvoice(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { reason: string }) {
    return this.svc.cancelReceipt(req.user.institutionId, req.user.sub, req.user.role, id, body.reason || 'Approved cancellation');
  }

  @Get('complaints')
  @Roles(...Object.values(Role))
  complaints(@Req() req: { user: JwtPayload }) {
    return this.svc.listComplaints(req.user.institutionId, { sub: req.user.sub, role: req.user.role });
  }

  @Post('complaints')
  @Roles(...Object.values(Role))
  createComplaint(@Req() req: { user: JwtPayload }, @Body() body: { category: string; description: string }) {
    return this.svc.createComplaint(req.user.institutionId, req.user.sub, body.category, body.description);
  }

  @Post('complaints/:id/assign')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.HOD, Role.HOSTEL_WARDEN)
  assignComplaint(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { assigneeId: string }) {
    return this.svc.assignComplaint(req.user.institutionId, req.user.sub, id, body.assigneeId);
  }

  @Post('complaints/:id/updates')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.GRIEVANCE_OFFICER, Role.HOD, Role.HOSTEL_WARDEN, Role.MESS_MANAGER)
  updateComplaint(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { message: string; resolve?: boolean }) {
    return this.svc.addComplaintUpdate(req.user.institutionId, req.user.sub, id, body.message, body.resolve);
  }

  @Post('complaints/:id/escalate')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.VICE_PRINCIPAL, Role.HOD, Role.GRIEVANCE_OFFICER)
  escalate(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.svc.escalateComplaint(req.user.institutionId, id);
  }

  @Get('mess-menus')
  @Roles(...Object.values(Role))
  messMenus(@Req() req: { user: JwtPayload }) {
    return this.svc.listMessMenus(req.user.institutionId);
  }

  @Post('mess-menus')
  @Roles(Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN)
  upsertMenu(@Req() req: { user: JwtPayload }, @Body() body: { dayOfWeek: number; mealType: string; items: string }) {
    return this.svc.upsertMessMenu(req.user.institutionId, body.dayOfWeek, body.mealType, body.items);
  }

  @Get('mess-feedback')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.STUDENT, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN)
  listMess(@Req() req: { user: JwtPayload }) {
    return this.svc.listMessFeedback(req.user.institutionId);
  }

  @Post('mess-feedback')
  @Roles(Role.STUDENT, Role.FACULTY, Role.MESS_MANAGER)
  submitMessFeedback(
    @Req() req: { user: JwtPayload },
    @Body() body: { rating: number; mealType?: string; comment?: string },
  ) {
    return this.svc.submitMessFeedback(req.user.institutionId, req.user.sub, body.rating, body.mealType, body.comment);
  }

  @Get('mess-inspections')
  @Roles(Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.PRINCIPAL, Role.INSTITUTION_SUPER_ADMIN, Role.INTERNAL_AUDITOR)
  listInspections(@Req() req: { user: JwtPayload }) {
    return this.svc.listMessInspections(req.user.institutionId);
  }

  @Post('mess-inspections')
  @Roles(Role.MESS_MANAGER, Role.HOSTEL_WARDEN, Role.INSTITUTION_SUPER_ADMIN)
  createInspection(
    @Req() req: { user: JwtPayload },
    @Body() body: { hygieneScore: number; checklistJson: Record<string, unknown>; remarks?: string },
  ) {
    return this.svc.createMessInspection(req.user.institutionId, req.user.sub, body.hygieneScore, body.checklistJson, body.remarks);
  }

  @Get('notifications')
  @Roles(...Object.values(Role))
  getNotifications(@Req() req: { user: JwtPayload }) {
    return this.svc.getMyNotifications(req.user.institutionId, req.user.sub);
  }

  @Get('audit-logs')
  @Roles(Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  auditLogs(@Req() req: { user: JwtPayload }) {
    return this.svc.getAuditLogs(req.user.institutionId);
  }
}
