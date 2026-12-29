import { Body, Controller, Get, Optional, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { Request, Response } from 'express';
import { JwtPayload, Role as SharedRole } from '@campusone/shared-types';
import { JwtCookieAuthGuard } from '../common/guards/auth.guard';
import { Roles, RolesGuard } from '../common/guards/roles.guard';
import { RedisService } from '../common/redis/redis.service';
import { AuthService } from './auth.service';
import {
  ActivateDto,
  AdminResetPasswordDto,
  ChangePasswordDto,
  ConsentDto,
  CreateUserDto,
  ForgotPasswordDto,
  LoginDto,
  MfaVerifyDto,
  SwitchRoleDto,
  ToggleModuleDto,
} from './dto/auth.dto';

@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    @Optional() private redis?: RedisService,
  ) {}

  private setCookies(res: Response, accessToken: string, refreshToken: string, csrfToken: string, rememberDevice = true) {
    const prod = process.env.NODE_ENV === 'production';
    const sessionMs = rememberDevice ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
    res.cookie('access_token', accessToken, { httpOnly: true, sameSite: 'lax', secure: prod, path: '/', maxAge: 15 * 60 * 1000 });
    res.cookie('refresh_token', refreshToken, { httpOnly: true, sameSite: 'lax', secure: prod, path: '/api/v1/auth/refresh', maxAge: sessionMs });
    res.cookie('csrf_token', csrfToken, { httpOnly: false, sameSite: 'lax', secure: prod, path: '/', maxAge: sessionMs });
  }

  @Post('login')
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const remember = dto.rememberDevice ?? true;
    const result = await this.auth.login(
      dto.institutionCode,
      dto.email,
      dto.password,
      dto.totpCode,
      { ip: req.ip, ua: req.headers['user-agent'] },
      dto.expectedRole,
      remember,
    );
    this.setCookies(res, result.accessToken, result.refreshToken, result.csrfToken, remember);
    const isMobileClient = req.headers['x-client-type'] === 'mobile';
    return {
      user: result.user,
      csrfToken: result.csrfToken,
      accessToken: result.accessToken,
      ...(isMobileClient ? { refreshToken: result.refreshToken } : {}),
    };
  }

  @Post('activate')
  activate(@Body() dto: ActivateDto) {
    return this.auth.activateAccount(dto);
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.requestPasswordReset(dto.institutionCode, dto.email, dto.reason);
  }

  @Post('refresh')
  async refresh(@Req() req: Request, @Body() body: { refreshToken?: string } | undefined, @Res({ passthrough: true }) res: Response) {
    const token = (req.cookies?.refresh_token as string) || body?.refreshToken || '';
    const result = await this.auth.refresh(token);
    this.setCookies(res, result.accessToken, result.refreshToken, result.csrfToken);
    const isMobileClient = req.headers['x-client-type'] === 'mobile';
    return {
      ok: true,
      csrfToken: result.csrfToken,
      ...(isMobileClient ? { accessToken: result.accessToken, refreshToken: result.refreshToken } : {}),
    };
  }

  @Post('switch-role')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  async switchRole(
    @Req() req: Request & { user: JwtPayload },
    @Body() dto: SwitchRoleDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.switchRole(req.user.institutionId, req.user.sub, req.user.sessionId, dto.targetRole);
    this.setCookies(res, result.accessToken, result.refreshToken, result.csrfToken);
    if (req.headers['x-client-type'] === 'mobile' && !req.cookies?.access_token && req.headers.authorization?.startsWith('Bearer ')) {
      return { user: result.user, accessToken: result.accessToken, refreshToken: result.refreshToken };
    }
    return { user: result.user };
  }

  @Post('change-password')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  changePassword(@Req() req: Request & { user: JwtPayload }, @Body() dto: ChangePasswordDto) {
    return this.auth.changePassword(req.user.institutionId, req.user.sub, dto.currentPassword, dto.newPassword);
  }

  @Post('logout')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  async logout(@Req() req: Request & { user: JwtPayload }, @Res({ passthrough: true }) res: Response) {
    await this.auth.logout(req.user.institutionId, req.user.sessionId);
    res.clearCookie('access_token', { path: '/' });
    res.clearCookie('refresh_token', { path: '/api/v1/auth/refresh' });
    res.clearCookie('csrf_token', { path: '/' });
    return { ok: true };
  }

  @Get('me')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  me(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getMeProfile(req.user.institutionId, req.user.sub, req.user.role, req.user.sessionId);
  }

  @Get('applications')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  applications(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getAuthorizedApplicationsForUser(req.user.institutionId, req.user.sub, req.user.role as never);
  }

  @Post('beta-session')
  async betaSession(
    @Body() body: { institutionCode: string; role?: SharedRole },
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.createBetaDemoSession(
      body.institutionCode,
      (body.role || SharedRole.INSTITUTION_SUPER_ADMIN) as never,
      { ip: req.ip, ua: req.headers['user-agent'] },
    );
    this.setCookies(res, result.accessToken, result.refreshToken, result.csrfToken, false);
    return { user: result.user, csrfToken: result.csrfToken };
  }

  @Get('my-access')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  myAccess(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getMyAccessSummary(req.user.institutionId, req.user.sub, req.user.role as never);
  }

  @Post('mfa/setup')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  setupMfa(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.setupMfa(req.user.institutionId, req.user.sub, req.user.email);
  }

  @Post('mfa/verify')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  verifyMfa(@Req() req: Request & { user: JwtPayload }, @Body() dto: MfaVerifyDto) {
    return this.auth.verifyAndEnableMfa(req.user.institutionId, req.user.sub, dto.code);
  }

  @Get('sessions')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  sessions(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getSessions(req.user.institutionId, req.user.sub);
  }

  @Post('sessions/:id/revoke')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  revokeSession(@Req() req: Request & { user: JwtPayload }, @Param('id') id: string) {
    return this.auth.revokeSession(req.user.institutionId, req.user.sub, id);
  }

  @Get('login-history')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  loginHistory(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.getLoginHistory(req.user.institutionId, req.user.sub);
  }

  @Get('users')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN, SharedRole.ADMIN_OFFICER, SharedRole.PRINCIPAL, SharedRole.INTERNAL_AUDITOR)
  listUsers(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.listUsers(req.user.institutionId);
  }

  @Post('users')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN)
  createUser(@Req() req: Request & { user: JwtPayload }, @Body() dto: CreateUserDto) {
    return this.auth.createUser(req.user.institutionId, req.user.sub, dto);
  }

  @Get('reset-requests')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN, SharedRole.IT_ADMINISTRATOR)
  listResetRequests(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.listResetRequests(req.user.institutionId);
  }

  @Post('users/:id/reset-password')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN, SharedRole.IT_ADMINISTRATOR)
  resetPassword(
    @Req() req: Request & { user: JwtPayload },
    @Param('id') id: string,
    @Body() dto: AdminResetPasswordDto,
  ) {
    return this.auth.adminResetPassword(req.user.institutionId, req.user.sub, id, dto.newPassword);
  }

  @Patch('users/:id/status')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN, SharedRole.IT_ADMINISTRATOR)
  setUserStatus(
    @Req() req: Request & { user: JwtPayload },
    @Param('id') id: string,
    @Body() body: { isActive: boolean },
  ) {
    return this.auth.setUserActiveStatus(req.user.institutionId, req.user.sub, req.user.role as never, id, Boolean(body.isActive));
  }

  @Get('privacy/consents')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  listConsents(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.listConsents(req.user.institutionId, req.user.sub);
  }

  @Post('privacy/consents')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(...Object.values(SharedRole))
  recordConsent(@Req() req: Request & { user: JwtPayload }, @Body() dto: ConsentDto) {
    return this.auth.recordConsent(req.user.institutionId, req.user.sub, dto);
  }

  @Get('super-admin/institutions')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER)
  listInstitutions() {
    return this.auth.listInstitutions();
  }

  @Get('super-admin/modules')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN)
  listModules(@Req() req: Request & { user: JwtPayload }) {
    return this.auth.listModules(req.user.institutionId);
  }

  @Post('super-admin/modules')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.INSTITUTION_SUPER_ADMIN)
  toggleModule(@Req() req: Request & { user: JwtPayload }, @Body() dto: ToggleModuleDto) {
    return this.auth.toggleModule(req.user.institutionId, req.user.sub, dto.moduleKey, dto.enabled);
  }

  @Get('platform/telemetry')
  @UseGuards(JwtCookieAuthGuard, RolesGuard)
  @Roles(SharedRole.PLATFORM_OWNER, SharedRole.IT_ADMINISTRATOR, SharedRole.INSTITUTION_SUPER_ADMIN)
  async platformTelemetry() {
    const redisStatus = this.redis ? await this.redis.ping() : 'not_configured';
    return {
      status: 'HEALTHY',
      uptimeSeconds: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      nodeVersion: process.version,
      services: {
        postgresql: 'ONLINE',
        redis: redisStatus === 'ok' ? 'ONLINE' : redisStatus.toUpperCase(),
        storageVault: process.env.STORAGE_VAULT_DIR ? 'CONFIGURED' : 'LOCAL_DEFAULT',
        aiEngine: process.env.CAMPUS_SHEET_ENDPOINT || process.env.AI_ENGINE_URL ? 'CONFIGURED' : 'LOCAL_DEFAULT',
      },
    };
  }
}
