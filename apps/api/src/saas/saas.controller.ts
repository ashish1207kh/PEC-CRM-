import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtPayload, Role } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { SaasService } from './saas.service';
import { DEFAULT_ADDONS, DEFAULT_PROVIDER_COSTS } from './saas-catalog';

@Controller('public/saas')
export class PublicSaasController {
  constructor(private saas: SaasService) {}

  @Get('plans')
  plans() {
    return this.saas.getPublicPlans();
  }

  @Get('clients')
  clients() {
    return this.saas.getShowcaseClients();
  }

  @Get('system-status')
  systemStatus() {
    return this.saas.getSystemStatus();
  }

  @Get('resolve-domain')
  resolveDomain(@Query('host') host = '') {
    return this.saas.resolveVerifiedDomain(host);
  }

  @Get('resolve-institution')
  resolveInstitution(@Query('query') query = '') {
    return this.saas.resolveInstitutionDiscovery(query);
  }

  @Get('beta-colleges')
  betaColleges() {
    return this.saas.listBetaColleges();
  }

  @Post('feedback')
  feedback(
    @Body()
    body: {
      surface?: string;
      routePath?: string;
      rating?: number;
      category?: string;
      comment: string;
      institutionCode?: string;
      actorRole?: string;
    },
  ) {
    return this.saas.submitFeedback(body);
  }

  @Post('demo-request')
  demoRequest(
    @Body()
    body: {
      collegeName: string;
      city?: string;
      contactPerson: string;
      designation?: string;
      email: string;
      phone: string;
      estimatedStudents?: number;
      requiredModules?: string[];
      expectedPlanCode?: string;
      notes?: string;
    },
  ) {
    return this.saas.submitSalesLead({ ...body, sourceType: 'WEBSITE_DEMO' });
  }

  @Post('contact')
  contact(
    @Body()
    body: {
      collegeName: string;
      contactPerson: string;
      email: string;
      phone: string;
      notes?: string;
    },
  ) {
    return this.saas.submitSalesLead({ ...body, sourceType: 'WEBSITE_CONTACT' });
  }
}

@Controller('platform')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
@Roles(Role.PLATFORM_OWNER)
export class PlatformSaasController {
  constructor(private saas: SaasService) {}

  @Get('dashboard')
  dashboard(@Req() req: { user: JwtPayload }) {
    return this.saas.getPlatformDashboard(req.user);
  }

  @Get('colleges')
  colleges(@Req() req: { user: JwtPayload }, @Query('search') search = '', @Query('status') status = '') {
    return this.saas.listCollegesDetailed(req.user, search, status);
  }

