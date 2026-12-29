import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AccessScope, Role as PrismaRole } from '@prisma/client';
import { APP_VERSION, JwtPayload, Role } from '@campusone/shared-types';
import { Request, Response } from 'express';
import { memoryStorage } from 'multer';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationEngineService, DispatchCategory, DispatchPriority } from './communication-engine.service';
import { IdentityLifecycleService } from './identity-lifecycle.service';
import { MediaAndPdfService } from './media-pdf.service';

const ALL_ROLES = Object.values(Role);
const ADMIN_INVITE_ROLES = [
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PLATFORM_OWNER,
  Role.PRINCIPAL,
  Role.REGISTRAR,
  Role.ADMISSION_OFFICER,
  Role.IT_ADMINISTRATOR,
];
const COMM_ADMIN_ROLES = [
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PRINCIPAL,
  Role.IT_ADMINISTRATOR,
  Role.MANAGEMENT_ADMIN,
  Role.INTERNAL_AUDITOR,
];
const SYSTEM_AUDIT_ROLES = [
  Role.INSTITUTION_SUPER_ADMIN,
  Role.PLATFORM_OWNER,
  Role.PRINCIPAL,
  Role.IT_ADMINISTRATOR,
  Role.INTERNAL_AUDITOR,
];

@Controller('identity')
export class IdentityController {
  constructor(private svc: IdentityLifecycleService) {}

  @Get('onboarding')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  getOnboarding(@Req() req: { user: JwtPayload }) {
    return this.svc.getOnboarding(req.user.institutionId, req.user.sub);
  }

  @Patch('onboarding')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  updateOnboarding(
    @Req() req: { user: JwtPayload },
    @Body() body: { currentStep?: number; completedSteps?: string[]; profileData?: Record<string, unknown>; complete?: boolean; skip?: boolean },
  ) {
    return this.svc.updateOnboarding(req.user.institutionId, req.user.sub, body);
  }

  @Get('invitations')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ADMIN_INVITE_ROLES, Role.INTERNAL_AUDITOR)
  listInvitations(@Req() req: { user: JwtPayload }) {
    return this.svc.listInvitations(req.user.institutionId);
  }

  @Post('invitations')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ADMIN_INVITE_ROLES)
  createInvitation(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      fullName: string;
      email: string;
      countryCode?: string;
      mobileNumber?: string;
      whatsappNumber?: string;
      departmentCode?: string;
      designation?: string;
      assignedRoles: PrismaRole[];
      accessScope?: AccessScope;
      expiryDays?: number;
      deliveryChannel?: string;
      personalMessage?: string;
    },
  ) {
    return this.svc.createInvitation(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, body);
  }

  @Post('invitations/bulk')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ADMIN_INVITE_ROLES)
  bulkInvite(@Req() req: { user: JwtPayload }, @Body() body: { csvText: string }) {
    return this.svc.bulkInviteCsv(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, body.csvText || '');
  }

  @Post('invitations/:id/resend')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ADMIN_INVITE_ROLES)
  resendInvite(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.svc.resendInvitation(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, id);
  }

  @Post('invitations/:id/revoke')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ADMIN_INVITE_ROLES)
  revokeInvite(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.svc.revokeInvitation(req.user.institutionId, req.user.sub, id);
  }

  @Get('invitations/verify/:token')
  verifyInvite(@Param('token') token: string) {
    return this.svc.verifyInvitationToken(token);
  }

  @Post('invitations/accept')
  acceptInvite(@Body() body: { token: string; newPassword: string; dpdpConsent: boolean; isMinor?: boolean; guardianName?: string }) {
    return this.svc.acceptInvitation(body.token, body.newPassword, body.dpdpConsent, body.isMinor, body.guardianName);
  }

  @Post('recovery/request')
  requestRecovery(@Body() body: { institutionCode?: string; identifier: string; channel?: 'EMAIL' | 'SMS' }) {
    return this.svc.requestPasswordRecovery(body.institutionCode || 'PEC01', body.identifier || '', body.channel || 'EMAIL');
  }

  @Post('recovery/verify')
  verifyRecovery(@Body() body: { token: string }) {
    return this.svc.verifyRecoveryToken(body.token || '');
  }

  @Post('recovery/reset')
  completeRecovery(@Body() body: { token: string; newPassword: string; otpCode?: string }) {
    return this.svc.completePasswordRecovery(body);
  }

  @Get('google/config')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...SYSTEM_AUDIT_ROLES)
  getGoogleConfig(@Req() req: { user: JwtPayload }) {
    return this.svc.getGoogleConfig(req.user.institutionId);
  }

  @Put('google/config')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR)
  updateGoogleConfig(
    @Req() req: { user: JwtPayload },
    @Body() body: { enabled: boolean; allowedDomains: string[]; allowPersonalForParentsApplicants: boolean },
  ) {
    return this.svc.updateGoogleConfig(req.user.institutionId, req.user.sub, body);
  }

  @Get('google/links')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  listGoogleLinks(@Req() req: { user: JwtPayload }) {
    return this.svc.listGoogleLinks(req.user.institutionId, req.user.sub);
  }

  @Post('google/link')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  linkGoogle(
    @Req() req: { user: JwtPayload },
    @Body() body: { providerSubject: string; verifiedEmail: string; emailVerified: boolean },
  ) {
    return this.svc.linkGoogleAccount(req.user.institutionId, req.user.sub, body);
  }

  @Delete('google/link/:id')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  unlinkGoogle(@Req() req: { user: JwtPayload }, @Param('id') id: string) {
    return this.svc.unlinkGoogleAccount(req.user.institutionId, req.user.sub, id);
  }

  @Get('accessibility')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  getAccessibility(@Req() req: { user: JwtPayload }) {
    return this.svc.getAccessibility(req.user.institutionId, req.user.sub);
  }

  @Patch('accessibility')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...ALL_ROLES)
  updateAccessibility(@Req() req: { user: JwtPayload }, @Body() body: Record<string, unknown>) {
    return this.svc.updateAccessibility(req.user.institutionId, req.user.sub, body as Record<string, never>);
  }
}

