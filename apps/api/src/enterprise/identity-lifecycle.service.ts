import { BadRequestException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { AccessScope, Prisma, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CommunicationEngineService } from './communication-engine.service';

const PWD_RULE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,128}$/;

function sha256(val: string): string {
  return createHash('sha256').update(val).digest('hex');
}

function maskEmail(email: string): string {
  const [u, d] = email.split('@');
  if (!d) return '***';
  return `${u.slice(0, 2)}***@${d}`;
}

@Injectable()
export class IdentityLifecycleService {
  constructor(
    private prisma: PrismaService,
    private comms: CommunicationEngineService,
  ) {}

  // ---------------- PHASE 04: FIRST-TIME ONBOARDING ----------------
  async getOnboarding(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const [user, progress, contact] = await Promise.all([
        tx.user.findUnique({ where: { id: userId }, select: { id: true, fullName: true, email: true, role: true, secondaryRoles: true, mfaEnabled: true } }),
        tx.onboardingProgress.findUnique({ where: { institutionId_userId: { institutionId, userId } } }),
        tx.userContactProfile.findUnique({ where: { institutionId_userId: { institutionId, userId } } }),
      ]);
      if (!user) throw new NotFoundException('User not found');

      const record =
        progress ??
        (await tx.onboardingProgress.create({
          data: { institutionId, userId, onboardingVersion: '2.0', currentStep: 1, completedSteps: [] },
        }));

      return { user, progress: record, contact };
    });
  }

  async updateOnboarding(
    institutionId: string,
    userId: string,
    dto: { currentStep?: number; completedSteps?: string[]; profileData?: Record<string, unknown>; complete?: boolean; skip?: boolean },
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const step = Math.min(7, Math.max(1, dto.currentStep ?? 1));
      const row = await tx.onboardingProgress.upsert({
        where: { institutionId_userId: { institutionId, userId } },
        update: {
          currentStep: step,
          ...(dto.completedSteps ? { completedSteps: dto.completedSteps } : {}),
          ...(dto.profileData ? { profileData: dto.profileData as Prisma.InputJsonValue } : {}),
          ...(dto.complete ? { completedAt: new Date() } : {}),
          ...(dto.skip ? { skippedAt: new Date() } : {}),
        },
        create: {
          institutionId,
          userId,
          onboardingVersion: '2.0',
          currentStep: step,
          completedSteps: dto.completedSteps ?? [],
          profileData: (dto.profileData ?? {}) as Prisma.InputJsonValue,
          completedAt: dto.complete ? new Date() : null,
          skippedAt: dto.skip ? new Date() : null,
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: userId,
          action: dto.complete ? 'ONBOARDING_COMPLETED' : dto.skip ? 'ONBOARDING_SKIPPED' : 'ONBOARDING_PROGRESS_SAVED',
          entity: 'OnboardingProgress',
          entityId: row.id,
          metadata: { currentStep: row.currentStep, stepsDone: row.completedSteps.length },
        },
      });
      return row;
    });
  }

  // ---------------- PHASE 05: CENTRALIZED USER INVITATIONS ----------------
  async listInvitations(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const rows = await tx.userInvitation.findMany({
        where: { institutionId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        select: {
          id: true,
          fullName: true,
          email: true,
          countryCode: true,
          mobileNumber: true,
          departmentCode: true,
          designation: true,
          assignedRoles: true,
          accessScope: true,
          deliveryChannel: true,
          status: true,
          expiresAt: true,
          sentAt: true,
          openedAt: true,
          activatedAt: true,
          revokedAt: true,
          createdAt: true,
        },
      });
      return rows;
    });
  }

  async createInvitation(
    institutionId: string,
    actorId: string,
    actorRole: Role,
    dto: {
      fullName: string;
      email: string;
      countryCode?: string;
      mobileNumber?: string;
      whatsappNumber?: string;
      departmentCode?: string;
      designation?: string;
      assignedRoles: Role[];
      accessScope?: AccessScope;
      expiryDays?: number;
      deliveryChannel?: string;
      personalMessage?: string;
    },
  ) {
    if (!dto.assignedRoles?.length) throw new BadRequestException('Select at least one role');
    if (dto.assignedRoles.includes(Role.PLATFORM_OWNER) && actorRole !== Role.PLATFORM_OWNER) {
      throw new ForbiddenException('Only Platform Owner can invite another Platform Owner');
    }

    const email = dto.email.trim().toLowerCase();
    const rawToken = randomBytes(24).toString('base64url');
    const tokenHash = sha256(rawToken);
    const expiryDays = Math.min(30, Math.max(1, dto.expiryDays ?? 7));
    const expiresAt = new Date(Date.now() + expiryDays * 24 * 60 * 60 * 1000);
    const channel = dto.deliveryChannel || 'LINK';

    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      // Revoke prior active invitations for the same email to avoid stale tokens
      await tx.userInvitation.updateMany({
        where: { institutionId, email, status: { in: ['CREATED', 'SENT', 'DELIVERED', 'OPENED', 'VERIFIED'] } },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });

      const invite = await tx.userInvitation.create({
        data: {
          institutionId,
          invitedById: actorId,
          fullName: dto.fullName.trim(),
          email,
          countryCode: dto.countryCode || '+91',
          mobileNumber: dto.mobileNumber?.trim() || null,
          whatsappNumber: dto.whatsappNumber?.trim() || null,
          departmentCode: dto.departmentCode?.trim() || null,
          designation: dto.designation?.trim() || null,
          assignedRoles: dto.assignedRoles,
          accessScope: dto.accessScope ?? AccessScope.INDIVIDUAL,
          tokenHash,
          deliveryChannel: channel,
          status: channel === 'LINK' ? 'CREATED' : 'SENT',
          personalMessage: dto.personalMessage?.trim() || null,
          expiresAt,
          sentAt: channel === 'LINK' ? null : new Date(),
        },
      });

      // Pre-create inactive user placeholder if absent so RBAC roles remain bound cleanly on activation
      const existingUser = await tx.user.findUnique({ where: { institutionId_email: { institutionId, email } } });
      if (!existingUser) {
        const unguessableHash = await argon2.hash(randomBytes(20).toString('hex'), { type: argon2.argon2id });
        await tx.user.create({
          data: {
            institutionId,
            email,
            passwordHash: unguessableHash,
            fullName: dto.fullName.trim(),
            role: dto.assignedRoles[0],
            secondaryRoles: dto.assignedRoles.slice(1),
            isActive: false,
            activationToken: tokenHash,
          },
        });
      }

      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'INVITATION_CREATED',
          entity: 'UserInvitation',
          entityId: invite.id,
          metadata: { email: maskEmail(email), roles: dto.assignedRoles, channel },
        },
      });

      return {
        invitation: {
          id: invite.id,
          email: invite.email,
          status: invite.status,
          assignedRoles: invite.assignedRoles,
          expiresAt: invite.expiresAt,
        },
        invitePath: `/activate?token=${rawToken}`,
      };
    });
  }

  async bulkInviteCsv(institutionId: string, actorId: string, actorRole: Role, csvText: string) {
    const lines = csvText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) throw new BadRequestException('CSV must contain a header row and at least one record.');
    const created: Array<{ email: string; id: string }> = [];
    const errors: Array<{ row: number; error: string }> = [];
    for (let i = 1; i < lines.length; i++) {
      const [fullName, email, roleRaw, departmentCode, mobileNumber] = lines[i].split(',').map((c) => c.trim());
      if (!fullName || !email || !email.includes('@')) {
        errors.push({ row: i + 1, error: 'Missing full name or valid email' });
        continue;
      }
      const parsedRole = (Object.values(Role).includes(roleRaw as Role) ? roleRaw : Role.STUDENT) as Role;
      try {
        const res = await this.createInvitation(institutionId, actorId, actorRole, {
          fullName,
          email,
          assignedRoles: [parsedRole],
          departmentCode: departmentCode || undefined,
          mobileNumber: mobileNumber || undefined,
          deliveryChannel: 'EMAIL',
        });
        created.push({ email, id: res.invitation.id });
      } catch (err) {
        errors.push({ row: i + 1, error: err instanceof Error ? err.message : 'Row rejected' });
      }
    }
    return { createdCount: created.length, errorCount: errors.length, created, errors };
  }

  async revokeInvitation(institutionId: string, actorId: string, id: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const inv = await tx.userInvitation.findFirst({ where: { id, institutionId } });
      if (!inv) throw new NotFoundException('Invitation not found');
      const updated = await tx.userInvitation.update({
        where: { id },
        data: { status: 'REVOKED', revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: { institutionId, actorId, action: 'INVITATION_REVOKED', entity: 'UserInvitation', entityId: id },
      });
      return { id: updated.id, status: updated.status };
    });
  }

  async resendInvitation(institutionId: string, actorId: string, actorRole: Role, id: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const inv = await tx.userInvitation.findFirst({ where: { id, institutionId } });
      if (!inv) throw new NotFoundException('Invitation not found');
      return this.createInvitation(institutionId, actorId, actorRole, {
        fullName: inv.fullName,
        email: inv.email,
        countryCode: inv.countryCode,
        mobileNumber: inv.mobileNumber ?? undefined,
        whatsappNumber: inv.whatsappNumber ?? undefined,
        departmentCode: inv.departmentCode ?? undefined,
        designation: inv.designation ?? undefined,
        assignedRoles: inv.assignedRoles,
        accessScope: inv.accessScope,
        deliveryChannel: inv.deliveryChannel,
        personalMessage: inv.personalMessage ?? undefined,
      });
    });
  }

  private async findInvitationByTokenAcrossTenants(hash: string) {
    const institutions = await this.prisma.institution.findMany({ where: { isActive: true }, select: { id: true, code: true, name: true } });
    for (const inst of institutions) {
      const found = await this.prisma.withTenant(inst.id, (tx) =>
        tx.userInvitation.findUnique({ where: { tokenHash: hash } }),
      );
      if (found) return { inv: found, inst };
    }
    return null;
  }

  private async findRecoveryByTokenAcrossTenants(hash: string) {
    const institutions = await this.prisma.institution.findMany({ where: { isActive: true }, select: { id: true } });
    for (const inst of institutions) {
      const found = await this.prisma.withTenant(inst.id, (tx) =>
        tx.passwordResetToken.findUnique({ where: { tokenHash: hash } }),
      );
      if (found) return found;
    }
    return null;
  }

  async verifyInvitationToken(rawToken: string) {
    const hash = sha256(rawToken.trim());
    const match = await this.findInvitationByTokenAcrossTenants(hash);
    const inv = match?.inv;
    if (!inv || inv.revokedAt || inv.status === 'ACTIVATED' || inv.expiresAt < new Date()) {
      throw new BadRequestException('Invitation link is invalid or has expired');
    }
    return this.prisma.withTenant(inv.institutionId, async (tx: Prisma.TransactionClient) => {
      await tx.userInvitation.update({
        where: { id: inv.id },
        data: { status: 'VERIFIED', openedAt: inv.openedAt ?? new Date() },
      });
      const inst = await tx.institution.findUnique({ where: { id: inv.institutionId }, select: { code: true, name: true } });
      return {
        institutionCode: inst?.code ?? 'PEC01',
        institutionName: inst?.name ?? 'Prathyusha Engineering College',
        fullName: inv.fullName,
        maskedEmail: maskEmail(inv.email),
        assignedRoles: inv.assignedRoles,
        expiresAt: inv.expiresAt,
      };
    });
  }

  async acceptInvitation(rawToken: string, newPassword: string, dpdpConsent: boolean, isMinor = false, guardianName?: string) {
    if (!dpdpConsent) throw new BadRequestException('DPDP privacy consent is required');
    if (!PWD_RULE.test(newPassword || '')) {
      throw new BadRequestException('Password must contain at least 8 characters, uppercase, lowercase, and a number');
    }
    const hash = sha256(rawToken.trim());
    const match = await this.findInvitationByTokenAcrossTenants(hash);
    const inv = match?.inv;
    if (!inv || inv.revokedAt || inv.status === 'ACTIVATED' || inv.expiresAt < new Date()) {
      throw new BadRequestException('Invitation link is invalid or expired');
    }

    const pwdHash = await argon2.hash(newPassword, { type: argon2.argon2id });
    return this.prisma.withTenant(inv.institutionId, async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.findUnique({ where: { institutionId_email: { institutionId: inv.institutionId, email: inv.email } } });
      if (!user) throw new NotFoundException('Invited user account record was not found');

      // Revalidate assigned roles rather than accepting client-supplied roles
      await tx.user.update({
        where: { id: user.id },
        data: {
          passwordHash: pwdHash,
          isActive: true,
          activationToken: null,
          role: inv.assignedRoles[0],
          secondaryRoles: inv.assignedRoles.slice(1),
        },
      });
      await tx.userInvitation.update({
        where: { id: inv.id },
        data: { status: 'ACTIVATED', activatedAt: new Date() },
      });
      await tx.dpdpConsent.create({
        data: {
          institutionId: inv.institutionId,
          userId: user.id,
          purpose: 'INVITATION_ACTIVATION_ACADEMIC_OPS',
          granted: true,
          isMinor,
          guardianName: guardianName ?? null,
        },
      });
      await tx.onboardingProgress.upsert({
        where: { institutionId_userId: { institutionId: inv.institutionId, userId: user.id } },
        update: { currentStep: 1 },
        create: { institutionId: inv.institutionId, userId: user.id, currentStep: 1, completedSteps: [] },
      });
      await tx.auditLog.create({
        data: {
          institutionId: inv.institutionId,
          actorId: user.id,
          action: 'INVITATION_ACTIVATED',
          entity: 'UserInvitation',
          entityId: inv.id,
          metadata: { roles: inv.assignedRoles },
        },
      });
      return { activated: true, email: maskEmail(user.email) };
    });
  }

  // ---------------- PHASE 06: DATABASE-BACKED PASSWORD RECOVERY ----------------
  async requestPasswordRecovery(institutionCode: string, identifier: string, channel: 'EMAIL' | 'SMS' = 'EMAIL') {
    const genericMsg = 'If an eligible account matches that identifier, recovery instructions have been queued.';
    const inst = await this.prisma.institution.findUnique({ where: { code: institutionCode.trim().toUpperCase() } });
    if (!inst) return { accepted: true, message: genericMsg };

    const cleanId = identifier.trim();
    return this.prisma.withTenant(inst.id, async (tx: Prisma.TransactionClient) => {
      let user = await tx.user.findUnique({
        where: { institutionId_email: { institutionId: inst.id, email: cleanId.toLowerCase() } },
      });
      if (!user) {
        const contact = await tx.userContactProfile.findFirst({
          where: { institutionId: inst.id, mobileNumber: cleanId },
        });
        if (contact) {
          user = await tx.user.findUnique({ where: { id: contact.userId } });
        }
      }
      if (!user || !user.isActive) {
        return { accepted: true, message: genericMsg };
      }

      // Revoke older unused tokens
      await tx.passwordResetToken.updateMany({
        where: { institutionId: inst.id, userId: user.id, usedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      const rawToken = randomBytes(24).toString('base64url');
      const rawOtp = String(100000 + (randomBytes(3).readUIntBE(0, 3) % 900000));
      const rec = await tx.passwordResetToken.create({
        data: {
          institutionId: inst.id,
          userId: user.id,
          tokenHash: sha256(rawToken),
          otpHash: sha256(rawOtp),
          deliveryChannel: channel,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        },
      });

      await tx.auditLog.create({
        data: {
          institutionId: inst.id,
          actorId: user.id,
          action: 'RECOVERY_TOKEN_ISSUED',
          entity: 'PasswordResetToken',
          entityId: rec.id,
          metadata: { channel },
        },
      });

      await this.comms.dispatch({
        institutionId: inst.id,
        userId: user.id,
        category: 'SECURITY',
        priority: 'IMPORTANT',
        title: 'Password Recovery Verification',
        body: 'A password recovery request was recorded for your account. If this was not you, contact IT immediately.',
        actionUrl: '/profile',
        idempotencyKey: `recovery:${rec.id}`,
      });

      return {
        accepted: true,
        message: genericMsg,
        ...(process.env.NODE_ENV === 'test' ? { devTestToken: rawToken, devTestOtp: rawOtp } : {}),
      };
    });
  }

  async verifyRecoveryToken(token: string) {
    const hash = sha256(token.trim());
    const rec = await this.findRecoveryByTokenAcrossTenants(hash);
    if (!rec || rec.usedAt || rec.revokedAt || rec.expiresAt < new Date() || rec.attemptCount >= 5) {
      throw new BadRequestException('Recovery token is invalid, expired, or locked');
    }
    return { valid: true, expiresAt: rec.expiresAt };
  }

  async completePasswordRecovery(dto: { token: string; newPassword: string; otpCode?: string }) {
    if (!PWD_RULE.test(dto.newPassword || '')) {
      throw new BadRequestException('Password must be 8+ characters with uppercase, lowercase, and a number');
    }
    const hash = sha256(dto.token.trim());
    const rec = await this.findRecoveryByTokenAcrossTenants(hash);
    if (!rec || rec.usedAt || rec.revokedAt || rec.expiresAt < new Date()) {
      throw new BadRequestException('Recovery token is invalid or expired');
    }
    if (rec.attemptCount >= 5) {
      throw new ForbiddenException('Too many recovery verification attempts; request a new reset');
    }

    return this.prisma.withTenant(rec.institutionId, async (tx: Prisma.TransactionClient) => {
      const user = await tx.user.findUnique({ where: { id: rec.userId } });
      if (!user) throw new NotFoundException('Account not found');

      if (rec.otpHash && dto.otpCode) {
        if (sha256(dto.otpCode.trim()) !== rec.otpHash) {
          await tx.passwordResetToken.update({ where: { id: rec.id }, data: { attemptCount: { increment: 1 } } });
          throw new BadRequestException('Verification OTP does not match');
        }
      }

      if (user.mfaEnabled && !dto.otpCode) {
        throw new ForbiddenException('MFA-protected accounts must provide OTP verification to prevent recovery bypass');
      }

      const newHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
      await tx.user.update({ where: { id: user.id }, data: { passwordHash: newHash } });
      await tx.passwordResetToken.update({ where: { id: rec.id }, data: { usedAt: new Date() } });
      // Revoke active sessions immediately after recovery reset
      await tx.session.updateMany({
        where: { institutionId: rec.institutionId, userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          institutionId: rec.institutionId,
          actorId: user.id,
          action: 'PASSWORD_RECOVERY_COMPLETED',
          entity: 'PasswordResetToken',
          entityId: rec.id,
          metadata: { sessionsRevoked: true },
        },
      });
      return { reset: true, sessionsRevoked: true };
    });
  }

  // ---------------- PHASE 07: GOOGLE SIGN-IN & LINKING ----------------
  async getGoogleConfig(institutionId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const row = await tx.integrationConfig.findUnique({
        where: { institutionId_key: { institutionId, key: 'GOOGLE_OIDC' } },
      });
      const cfg = (row?.configJson as Record<string, unknown>) ?? {
        enabled: false,
        allowedDomains: ['prathyusha.edu.in', 'prathyusha.edu'],
        allowPersonalForParentsApplicants: false,
        requireAuthenticatedLinking: true,
      };
      return {
        config: cfg,
        credentialsPresent: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        status: process.env.GOOGLE_CLIENT_ID ? 'CONFIGURED' : 'MISSING_CREDENTIALS',
        redirectUri: `${process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3008'}/api/v1/identity/google/callback`,
      };
    });
  }

  async updateGoogleConfig(
    institutionId: string,
    actorId: string,
    dto: { enabled: boolean; allowedDomains: string[]; allowPersonalForParentsApplicants: boolean },
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const cfg = {
        enabled: dto.enabled,
        allowedDomains: dto.allowedDomains.map((d) => d.trim().toLowerCase()).filter(Boolean),
        allowPersonalForParentsApplicants: dto.allowPersonalForParentsApplicants,
        requireAuthenticatedLinking: true,
      };
      await tx.integrationConfig.upsert({
        where: { institutionId_key: { institutionId, key: 'GOOGLE_OIDC' } },
        update: { configJson: cfg, status: process.env.GOOGLE_CLIENT_ID ? 'CONFIGURED' : 'PENDING_CREDENTIALS' },
        create: { institutionId, key: 'GOOGLE_OIDC', configJson: cfg, status: 'PENDING_CREDENTIALS' },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId,
          action: 'GOOGLE_AUTH_POLICY_UPDATED',
          entity: 'IntegrationConfig',
          entityId: 'GOOGLE_OIDC',
          metadata: cfg,
        },
      });
      return cfg;
    });
  }

  async listGoogleLinks(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) =>
      tx.externalAuthLink.findMany({
        where: { institutionId, userId, revokedAt: null },
        select: { id: true, provider: true, verifiedEmail: true, linkedAt: true },
      }),
    );
  }

  async linkGoogleAccount(
    institutionId: string,
    userId: string,
    dto: { providerSubject: string; verifiedEmail: string; emailVerified: boolean },
  ) {
    // Prevent linking unverified external tokens or when credentials are absent in non-test environments
    if (!process.env.GOOGLE_CLIENT_ID && process.env.NODE_ENV !== 'test') {
      throw new ServiceUnavailableException('Google OAuth client credentials are not configured on this server.');
    }
    if (!dto.emailVerified || !dto.providerSubject?.trim() || !dto.verifiedEmail?.includes('@')) {
      throw new BadRequestException('Verified OIDC subject and verified email claim are required to link Google.');
    }
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const link = await tx.externalAuthLink.upsert({
        where: {
          institutionId_provider_providerSubject: {
            institutionId,
            provider: 'GOOGLE',
            providerSubject: dto.providerSubject.trim(),
          },
        },
        update: { userId, verifiedEmail: dto.verifiedEmail.trim().toLowerCase(), revokedAt: null, linkedAt: new Date() },
        create: {
          institutionId,
          userId,
          provider: 'GOOGLE',
          providerSubject: dto.providerSubject.trim(),
          verifiedEmail: dto.verifiedEmail.trim().toLowerCase(),
        },
      });
      await tx.auditLog.create({
        data: {
          institutionId,
          actorId: userId,
          action: 'GOOGLE_ACCOUNT_LINKED',
          entity: 'ExternalAuthLink',
          entityId: link.id,
          metadata: { verifiedEmail: maskEmail(link.verifiedEmail) },
        },
      });
      await this.comms.dispatch({
        institutionId,
        userId,
        category: 'SECURITY',
        priority: 'IMPORTANT',
        title: 'Google Sign-In Linked',
        body: `Your CampusOne account was linked to verified Google identity ${maskEmail(link.verifiedEmail)}.`,
        actionUrl: '/profile',
        idempotencyKey: `glink:${link.id}`,
      });
      return { id: link.id, provider: link.provider, verifiedEmail: link.verifiedEmail, linkedAt: link.linkedAt };
    });
  }

  async unlinkGoogleAccount(institutionId: string, userId: string, id: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const row = await tx.externalAuthLink.findFirst({ where: { id, institutionId, userId, revokedAt: null } });
      if (!row) throw new NotFoundException('Linked Google account not found');
      await tx.externalAuthLink.update({ where: { id }, data: { revokedAt: new Date() } });
      await tx.auditLog.create({
        data: { institutionId, actorId: userId, action: 'GOOGLE_ACCOUNT_UNLINKED', entity: 'ExternalAuthLink', entityId: id },
      });
      await this.comms.dispatch({
        institutionId,
        userId,
        category: 'SECURITY',
        priority: 'IMPORTANT',
        title: 'Google Sign-In Removed',
        body: 'An external Google Sign-In link was disconnected from your CampusOne account. Local password login remains active.',
        actionUrl: '/profile',
        idempotencyKey: `gunlink:${id}:${Date.now()}`,
      });
      return { unlinked: true };
    });
  }

  // ---------------- PHASE 14: ACCESSIBILITY PREFERENCES ----------------
  async getAccessibility(institutionId: string, userId: string) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      const row = await tx.accessibilityPreference.findUnique({
        where: { institutionId_userId: { institutionId, userId } },
      });
      return (
        row ?? {
          largerText: false,
          highContrast: false,
          reducedMotion: false,
          relaxedSpacing: false,
          strongFocus: false,
          simpleLayout: false,
          readAloud: false,
          language: 'en',
        }
      );
    });
  }

  async updateAccessibility(
    institutionId: string,
    userId: string,
    dto: Partial<{
      largerText: boolean;
      highContrast: boolean;
      reducedMotion: boolean;
      relaxedSpacing: boolean;
      strongFocus: boolean;
      simpleLayout: boolean;
      readAloud: boolean;
      language: string;
    }>,
  ) {
    return this.prisma.withTenant(institutionId, async (tx: Prisma.TransactionClient) => {
      return tx.accessibilityPreference.upsert({
        where: { institutionId_userId: { institutionId, userId } },
        update: { ...dto },
        create: { institutionId, userId, ...dto },
      });
    });
  }
}