  @Post('colleges/onboard')
  onboard(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      idempotencyKey?: string;
      collegeName: string;
      shortName?: string;
      code: string;
      institutionType?: string;
      affiliation?: string;
      isAutonomous?: boolean;
      address?: string;
      city?: string;
      state?: string;
      country?: string;
      postalCode?: string;
      website?: string;
      contactEmail?: string;
      contactPhone?: string;
      primaryColor?: string;
      secondaryColor?: string;
      accentColor?: string;
      logoDataUrl?: string;
      tagline?: string;
      subdomain?: string;
      customDomain?: string;
      planCode?: string;
      billingCycle?: string;
      trialDays?: number;
      enabledModules?: string[];
      adminName: string;
      adminDesignation?: string;
      adminEmail: string;
      adminPhone?: string;
      leadId?: string;
    },
  ) {
    return this.saas.onboardCollege(req.user, body);
  }

  @Post('colleges/:institutionId/lifecycle')
  lifecycle(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body()
    body: {
      action: 'ACTIVATE' | 'EXTEND_TRIAL' | 'EXTEND_GRACE' | 'SUSPEND' | 'REACTIVATE' | 'ARCHIVE';
      reasonCode?: string;
      reasonNote: string;
      accessPolicy?: string;
      extendDays?: number;
      confirmed?: boolean;
    },
  ) {
    return this.saas.changeCollegeLifecycle(req.user, institutionId, body);
  }

  @Get('plans')
  plans(@Req() req: { user: JwtPayload }) {
    return this.saas.listPlansAdmin(req.user);
  }

  @Post('plans')
  upsertPlan(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      code: string;
      name: string;
      description: string;
      monthlyPricePaise: number;
      annualPricePaise: number;
      perStudentPaise?: number;
      studentLimit: number;
      staffLimit: number;
      storageQuotaGb: number;
      aiMonthlyQueries?: number;
      customDomainAllowed?: boolean;
      modules?: string[];
    },
  ) {
    return this.saas.createOrUpdatePlan(req.user, body);
  }

  @Post('plans/:planId/publish')
  publishPlan(@Req() req: { user: JwtPayload }, @Param('planId') planId: string) {
    return this.saas.setPlanState(req.user, planId, 'PUBLISH');
  }

  @Post('plans/:planId/archive')
  archivePlan(@Req() req: { user: JwtPayload }, @Param('planId') planId: string) {
    return this.saas.setPlanState(req.user, planId, 'ARCHIVE');
  }

  @Get('entitlements/:institutionId')
  getEntitlements(@Req() req: { user: JwtPayload }, @Param('institutionId') institutionId: string) {
    return this.saas.getTenantEntitlements(req.user, institutionId);
  }

  @Patch('entitlements/:institutionId')
  updateEntitlement(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body() body: { moduleKey: string; enabled: boolean },
  ) {
    return this.saas.updateTenantEntitlement(req.user, institutionId, body.moduleKey, body.enabled);
  }

  @Post('subscriptions/:institutionId/change')
  changeSub(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body()
    body: {
      planCode: string;
      billingCycle?: string;
      status?: string;
      discountBps?: number;
      couponCode?: string;
      reason?: string;
      scheduledFor?: string;
    },
  ) {
    return this.saas.changeSubscription(req.user, institutionId, body);
  }

  @Get('billing/invoices')
  invoices(@Req() req: { user: JwtPayload }, @Query('institutionId') institutionId?: string) {
    return this.saas.listPlatformInvoices(req.user, institutionId);
  }

  @Post('billing/:institutionId/invoices')
  createInvoice(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body()
    body: {
      planCode?: string;
      billingPeriod: string;
      baseAmountPaise: number;
      discountPaise?: number;
      taxBps?: number;
      idempotencyKey?: string;
      dueDays?: number;
    },
  ) {
    return this.saas.createSubscriptionInvoice(req.user, institutionId, body);
  }

  @Get('billing/:institutionId/invoices/:invoiceId/pdf')
  async downloadInvoicePdf(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('invoiceId') invoiceId: string,
    @Res() res: Response,
  ) {
    const { filename, pdfBuf } = await this.saas.generateSubscriptionInvoicePdf(req.user, institutionId, invoiceId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.send(pdfBuf);
  }

  @Post('billing/:institutionId/payments')
  recordPayment(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body()
    body: {
      invoiceId?: string;
      amountPaise: number;
      paymentMethod: string;
      referenceNumber: string;
      idempotencyKey?: string;
      evidenceNote?: string;
    },
  ) {
    return this.saas.recordSubscriptionPayment(req.user, institutionId, body);
  }

  @Post('billing/:institutionId/invoices/:invoiceId/credit-note')
  creditNote(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('invoiceId') invoiceId: string,
    @Body() body: { amountPaise: number; reason: string },
  ) {
    return this.saas.createCreditNote(req.user, institutionId, invoiceId, body.amountPaise, body.reason);
  }

  @Get('domains')
  domains(@Req() req: { user: JwtPayload }, @Query('institutionId') institutionId?: string) {
    return this.saas.listDomains(req.user, institutionId);
  }

  @Post('domains/:institutionId')
  addDomain(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Body() body: { domain: string; domainType?: string },
  ) {
    return this.saas.registerDomain(req.user, institutionId, body.domain, body.domainType);
  }

  @Post('domains/:institutionId/:domainId/verify')
  verifyDomain(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('domainId') domainId: string,
    @Body() body: { controlledTestPass?: boolean },
  ) {
    return this.saas.verifyDomainDns(req.user, institutionId, domainId, Boolean(body?.controlledTestPass));
  }

  @Patch('domains/:institutionId/:domainId/primary')
  setPrimaryDomain(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('domainId') domainId: string,
  ) {
    return this.saas.setPrimaryDomain(req.user, institutionId, domainId);
  }

  @Delete('domains/:institutionId/:domainId')
  removeDomain(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('domainId') domainId: string,
  ) {
    return this.saas.removeDomain(req.user, institutionId, domainId);
  }

  @Get('feedback')
  feedbackList(@Req() req: { user: JwtPayload }) {
    return this.saas.listFeedback(req.user);
  }

  @Get('profitability')
  profitability(@Req() req: { user: JwtPayload }) {
    return this.saas.getProfitabilitySummary(req.user);
  }

  @Post('expenses')
  addExpense(
    @Req() req: { user: JwtPayload },
    @Body() body: { category: string; vendorName: string; description: string; institutionId?: string; amountPaise: number; expenseDate?: string },
  ) {
    return this.saas.addPlatformExpense(req.user, body);
  }

  @Post('costing/calculate')
  calculateCost(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      hostingPaise?: number;
      databasePaise?: number;
      redisPaise?: number;
      storagePaise?: number;
      commsPaise?: number;
      aiOcrPaise?: number;
      supportPaise?: number;
      targetMarginBps?: number;
      proposedPricePaise?: number;
    },
  ) {
    return this.saas.calculateCostBasedPrice(req.user, body);
  }

  @Get('addons')
  addons(@Req() req: { user: JwtPayload }) {
    this.saas.assertPlatformOwner(req.user);
    return { addons: DEFAULT_ADDONS, costRates: DEFAULT_PROVIDER_COSTS };
  }

  @Get('forecasting')
  listForecasts(@Req() req: { user: JwtPayload }) {
    return this.saas.listForecastScenarios(req.user);
  }

  @Post('forecasting')
  runForecast(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      name: string;
      scenarioType?: string;
      initialColleges: number;
      avgStudentsPerCollege?: number;
      avgMonthlyFeePaise: number;
      avgDiscountBps?: number;
      monthlyGrowthBps: number;
      monthlyChurnBps: number;
      infraMonthlyPaise: number;
      payrollMonthlyPaise: number;
      marketingMonthlyPaise: number;
      commsAiMonthlyPaise: number;
      otherOpexMonthlyPaise: number;
      cacPaise: number;
      months?: number;
    },
  ) {
    return this.saas.runForecastScenario(req.user, body);
  }

  @Get('sales/leads')
  salesLeads(@Req() req: { user: JwtPayload }) {
    return this.saas.listSalesLeads(req.user);
  }

  @Patch('sales/leads/:leadId')
  updateSalesLead(
    @Req() req: { user: JwtPayload },
    @Param('leadId') leadId: string,
    @Body() body: { stage?: string; notes?: string; expectedAcvPaise?: number; cacPaise?: number; contractRef?: string; demoScheduledAt?: string; followUpAt?: string; assignedSalesUserId?: string },
  ) {
    return this.saas.updateSalesLead(req.user, leadId, body);
  }

  @Post('sales/leads/:leadId/proposals')
  createProposal(
    @Req() req: { user: JwtPayload },
    @Param('leadId') leadId: string,
    @Body() body: { planCode: string; billingCycle: string; quotedPaise: number; discountBps?: number; notes?: string },
  ) {
    return this.saas.createSalesProposal(req.user, leadId, body);
  }

  @Get('support/tickets')
  supportTickets(@Req() req: { user: JwtPayload }) {
    return this.saas.listSupportTickets(req.user);
  }

  @Patch('support/:institutionId/tickets/:ticketId')
  updateTicket(
    @Req() req: { user: JwtPayload },
    @Param('institutionId') institutionId: string,
    @Param('ticketId') ticketId: string,
    @Body() body: { status: string; resolutionNotes?: string },
  ) {
    return this.saas.updateSupportTicket(req.user, institutionId, ticketId, body);
  }
}