@Controller('communications')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class CommunicationsController {
  constructor(private comms: CommunicationEngineService) {}

  @Get('inbox')
  @Roles(...ALL_ROLES)
  listInbox(
    @Req() req: { user: JwtPayload },
    @Query('category') category?: string,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('archived') archived?: string,
    @Query('q') q?: string,
  ) {
    return this.comms.listInbox(req.user.institutionId, req.user.sub, {
      category,
      unreadOnly: unreadOnly === 'true',
      archived: archived === 'true',
      q,
    });
  }

  @Patch('inbox/:id/read')
  @Roles(...ALL_ROLES)
  markRead(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { read?: boolean }) {
    return this.comms.markRead(req.user.institutionId, req.user.sub, id, body?.read ?? true);
  }

  @Patch('inbox/:id/archive')
  @Roles(...ALL_ROLES)
  archive(@Req() req: { user: JwtPayload }, @Param('id') id: string, @Body() body: { archived?: boolean }) {
    return this.comms.archiveNotification(req.user.institutionId, req.user.sub, id, body?.archived ?? true);
  }

  @Post('inbox/read-all')
  @Roles(...ALL_ROLES)
  readAll(@Req() req: { user: JwtPayload }) {
    return this.comms.markAllRead(req.user.institutionId, req.user.sub);
  }

  @Get('contacts')
  @Roles(...ALL_ROLES)
  getContacts(@Req() req: { user: JwtPayload }) {
    return this.comms.getContactProfile(req.user.institutionId, req.user.sub);
  }

  @Patch('contacts')
  @Roles(...ALL_ROLES)
  updateContacts(@Req() req: { user: JwtPayload }, @Body() body: Record<string, unknown>) {
    return this.comms.updateContactProfile(req.user.institutionId, req.user.sub, body as Record<string, never>);
  }

  @Post('dispatch')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL, Role.ADMISSION_OFFICER, Role.ACCOUNTS_MANAGER, Role.EXAM_CONTROLLER, Role.HOD)
  dispatchMessage(
    @Req() req: { user: JwtPayload },
    @Body()
    body: {
      userId: string;
      category: DispatchCategory;
      title: string;
      body: string;
      actionUrl?: string;
      priority?: DispatchPriority;
      idempotencyKey?: string;
      requestedChannels?: string[];
    },
  ) {
    return this.comms.dispatch({ ...body, institutionId: req.user.institutionId });
  }

  @Get('admin/overview')
  @Roles(...COMM_ADMIN_ROLES)
  adminOverview(@Req() req: { user: JwtPayload }) {
    return this.comms.getAdminOverview(req.user.institutionId);
  }

  @Put('admin/budget')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL)
  upsertBudget(
    @Req() req: { user: JwtPayload },
    @Body() body: { departmentCode?: string; monthlyLimitInr: number; channelPriority?: string[] },
  ) {
    return this.comms.upsertBudget(req.user.institutionId, req.user.sub, body);
  }

  @Post('admin/templates')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.PRINCIPAL)
  upsertTemplate(
    @Req() req: { user: JwtPayload },
    @Body() body: { code: string; category: string; channel: string; subject: string; bodyTemplate: string; providerTemplateId?: string },
  ) {
    return this.comms.upsertTemplate(req.user.institutionId, req.user.sub, body);
  }
}

