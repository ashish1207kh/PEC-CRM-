import { BadRequestException, ForbiddenException, HttpException, HttpStatus, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { authenticator } from 'otplib';
import { createHash, randomBytes } from 'node:crypto';
import { JwtPayload, Role as SharedRole, ROLE_PROFILES } from '@campusone/shared-types';
import { getAuthorizedApplications } from '@campusone/permissions';
import { AuthRepository } from './auth.repository';
import { ActivateDto, ConsentDto, CreateUserDto } from './dto/auth.dto';

@Injectable()
export class AuthService {
  private readonly loginFailures = new Map<string, { count: number; resetAt: number }>();
  private readonly passwordPolicy = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

  constructor(
    private repo: AuthRepository,
    private jwt: JwtService,
  ) {}

  private async issueTokens(
    user: { id: string; institutionId: string; email: string; fullName: string; role: Role; secondaryRoles: Role[]; mfaEnabled: boolean },
    activeRole: Role,
    sessionId: string,
    institutionCode: string,
    institutionName: string,
    explicitRoles?: Role[],
  ) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-min-32-chars!!';
    const payload: JwtPayload = {
      sub: user.id,
      institutionId: user.institutionId,
      role: activeRole as SharedRole,
      sessionId,
      email: user.email,
      fullName: user.fullName,
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: '15m' });
    const refreshToken = await this.jwt.signAsync(payload, { secret: refreshSecret, expiresIn: '7d' });
    const csrfToken = randomBytes(24).toString('hex');

    return {
      accessToken,
      refreshToken,
      csrfToken,
      user: {
        id: user.id,
        institutionId: user.institutionId,
        institutionCode,
        institutionName,
        email: user.email,
        fullName: user.fullName,
        role: activeRole,
        availableRoles: Array.from(new Set(explicitRoles ?? [user.role, ...user.secondaryRoles])),
        mfaEnabled: user.mfaEnabled,
      },
    };
  }

  async login(
    institutionCode: string,
    email: string,
    password: string,
    totpCode?: string,
    meta?: { ip?: string; ua?: string },
    expectedRole?: Role,
    rememberDevice = true,
  ) {
    const rateKey = `${institutionCode.trim().toUpperCase()}:${email.trim().toLowerCase()}:${meta?.ip || 'local'}`;
    const now = Date.now();
    const failRec = this.loginFailures.get(rateKey);
    if (failRec && failRec.resetAt > now && failRec.count >= 10) {
      throw new HttpException('Too many failed sign-in attempts. Please wait 60 seconds.', HttpStatus.TOO_MANY_REQUESTS);
    }

    const institution = await this.repo.findInstitutionByCode(institutionCode);
    if (!institution || !institution.isActive) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.repo.withTenant(institution.id, async (tx) => {
      const user = await this.repo.findUserByEmail(tx, institution.id, email);
      if (!user || !user.isActive) {
        this.loginFailures.set(rateKey, { count: (failRec && failRec.resetAt > now ? failRec.count : 0) + 1, resetAt: now + 60_000 });
        throw new UnauthorizedException('Invalid credentials or account not activated');
      }

      const valid = await argon2.verify(user.passwordHash, password);
      await tx.loginHistory.create({
        data: { institutionId: institution.id, userId: user.id, success: valid, ipAddress: meta?.ip, userAgent: meta?.ua },
      });
      if (!valid) {
        this.loginFailures.set(rateKey, { count: (failRec && failRec.resetAt > now ? failRec.count : 0) + 1, resetAt: now + 60_000 });
        throw new UnauthorizedException('Invalid credentials');
      }
      this.loginFailures.delete(rateKey);

      const activeDelegations = await tx.userRoleAssignment.findMany({
        where: {
          institutionId: institution.id,
          userId: user.id,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: { role: true },
      });
      const allowedRoles = new Set<Role>([
        user.role,
        ...user.secondaryRoles,
        ...activeDelegations.map((d) => d.role.code),
      ]);
      let activeRole = user.role;
      if (expectedRole) {
        if (!allowedRoles.has(expectedRole)) {
          await tx.auditLog.create({
            data: {
              institutionId: institution.id,
              actorId: user.id,
              action: 'PORTAL_ACCESS_DENIED',
              entity: 'User',
              entityId: user.id,
              metadata: { expectedRole, assignedRole: user.role },
            },
          });
          throw new ForbiddenException(`Your account cannot access the ${expectedRole} portal`);
        }
        activeRole = expectedRole;
      }

      if (user.mfaEnabled) {
        if (!totpCode) throw new UnauthorizedException('MFA_REQUIRED');
        const totpValid = Boolean(user.mfaSecret && authenticator.check(totpCode, user.mfaSecret));
        if (!totpValid) {
          // Check unused recovery codes
          const codes = await tx.mfaRecoveryCode.findMany({ where: { institutionId: institution.id, userId: user.id, usedAt: null } });
          let matchedCodeId: string | null = null;
          for (const rc of codes) {
            if (await argon2.verify(rc.codeHash, totpCode)) {
              matchedCodeId = rc.id;
              break;
            }
          }
          if (!matchedCodeId) throw new UnauthorizedException('Invalid TOTP or recovery code');
          await tx.mfaRecoveryCode.update({ where: { id: matchedCodeId }, data: { usedAt: new Date() } });
        }
      }

      const ttlMs = rememberDevice ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
      const session = await tx.session.create({
        data: {
          institutionId: institution.id,
          userId: user.id,
          refreshTokenHash: 'pending',
          ipAddress: meta?.ip,
          userAgent: meta?.ua,
          expiresAt: new Date(Date.now() + ttlMs),
        },
      });

      const issued = await this.issueTokens(user, activeRole, session.id, institution.code, institution.name, Array.from(allowedRoles));
      await tx.session.update({
        where: { id: session.id },
        data: { refreshTokenHash: await argon2.hash(issued.refreshToken, { type: argon2.argon2id }) },
      });
      await tx.auditLog.create({
        data: { institutionId: institution.id, actorId: user.id, action: 'LOGIN', entity: 'Session', entityId: session.id },
      });
      return issued;
    });
  }

  async activateAccount(dto: ActivateDto) {
    if (!dto.dpdpConsent) throw new BadRequestException('DPDP privacy consent is required to activate account');
    if (!this.passwordPolicy.test(dto.newPassword || '')) {
      throw new BadRequestException('Password must be 8+ characters with uppercase, lowercase, and a number');
    }
    const institution = await this.repo.findInstitutionByCode(dto.institutionCode);
    if (!institution) throw new NotFoundException('Institution not found');

    const newHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    return this.repo.withTenant(institution.id, async (tx) => {
      const user = await this.repo.findUserByEmail(tx, institution.id, dto.email);
      const tokenHash = createHash('sha256').update(dto.activationToken).digest('hex');
      const isValidHashedInvite =
        user?.activationToken?.startsWith('invite:') &&
        Number(user.activationToken.split(':')[1]) > Date.now() &&
        user.activationToken.split(':')[2] === tokenHash;
      if (
        !user ||
        user.isActive ||
        !user.activationToken ||
        (user.activationToken.startsWith('invite:') ? !isValidHashedInvite : user.activationToken !== dto.activationToken)
      ) {
        throw new BadRequestException('Invalid or expired activation token');
      }
      const claimed = await tx.user.updateMany({
        where: { id: user.id, isActive: false, activationToken: user.activationToken },
        data: { passwordHash: newHash, isActive: true, activationToken: null },
      });
      if (!claimed.count) {
        throw new BadRequestException('Invitation already used');
      }
      await this.repo.createConsent(tx, {
        institutionId: institution.id,
        userId: user.id,
        purpose: 'ACADEMIC_AND_CAMPUS_OPERATIONS',
        granted: true,
        isMinor: Boolean(dto.isMinor),
        guardianName: dto.guardianName,
      });
      await tx.auditLog.create({
        data: { institutionId: institution.id, actorId: user.id, action: 'ACCOUNT_ACTIVATED', entity: 'User', entityId: user.id },
      });
      return { activated: true };
    });
  }

  async requestPasswordReset(institutionCode: string, email: string, reason = '') {
    const institution = await this.repo.findInstitutionByCode(institutionCode);
    if (!institution) throw new NotFoundException('Institution not found');
    return this.repo.withTenant(institution.id, async (tx) => {
      const req = await this.repo.createResetRequest(tx, institution.id, email, reason);
      await tx.auditLog.create({
        data: { institutionId: institution.id, action: 'PASSWORD_RESET_REQUESTED', entity: 'PasswordResetRequest', entityId: req.id, metadata: { email } },
      });
      return { requested: true, id: req.id };
    });
  }

  async changePassword(institutionId: string, userId: string, currentPassword: string, newPassword: string) {
    if (!this.passwordPolicy.test(newPassword || '')) {
      throw new BadRequestException('New password must be 8+ characters with uppercase, lowercase, and a number');
    }
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, userId);
      if (!user || !(await argon2.verify(user.passwordHash, currentPassword))) {
        throw new BadRequestException('Current password is incorrect');
      }
      const newHash = await argon2.hash(newPassword, { type: argon2.argon2id });
      await tx.user.update({ where: { id: userId }, data: { passwordHash: newHash } });
      await tx.auditLog.create({
        data: { institutionId, actorId: userId, action: 'PASSWORD_CHANGED', entity: 'User', entityId: userId },
      });
      return { changed: true };
    });
  }

  async switchRole(institutionId: string, userId: string, sessionId: string, targetRole: Role) {
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, userId);
      if (!user) throw new NotFoundException('User not found');
      const activeDelegations = await tx.userRoleAssignment.findMany({
        where: {
          institutionId,
          userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: { role: true },
      });
      const allowed = new Set<Role>([user.role, ...user.secondaryRoles, ...activeDelegations.map((d) => d.role.code)]);
      if (!allowed.has(targetRole)) {
        throw new ForbiddenException('Role switch denied: role not assigned to this user');
      }
      const inst = await tx.institution.findUniqueOrThrow({ where: { id: institutionId } });
      const issued = await this.issueTokens(user, targetRole, sessionId, inst.code, inst.name, Array.from(allowed));
      await tx.auditLog.create({
        data: { institutionId, actorId: userId, action: 'ROLE_SWITCH', entity: 'Session', entityId: sessionId, metadata: { targetRole } },
      });
      return issued;
    });
  }

  async refresh(refreshToken: string) {
    const refreshSecret = process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-min-32-chars!!';
    let decoded: JwtPayload;
    try {
      decoded = await this.jwt.verifyAsync<JwtPayload>(refreshToken, { secret: refreshSecret });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }

    return this.repo.withTenant(decoded.institutionId, async (tx) => {
      const session = await tx.session.findUnique({ where: { id: decoded.sessionId } });
      if (!session || session.revokedAt || session.expiresAt < new Date()) {
        throw new UnauthorizedException('Session expired or revoked');
      }
      if (!(await argon2.verify(session.refreshTokenHash, refreshToken))) {
        throw new UnauthorizedException('Refresh token reuse detected');
      }
      const user = await this.repo.findUserById(tx, decoded.sub);
      if (!user || !user.isActive) throw new UnauthorizedException('Account inactive');

      const inst = await tx.institution.findUniqueOrThrow({ where: { id: user.institutionId } });
      const issued = await this.issueTokens(user, decoded.role as Role, session.id, inst.code, inst.name);
      await tx.session.update({
        where: { id: session.id },
        data: { refreshTokenHash: await argon2.hash(issued.refreshToken, { type: argon2.argon2id }) },
      });
      return issued;
    });
  }

  logout(institutionId: string, sessionId: string) {
    return this.repo.withTenant(institutionId, (tx) =>
      tx.session.updateMany({ where: { id: sessionId }, data: { revokedAt: new Date() } }),
    );
  }

  async revokeSession(institutionId: string, userId: string, targetSessionId: string) {
    return this.repo.withTenant(institutionId, (tx) =>
      tx.session.updateMany({ where: { id: targetSessionId, userId }, data: { revokedAt: new Date() } }),
    );
  }

  async setupMfa(institutionId: string, userId: string, email: string) {
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(email, 'CampusOne', secret);
    await this.repo.withTenant(institutionId, (tx) =>
      tx.user.update({ where: { id: userId }, data: { mfaSecret: secret } }),
    );
    return { secret, otpauthUrl };
  }

  async verifyAndEnableMfa(institutionId: string, userId: string, code: string) {
    const plainCodes: string[] = [];
    for (let i = 0; i < 6; i++) {
      plainCodes.push(`PEC-${randomBytes(3).toString('hex').toUpperCase()}`);
    }
    const hashedCodes = await Promise.all(
      plainCodes.map((raw) => argon2.hash(raw, { type: argon2.argon2id })),
    );

    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, userId);
      if (!user?.mfaSecret || !authenticator.check(code, user.mfaSecret)) {
        throw new BadRequestException('Invalid TOTP code');
      }
      await tx.user.update({ where: { id: userId }, data: { mfaEnabled: true } });
      await tx.mfaRecoveryCode.deleteMany({ where: { institutionId, userId } });

      await tx.mfaRecoveryCode.createMany({
        data: hashedCodes.map((codeHash) => ({ institutionId, userId, codeHash })),
      });
      await tx.auditLog.create({
        data: { institutionId, actorId: userId, action: 'MFA_ENABLED', entity: 'User', entityId: userId },
      });
      return { mfaEnabled: true, recoveryCodes: plainCodes };
    });
  }

  async getMeProfile(institutionId: string, userId: string, activeRole: string, sessionId: string) {
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, userId);
      if (!user) throw new NotFoundException('User not found');
      const now = new Date();
      const [activeDelegations, customBindings, inst] = await Promise.all([
        tx.userRoleAssignment.findMany({
          where: {
            institutionId,
            userId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          include: { role: true },
        }),
        tx.customRoleBinding.findMany({
          where: {
            institutionId,
            userId,
            revokedAt: null,
            AND: [
              { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
              { OR: [{ validTo: null }, { validTo: { gt: now } }] },
            ],
            customRole: { status: 'ACTIVE' },
          },
          include: { customRole: { select: { id: true, code: true, name: true, workspaceTemplate: true, landingRoute: true } } },
        }),
        tx.institution.findUnique({ where: { id: institutionId }, select: { policyRevision: true, code: true, name: true } }),
      ]);
      return {
        sub: user.id,
        institutionId: user.institutionId,
        institutionCode: inst?.code,
        institutionName: inst?.name,
        email: user.email,
        fullName: user.fullName,
        role: activeRole,
        availableRoles: Array.from(new Set([user.role, ...user.secondaryRoles, ...activeDelegations.map((d) => d.role.code)])),
        customRoles: customBindings.map((b) => ({
          id: b.customRole.id,
          code: b.customRole.code,
          name: b.customRole.name,
          landingRoute: b.customRole.landingRoute,
          scopeType: b.scopeType,
          scopeTargetId: b.scopeTargetId,
          scopeLabel: b.scopeLabel,
        })),
        policyRevision: inst?.policyRevision ?? 1,
        mfaEnabled: user.mfaEnabled,
        sessionId,
      };
    });
  }

  async getMyAccessSummary(institutionId: string, userId: string, activeRole: Role) {
    return this.repo.withTenant(institutionId, async (tx) => {
      const now = new Date();
      const user = await this.repo.findUserById(tx, userId);
      const roleDef = await tx.roleDefinition.findUnique({
        where: { institutionId_code: { institutionId, code: activeRole } },
        include: { rolePermissions: { include: { permission: true } } },
      });
      const [scopes, assignments, customBindings, inst] = await Promise.all([
        tx.userScopeAssignment.findMany({ where: { institutionId, userId } }),
        tx.userRoleAssignment.findMany({
          where: {
            institutionId,
            userId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          include: { role: true },
        }),
        tx.customRoleBinding.findMany({
          where: {
            institutionId,
            userId,
            revokedAt: null,
            AND: [
              { OR: [{ validFrom: null }, { validFrom: { lte: now } }] },
              { OR: [{ validTo: null }, { validTo: { gt: now } }] },
            ],
            customRole: { status: 'ACTIVE' },
          },
          include: { customRole: true },
        }),
        tx.institution.findUnique({ where: { id: institutionId }, select: { policyRevision: true } }),
      ]);
      const availableRoles = user
        ? Array.from(new Set([user.role, ...user.secondaryRoles, ...assignments.map((d) => d.role.code)]))
        : [activeRole];
      const perms = (roleDef?.rolePermissions ?? []).map((rp) => ({
        module: rp.permission.moduleKey,
        action: rp.permission.action,
        scope: rp.scope,
      }));
      const profile = ROLE_PROFILES[activeRole as unknown as SharedRole];
      return {
        activeRole,
        availableRoles,
        customRoles: customBindings.map((b) => ({
          id: b.customRole.id,
          code: b.customRole.code,
          name: b.customRole.name,
          landingRoute: b.customRole.landingRoute,
          scopeType: b.scopeType,
          scopeLabel: b.scopeLabel,
        })),
        policyRevision: inst?.policyRevision ?? 1,
        roleTitle: roleDef?.name ?? activeRole,
        description: roleDef?.description ?? '',
        isPrivileged: roleDef?.isPrivileged ?? false,
        profile,
        split: {
          view: perms.filter((p) => ['VIEW', 'EXPORT', 'AUDIT'].includes(p.action)),
          edit: perms.filter((p) => ['CREATE', 'EDIT', 'EDIT_DRAFT', 'SUBMIT'].includes(p.action)),
          approveConfig: perms.filter((p) => ['APPROVE', 'REJECT', 'PUBLISH', 'ASSIGN', 'CONFIGURE', 'REOPEN_APPROVED', 'EDIT_APPROVED', 'DELETE'].includes(p.action)),
        },
        permissions: perms,
        assignedScopes: scopes,
        scopes: scopes.map((s) => ({ roleCode: s.roleCode, scope: s.scope, targetId: s.targetId, label: s.label })),
        delegations: assignments.filter((a) => a.isDelegated).map((a) => ({
          roleCode: a.role.code,
          reason: a.reason,
          expiresAt: a.expiresAt,
        })),
      };
    });
  }

  getSessions(institutionId: string, userId: string) {
    return this.repo.withTenant(institutionId, (tx) =>
      tx.session.findMany({
        where: { institutionId, userId, revokedAt: null },
        select: { id: true, ipAddress: true, userAgent: true, createdAt: true, expiresAt: true },
        orderBy: { createdAt: 'desc' },
      }),
    );
  }

  getLoginHistory(institutionId: string, userId: string) {
    return this.repo.withTenant(institutionId, (tx) =>
      tx.loginHistory.findMany({ where: { institutionId, userId }, orderBy: { createdAt: 'desc' }, take: 20 }),
    );
  }

  listUsers(institutionId: string) {
    return this.repo.withTenant(institutionId, (tx) => this.repo.listUsers(tx, institutionId));
  }

  listResetRequests(institutionId: string) {
    return this.repo.withTenant(institutionId, (tx) => this.repo.listResetRequests(tx, institutionId));
  }

  async adminResetPassword(institutionId: string, actorId: string, targetUserId: string, newPassword: string) {
    if (!this.passwordPolicy.test(newPassword || '')) {
      throw new BadRequestException('Password must be 8+ characters with uppercase, lowercase, and a number');
    }
    const hash = await argon2.hash(newPassword, { type: argon2.argon2id });
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, targetUserId);
      if (!user) throw new NotFoundException('User not found');
      await tx.user.update({ where: { id: targetUserId }, data: { passwordHash: hash, isActive: true } });
      await tx.passwordResetRequest.updateMany({
        where: { institutionId, email: user.email, status: 'PENDING' },
        data: { status: 'RESOLVED', resolvedBy: actorId, resolvedAt: new Date() },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'ADMIN_PASSWORD_RESET', entity: 'User', entityId: targetUserId },
      });
      return { reset: true };
    });
  }

  async setUserActiveStatus(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    targetUserId: string,
    isActive: boolean,
  ) {
    if (actorId === targetUserId && !isActive) {
      throw new ForbiddenException('You cannot deactivate your own account');
    }
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await this.repo.findUserById(tx, targetUserId);
      if (!user) throw new NotFoundException('User not found');
      if (actorRole === Role.IT_ADMINISTRATOR && ([Role.PLATFORM_OWNER, Role.INSTITUTION_SUPER_ADMIN, Role.PRINCIPAL] as Role[]).includes(user.role)) {
        throw new ForbiddenException('IT Administrator cannot modify executive user status');
      }
      const updated = await tx.user.update({
        where: { id: targetUserId },
        data: { isActive },
        select: { id: true, email: true, fullName: true, role: true, isActive: true },
      });
      if (!isActive) {
        await tx.session.updateMany({ where: { institutionId, userId: targetUserId, revokedAt: null }, data: { revokedAt: new Date() } });
      }
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: isActive ? 'USER_REACTIVATED' : 'USER_DEACTIVATED',
          entity: 'User',
          entityId: targetUserId,
        },
      });
      return updated;
    });
  }

  async createUser(institutionId: string, actorId: string, dto: CreateUserDto) {
    const hash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const activationToken = `ACT-${randomBytes(4).toString('hex').toUpperCase()}`;
    return this.repo.withTenant(institutionId, async (tx) => {
      const user = await tx.user.create({
        data: {
          institutionId,
          email: dto.email,
          fullName: dto.fullName,
          role: dto.role,
          secondaryRoles: dto.secondaryRoles ?? [],
          passwordHash: hash,
          isActive: false,
          activationToken,
        },
        select: { id: true, email: true, fullName: true, role: true, secondaryRoles: true, isActive: true, activationToken: true },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'USER_CREATE', entity: 'User', entityId: user.id, metadata: { role: dto.role } },
      });
      return user;
    });
  }

  listConsents(institutionId: string, userId: string) {
    return this.repo.withTenant(institutionId, (tx) => this.repo.listConsents(tx, institutionId, userId));
  }

  recordConsent(institutionId: string, userId: string, dto: ConsentDto) {
    return this.repo.withTenant(institutionId, (tx) =>
      this.repo.createConsent(tx, {
        institutionId,
        userId,
        purpose: dto.purpose,
        granted: dto.granted,
        isMinor: Boolean(dto.isMinor),
        guardianName: dto.guardianName,
      }),
    );
  }

  listInstitutions() {
    return this.repo.listInstitutions();
  }

  listModules(institutionId: string) {
    return this.repo.withTenant(institutionId, (tx) => this.repo.listModuleFlags(tx, institutionId));
  }

  async getAuthorizedApplicationsForUser(institutionId: string, userId: string, activeRole: Role) {
    const [avail, entitlements] = await this.repo.withTenant(institutionId, async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true, secondaryRoles: true } });
      const assignments = await tx.userRoleAssignment.findMany({
        where: {
          institutionId,
          userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
        include: { role: true },
      });
      const ent = await tx.tenantEntitlement.findMany({
        where: { institutionId, enabled: true },
        select: { moduleKey: true },
      });
      const roles = user
        ? Array.from(new Set([user.role, ...user.secondaryRoles, ...assignments.map((a) => a.role.code)]))
        : [activeRole];
      return [roles, ent.map((e) => e.moduleKey)] as const;
    });
    return getAuthorizedApplications(
      activeRole as unknown as SharedRole,
      avail as unknown as SharedRole[],
      entitlements.length > 0 ? entitlements : undefined,
    );
  }

  async createBetaDemoSession(institutionCode: string, role: Role, meta?: { ip?: string; ua?: string }) {
    const code = (institutionCode || '').trim().toUpperCase();
    const institution = await this.repo.findInstitutionByCode(code);
    if (!institution || !institution.isActive) {
      throw new NotFoundException('Beta institution not found');
    }
    if (!institution.isDemo) {
      throw new ForbiddenException('Sandbox demo login is restricted strictly to fictional demo colleges (DEMO01, LAKE02, HORZ03)');
    }
    if (role === Role.PLATFORM_OWNER) {
      throw new ForbiddenException('Platform Administration testing requires explicit credential verification');
    }

    return this.repo.withTenant(institution.id, async (tx) => {
      const user = await tx.user.findFirst({
        where: { institutionId: institution.id, role, isActive: true },
      });
      if (!user) throw new NotFoundException(`No sandbox demo account seeded for role ${role}`);
      const session = await tx.session.create({
        data: {
          institutionId: institution.id,
          userId: user.id,
          refreshTokenHash: 'pending',
          ipAddress: meta?.ip,
          userAgent: meta?.ua,
          expiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000),
        },
      });
      const issued = await this.issueTokens(user, role, session.id, institution.code, institution.name, [role]);
      await tx.session.update({
        where: { id: session.id },
        data: { refreshTokenHash: await argon2.hash(issued.refreshToken, { type: argon2.argon2id }) },
      });
      await tx.auditLog.create({
        data: { institutionId: institution.id, actorId: user.id, action: 'BETA_SANDBOX_LOGIN', entity: 'Session', entityId: session.id, metadata: { role, code } },
      });
      return issued;
    });
  }

  toggleModule(institutionId: string, actorId: string, moduleKey: string, enabled: boolean) {
    return this.repo.withTenant(institutionId, async (tx) => {
      const flag = await this.repo.upsertModuleFlag(tx, institutionId, moduleKey, enabled);
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'MODULE_FLAG_UPDATE', entity: 'ModuleFlag', entityId: flag.id, metadata: { moduleKey, enabled } },
      });
      return flag;
    });
  }
}