@Controller('tenant/subscription')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class TenantSelfServiceController {
  constructor(private saas: SaasService) {}

  @Get()
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR)
  overview(@Req() req: { user: JwtPayload }) {
    return this.saas.getTenantSelfService(req.user);
  }

  @Post('requests')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  submitRequest(
    @Req() req: { user: JwtPayload },
    @Body() body: { requestType: string; priority?: string; subject: string; description: string },
  ) {
    return this.saas.submitTenantSupportOrUpgradeRequest(req.user, body);
  }

  @Post('support-grant')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  grantSupport(
    @Req() req: { user: JwtPayload },
    @Body() body: { supportEngineerId: string; purpose: string; hours?: number },
  ) {
    return this.saas.grantTimedSupportAccess(req.user, body);
  }

  @Get('invoices/:invoiceId/pdf')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER)
  async downloadTenantInvoicePdf(
    @Req() req: { user: JwtPayload },
    @Param('invoiceId') invoiceId: string,
    @Res() res: Response,
  ) {
    const { filename, pdfBuf } = await this.saas.generateSubscriptionInvoicePdf(req.user, req.user.institutionId, invoiceId);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    res.send(pdfBuf);
  }

  @Get('campchamp-config')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.HOD, Role.FACULTY, Role.STUDENT, Role.PARENT, Role.ADMISSION_OFFICER)
  getCampChampCfg(@Req() req: { user: JwtPayload }) {
    return this.saas.getTenantCampChampConfig(req.user.institutionId);
  }

  @Patch('campchamp-config')
  @Roles(Role.INSTITUTION_SUPER_ADMIN)
  updateCampChampCfg(
    @Req() req: { user: JwtPayload },
    @Body() body: { assistantName?: string; welcomeMessage?: string; contactDetails?: string; supportedLanguages?: string[]; faqJson?: unknown; knowledgeBaseJson?: unknown },
  ) {
    return this.saas.updateTenantCampChampConfig(req.user, body);
  }
}

@Controller('saas/webhooks')
export class SaasWebhookController {
  constructor(private saas: SaasService) {}

  @Post('sandbox')
  sandboxWebhook(
    @Headers('x-razorpay-signature') sig: string | undefined,
    @Body() body: { provider: string; providerEventId: string; eventType: string; institutionId: string; invoiceId?: string; amountPaise?: number },
  ) {
    return this.saas.processSandboxPaymentWebhook(JSON.stringify(body), sig, body);
  }
}