@Controller('media-docs')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class MediaAndPdfController {
  constructor(private svc: MediaAndPdfService) {}

  @Post('upload-image')
  @Roles(...ALL_ROLES)
  @UseInterceptors(FileInterceptor('file', { storage: memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadImage(
    @Req() req: { user: JwtPayload },
    @UploadedFile() file: Express.Multer.File,
    @Body()
    body: {
      entityType: string;
      entityId: string;
      targetProvider?: string;
      altText?: string;
      description?: string;
      isDecorative?: string | boolean;
      language?: string;
      caption?: string;
      maxWidth?: string | number;
    },
  ) {
    return this.svc.uploadAndOptimizeImage(req.user.institutionId, req.user.sub, file, {
      entityType: body.entityType,
      entityId: body.entityId,
      targetProvider: body.targetProvider,
      altText: body.altText,
      description: body.description,
      isDecorative: body.isDecorative === true || body.isDecorative === 'true',
      language: body.language,
      caption: body.caption,
      maxWidth: body.maxWidth ? Number(body.maxWidth) : undefined,
    });
  }

  @Get('assets')
  @Roles(...ALL_ROLES)
  listAssets(@Req() req: { user: JwtPayload }, @Query('entityType') entityType?: string) {
    return this.svc.listAssets(req.user.institutionId, entityType);
  }

  @Get('assets/:id/file')
  @Roles(...ALL_ROLES)
  async streamAsset(
    @Req() req: { user: JwtPayload },
    @Param('id') id: string,
    @Query('variant') variant: string | undefined,
    @Res() res: Response,
  ) {
    const out = await this.svc.readAssetBytes(req.user.institutionId, id, variant === 'thumb' ? 'thumb' : 'webp');
    res.setHeader('Content-Type', out.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.send(out.buf);
  }

  @Get('storage-summary')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.IT_ADMINISTRATOR, Role.INTERNAL_AUDITOR, Role.PRINCIPAL, Role.MANAGEMENT_ADMIN)
  storageSummary(@Req() req: { user: JwtPayload }) {
    return this.svc.getStorageSummary(req.user.institutionId);
  }

  @Post('invoices/:invoiceId/generate-pdf')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.STUDENT, Role.PARENT, Role.PRINCIPAL)
  generateInvoicePdf(@Req() req: { user: JwtPayload }, @Param('invoiceId') invoiceId: string) {
    return this.svc.generateInvoicePdf(req.user.institutionId, req.user.sub, invoiceId);
  }

  @Get('invoices/:invoiceId/pdf')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.STUDENT, Role.PARENT, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  async downloadInvoicePdf(
    @Req() req: { user: JwtPayload },
    @Param('invoiceId') invoiceId: string,
    @Query('dlToken') dlToken: string | undefined,
    @Res() res: Response,
  ) {
    const out = await this.svc.downloadInvoicePdf(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, invoiceId, dlToken);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${out.fileName}"`);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Document-Sha256', out.checksumSha256);
    res.send(out.buffer);
  }

  @Get('invoices/:invoiceId/accessible-html')
  @Roles(Role.INSTITUTION_SUPER_ADMIN, Role.ACCOUNTS_MANAGER, Role.ACCOUNTS_STAFF, Role.STUDENT, Role.PARENT, Role.PRINCIPAL, Role.INTERNAL_AUDITOR)
  accessibleInvoice(@Req() req: { user: JwtPayload }, @Param('invoiceId') invoiceId: string) {
    return this.svc.getAccessibleInvoiceHtmlView(req.user.institutionId, req.user.sub, req.user.role as unknown as PrismaRole, invoiceId);
  }
}

@Controller('system')
@UseGuards(JwtCookieAuthGuard, RolesGuard)
export class SystemGovernanceController {
  constructor(private prisma: PrismaService) {}

  @Get('health-summary')
  @Roles(...SYSTEM_AUDIT_ROLES)
  async healthSummary(@Req() req: { user: JwtPayload }) {
    const instId = req.user.institutionId;
    return this.prisma.withTenant(instId, async (tx) => {
      const [usersCount, mfaCount, invitesCount, commLogsCount, pdfCount, mediaCount, recentAuditCount] = await Promise.all([
        tx.user.count({ where: { institutionId: instId, isActive: true } }),
        tx.user.count({ where: { institutionId: instId, mfaEnabled: true } }),
        tx.userInvitation.count({ where: { institutionId: instId } }),
        tx.communicationDeliveryLog.count({ where: { institutionId: instId } }),
        tx.pdfDocumentRecord.count({ where: { institutionId: instId } }),
        tx.mediaAsset.count({ where: { institutionId: instId } }),
        tx.auditLog.count({ where: { institutionId: instId } }),
      ]);
      return {
        version: APP_VERSION,
        apiStatus: 'HEALTHY',
        databaseEngine: 'PostgreSQL 16 (FORCE RLS Active)',
        laravelCompatibilityService: 'Scaffolded (services/laravel-api)',
        activeUsers: usersCount,
        mfaEnabledUsers: mfaCount,
        invitationsTotal: invitesCount,
        communicationLogsTotal: commLogsCount,
        privatePdfCount: pdfCount,
        webpMediaCount: mediaCount,
        auditEventsTotal: recentAuditCount,
        integrations: [
          { key: 'GOOGLE_OIDC', label: 'Google Sign-In / OIDC', status: process.env.GOOGLE_CLIENT_ID ? 'CONFIGURED' : 'MISSING_CREDENTIALS' },
          { key: 'CLOUDINARY', label: 'Cloudinary Image CDN', status: process.env.CLOUDINARY_CLOUD_NAME ? 'CONFIGURED' : 'LOCAL_VAULT_FALLBACK' },
          { key: 'SMTP_SES', label: 'Email SMTP / SES', status: process.env.SMTP_HOST ? 'CONFIGURED' : 'SANDBOX_QUEUE' },
          { key: 'DLT_SMS', label: 'DLT Enterprise SMS', status: process.env.SMS_API_KEY ? 'CONFIGURED' : 'SANDBOX_QUEUE' },
          { key: 'WHATSAPP_BIZ', label: 'WhatsApp Business API', status: process.env.WHATSAPP_API_TOKEN ? 'CONFIGURED' : 'SANDBOX_QUEUE' },
          { key: 'FCM_APNS', label: 'Mobile Push (FCM/APNs)', status: process.env.FCM_PROJECT_ID ? 'CONFIGURED' : 'SANDBOX_QUEUE' },
        ],
      };
    });
  }

  @Get('audit-explorer')
  @Roles(...SYSTEM_AUDIT_ROLES)
  async auditExplorer(
    @Req() req: { user: JwtPayload },
    @Query('action') action?: string,
    @Query('entity') entity?: string,
    @Query('actorId') actorId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
  ) {
    const instId = req.user.institutionId;
    const take = Math.min(200, Math.max(10, Number(limit || 75)));
    return this.prisma.withTenant(instId, async (tx) => {
      const items = await tx.auditLog.findMany({
        where: {
          institutionId: instId,
          ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
          ...(entity ? { entity: { contains: entity, mode: 'insensitive' } } : {}),
          ...(actorId ? { actorId } : {}),
          ...(from || to
            ? {
                createdAt: {
                  ...(from ? { gte: new Date(from) } : {}),
                  ...(to ? { lte: new Date(to) } : {}),
                },
              }
            : {}),
          ...(q
            ? {
                OR: [
                  { action: { contains: q, mode: 'insensitive' } },
                  { entity: { contains: q, mode: 'insensitive' } },
                  { entityId: { contains: q, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        take,
      });

      // Redact any accidental sensitive keys defensively before sending to UI
      return items.map((row) => {
        const meta = (row.metadata && typeof row.metadata === 'object' ? { ...(row.metadata as Record<string, unknown>) } : null);
        if (meta) {
          for (const k of Object.keys(meta)) {
            if (/password|token|otp|secret|hash/i.test(k)) meta[k] = '[REDACTED]';
          }
        }
        return { ...row, metadata: meta };
      });
    });
  }
}
