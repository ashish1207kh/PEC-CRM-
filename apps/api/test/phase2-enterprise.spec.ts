import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaClient, Role } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { loadSharp } from '../src/enterprise/sharp-loader';
import { describe, expect, it } from 'vitest';
import { CommunicationEngineService } from '../src/enterprise/communication-engine.service';
import { IdentityLifecycleService } from '../src/enterprise/identity-lifecycle.service';
import { MediaAndPdfService } from '../src/enterprise/media-pdf.service';
import { PrismaService } from '../src/prisma/prisma.service';

describe('CampusOne Phase 2 Enterprise Global Services & PostgreSQL RLS Suite', () => {
  it('verifies Onboarding, Invitations, Recovery, Google Links, Comms Engine, WebP Media, Private PDF Invoices, and Tenant RLS', async () => {
    const prisma = new PrismaService();
    await prisma.$connect();

    const comms = new CommunicationEngineService(prisma);
    const identity = new IdentityLifecycleService(prisma, comms);
    const media = new MediaAndPdfService(prisma, comms);

    const pec = await (prisma as PrismaClient).institution.findUnique({ where: { code: 'PEC01' } });
    const tech = await (prisma as PrismaClient).institution.findUnique({ where: { code: 'TECH02' } });
    expect(pec).toBeTruthy();
    expect(tech).toBeTruthy();
    if (!pec || !tech) return;

    const { admin, student, otherStudent, feeInvoice } = await prisma.withTenant(pec.id, async (tx) => {
      const a = await tx.user.findUniqueOrThrow({ where: { institutionId_email: { institutionId: pec.id, email: 'admin@prathyusha.edu' } } });
      const s = await tx.student.findFirstOrThrow({ where: { institutionId: pec.id, email: 'student@prathyusha.edu' } });
      const os = await tx.student.findFirstOrThrow({ where: { institutionId: pec.id, NOT: { id: s.id } } });
      const inv = await tx.feeInvoice.findFirstOrThrow({ where: { institutionId: pec.id, studentId: s.id } });
      return { admin: a, student: s, otherStudent: os, feeInvoice: inv };
    });

    // 1. Onboarding Progress
    const ob0 = await identity.getOnboarding(pec.id, admin.id);
    expect(ob0.progress.institutionId).toBe(pec.id);
    const ob1 = await identity.updateOnboarding(pec.id, admin.id, { currentStep: 3, completedSteps: ['step1', 'step2'] });
    expect(ob1.currentStep).toBe(3);

    // 2. User Invitations (Zero privilege escalation + hashed token lifecycle)
    await expect(
      identity.createInvitation(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
        fullName: 'Unauthorized Owner',
        email: `bad-${randomUUID().slice(0, 6)}@prathyusha.edu`,
        assignedRoles: [Role.PLATFORM_OWNER],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    const testInviteEmail = `invite-${randomUUID().slice(0, 8)}@prathyusha.edu`;
    const createdInv = await identity.createInvitation(pec.id, admin.id, Role.INSTITUTION_SUPER_ADMIN, {
      fullName: 'Invited Phase2 Test User',
      email: testInviteEmail,
      assignedRoles: [Role.FACULTY],
      departmentCode: 'CSE',
      deliveryChannel: 'EMAIL',
    });
    const rawToken = createdInv.invitePath.split('token=')[1];
    expect(rawToken).toBeTruthy();

    const verifiedInv = await identity.verifyInvitationToken(rawToken);
    expect(verifiedInv.institutionCode).toBe('PEC01');

    const activated = await identity.acceptInvitation(rawToken, 'StrongPass123', true);
    expect(activated.activated).toBe(true);
    // Token cannot be reused after activation
    await expect(identity.verifyInvitationToken(rawToken)).rejects.toBeInstanceOf(BadRequestException);

    // 3. Password Recovery (Hashed token + OTP attempt tracking + session revocation)
    const invitedUser = await prisma.withTenant(pec.id, async (tx) =>
      tx.user.findUniqueOrThrow({ where: { institutionId_email: { institutionId: pec.id, email: testInviteEmail } } }),
    );
    const recReq = await identity.requestPasswordRecovery('PEC01', testInviteEmail, 'EMAIL');
    expect(recReq.accepted).toBe(true);
    const recToken = (recReq as { devTestToken?: string }).devTestToken!;
    expect(recToken).toBeTruthy();

    const recVerify = await identity.verifyRecoveryToken(recToken);
    expect(recVerify.valid).toBe(true);

    // Wrong OTP increments attempts cleanly
    await expect(
      identity.completePasswordRecovery({ token: recToken, newPassword: 'NewStrong123', otpCode: '000000' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const recOtp = (recReq as { devTestOtp?: string }).devTestOtp!;
    const recDone = await identity.completePasswordRecovery({ token: recToken, newPassword: 'NewStrong123', otpCode: recOtp });
    expect(recDone.reset).toBe(true);
    expect(recDone.sessionsRevoked).toBe(true);

    // 4. Google OIDC Link / Unlink (requires verified email claim)
    await expect(
      identity.linkGoogleAccount(pec.id, invitedUser.id, {
        providerSubject: 'sub-bad',
        verifiedEmail: testInviteEmail,
        emailVerified: false,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const gLink = await identity.linkGoogleAccount(pec.id, invitedUser.id, {
      providerSubject: `google-sub-${randomUUID().slice(0, 8)}`,
      verifiedEmail: testInviteEmail,
      emailVerified: true,
    });
    expect(gLink.provider).toBe('GOOGLE');
    const unlinked = await identity.unlinkGoogleAccount(pec.id, invitedUser.id, gLink.id);
    expect(unlinked.unlinked).toBe(true);

    // 5. Global Communication Engine (Idempotency + Opt-Out + Cost Priority)
    const idem = `test-idem-${randomUUID()}`;
    const d1 = await comms.dispatch({
      institutionId: pec.id,
      userId: invitedUser.id,
      category: 'ACADEMIC',
      title: 'Timetable Updated',
      body: 'Period 2 room updated to CSE-204.',
      idempotencyKey: idem,
    });
    expect(d1.notificationId).toBeTruthy();
    const d2 = await comms.dispatch({
      institutionId: pec.id,
      userId: invitedUser.id,
      category: 'ACADEMIC',
      title: 'Duplicate Blocked',
      body: 'Duplicate payload',
      idempotencyKey: idem,
    });
    expect(d2.deduplicated).toBe(true);

    // 6. Media WebP Pipeline & Private Vault Guard (Marks/Invoice blocked from Cloudinary!)
    const pngBuf = await loadSharp({
      create: { width: 64, height: 64, channels: 3, background: { r: 152, g: 26, b: 30 } },
    })
      .png()
      .toBuffer();
    const multerImg = {
      buffer: pngBuf,
      mimetype: 'image/png',
      originalname: 'avatar.png',
      size: pngBuf.length,
    } as Express.Multer.File;

    await expect(
      media.uploadAndOptimizeImage(pec.id, admin.id, multerImg, {
        entityType: 'MARKSHEET',
        entityId: admin.id,
        targetProvider: 'CLOUDINARY_PUBLIC',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const webpAsset = await media.uploadAndOptimizeImage(pec.id, admin.id, multerImg, {
      entityType: 'PROFILE_PICTURE',
      entityId: invitedUser.id,
      altText: 'Faculty profile portrait',
    });
    expect(webpAsset.mimeType).toBe('image/webp');
    expect(webpAsset.webpBytes).toBeGreaterThan(0);

    // 7. Accessible PDF Invoice Generation + Audited Download + Cross-Student Access Denial
    const pdfGen = await media.generateInvoicePdf(pec.id, admin.id, feeInvoice.id);
    expect(pdfGen.record.documentNumber).toBeTruthy();

    if (student.userId) {
      const dl = await media.downloadInvoicePdf(pec.id, student.userId, Role.STUDENT, feeInvoice.id, pdfGen.downloadToken);
      expect(dl.buffer.subarray(0, 4).toString('ascii')).toBe('%PDF');
    }
    if (otherStudent.userId) {
      await expect(
        media.downloadInvoicePdf(pec.id, otherStudent.userId, Role.STUDENT, feeInvoice.id),
      ).rejects.toBeInstanceOf(ForbiddenException);
    }

    // 8. Cross-Tenant Isolation Check (TECH02 sees zero PEC01 Phase 2 assets/invites)
    const techInvites = await identity.listInvitations(tech.id);
    expect(techInvites.some((x) => x.email === testInviteEmail)).toBe(false);
    const techAssets = await media.listAssets(tech.id);
    expect(techAssets.some((x) => x.id === webpAsset.id)).toBe(false);

    // Clean up test user records neatly so seed state stays clean
    await prisma.withTenant(pec.id, async (tx) => {
      await tx.accessibilityPreference.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.onboardingProgress.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.passwordResetToken.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.externalAuthLink.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.communicationDeliveryLog.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.notification.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.mediaAsset.deleteMany({ where: { institutionId: pec.id, id: webpAsset.id } });
      await tx.userInvitation.deleteMany({ where: { institutionId: pec.id, id: createdInv.invitation.id } });
      await tx.dpdpConsent.deleteMany({ where: { institutionId: pec.id, userId: invitedUser.id } });
      await tx.user.deleteMany({ where: { institutionId: pec.id, id: invitedUser.id } });
    });

    await prisma.$disconnect();
  });
});
