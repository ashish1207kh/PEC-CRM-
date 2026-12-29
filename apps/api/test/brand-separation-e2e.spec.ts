import { Role } from '@campusone/shared-types';
import { canRoleOpenApplication, getAuthorizedApplications } from '@campusone/permissions';
import { computeContrastRatio, generateBrandCssVariables } from '@campusone/branding';
import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import { BrandingService } from '../src/branding/branding.service';
import { AuthRepository } from '../src/auth/auth.repository';
import { AuthService } from '../src/auth/auth.service';
import { RedisService } from '../src/common/redis/redis.service';
import { CrmService } from '../src/crm/crm.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/rbac/audit.service';
import { SaasService } from '../src/saas/saas.service';

describe('Campusone Enterprise Brand & Application Separation (v2.2.0)', () => {
  it('verifies Branding Engine (draft/publish/rollback), Discovery, Beta Sandbox Guards, App Switcher RBAC, Feedback & CRM->ERP traceability', async () => {
    const prisma = new PrismaService();
    await prisma.$connect();
    const redis = new RedisService();
    const saas = new SaasService(prisma, redis);
    const branding = new BrandingService(prisma);
    const authRepo = new AuthRepository(prisma);
    const jwt = new JwtService({ secret: process.env.JWT_ACCESS_SECRET || 'test-access-secret-value-123456' });
    const auth = new AuthService(authRepo, jwt);
    const audit = new AuditService(prisma);
    const crm = new CrmService(prisma, audit);

    // 1. Public Brand Resolution (PEC01 vs DEMO01 vs LAKE02 vs HORZ03)
    const [pecBrand, demoBrand, lakeBrand, horzBrand] = await Promise.all([
      branding.getPublicBrandByCode('PEC01'),
      branding.getPublicBrandByCode('DEMO01'),
      branding.getPublicBrandByCode('LAKE02'),
      branding.getPublicBrandByCode('HORZ03'),
    ]);
    expect(pecBrand.code).toBe('PEC01');
    expect(pecBrand.isDemo).toBe(false);
    expect(demoBrand.primaryColor).toBe('#1E3A8A');
    expect(lakeBrand.primaryColor).toBe('#0F766E');
    expect(horzBrand.primaryColor).toBe('#6D28D9');
    expect(generateBrandCssVariables(lakeBrand)['--primary']).toBe('#0F766E');
    expect(computeContrastRatio('#981A1E', '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    // Showcase Clients must exclude demo institutions
    const showcase = await saas.getShowcaseClients();
    expect(showcase.some((c) => c.code === 'DEMO01' || c.code === 'LAKE02' || c.code === 'HORZ03')).toBe(false);

    // 2. Discovery lookup
    const discovered = await saas.resolveInstitutionDiscovery('DEMO01');
    expect(discovered.found).toBe(true);
    expect(discovered.loginPath).toBe('/college/DEMO01/login');

    // 3. Sandbox Beta Session Security Boundaries
    await expect(auth.createBetaDemoSession('PEC01', 'FACULTY')).rejects.toThrow(/restricted strictly to fictional demo colleges/i);
    await expect(auth.createBetaDemoSession('DEMO01', 'PLATFORM_OWNER')).rejects.toThrow(/explicit credential verification/i);
    const demoSession = await auth.createBetaDemoSession('DEMO01', 'INSTITUTION_SUPER_ADMIN');
    expect(demoSession.user.institutionCode).toBe('DEMO01');

    // 4. Tenant Branding Draft -> Preview -> Publish -> Rollback isolated on DEMO01
    const demoInst = await prisma.institution.findUniqueOrThrow({ where: { code: 'DEMO01' } });
    const actor = {
      sub: demoSession.user.id,
      sessionId: randomUUID(),
      institutionId: demoInst.id,
      email: demoSession.user.email,
      fullName: demoSession.user.fullName,
      role: Role.INSTITUTION_SUPER_ADMIN,
    };

    const beforeAdmin = await branding.getCurrentBrandingAdmin(demoInst.id);
    const rev1Id = beforeAdmin.revisions[beforeAdmin.revisions.length - 1]?.id;
    await branding.saveDraft(actor, { primaryColor: '#114488', welcomeMessage: 'Draft Preview Tagline' });
    const duringDraft = await branding.getPublicBrandByCode('DEMO01');
    expect(duringDraft.primaryColor).toBe('#1E3A8A'); // Draft does NOT overwrite live published branding until published

    const pubRes = await branding.publishBranding(actor, { publishNote: 'QA test publish' });
    expect(pubRes.published).toBe(true);
    const afterPublish = await branding.getPublicBrandByCode('DEMO01');
    expect(afterPublish.primaryColor).toBe('#114488');
    // LAKE02 completely untouched
    expect((await branding.getPublicBrandByCode('LAKE02')).primaryColor).toBe('#0F766E');

    if (rev1Id) {
      await branding.rollbackBranding(actor, rev1Id);
    } else {
      await branding.publishBranding(actor, { primaryColor: '#1E3A8A', welcomeMessage: 'Autonomous Engineering Sandbox • Academic Year 2026–27' });
    }
    expect((await branding.getPublicBrandByCode('DEMO01')).primaryColor).toBe('#1E3A8A');

    // 5. Application Switcher RBAC Matrix
    expect(getAuthorizedApplications(Role.STUDENT).map((a) => a.id)).toEqual(['ERP']);
    expect(getAuthorizedApplications(Role.ADMISSION_OFFICER).map((a) => a.id)).toEqual(['CRM']);
    expect(getAuthorizedApplications(Role.INSTITUTION_SUPER_ADMIN).map((a) => a.id)).toEqual(['ERP', 'CRM', 'ANALYTICS', 'SUPPORT']);
    expect(getAuthorizedApplications(Role.PLATFORM_OWNER).map((a) => a.id)).toEqual(['PLATFORM']);
    expect(canRoleOpenApplication(Role.STUDENT, 'CRM')).toBe(false);
    expect(canRoleOpenApplication(Role.ADMISSION_OFFICER, 'ERP')).toBe(false);

    // 6. CRM -> ERP Lifecycle Traceability on DEMO01
    const demoSection = await prisma.withTenant(demoInst.id, (tx) =>
      tx.section.findFirstOrThrow({ where: { institutionId: demoInst.id } }),
    );
    const runId = randomUUID().slice(0, 6).toUpperCase();
    const lead = await crm.createEnquiry(demoInst.id, {
      applicantName: `QA Applicant ${runId}`,
      email: `qa-${runId.toLowerCase()}@example.test`,
      phone: `998877${runId.slice(0, 4)}`,
      source: 'Website',
      courseInterest: 'B.E. Computer Science & Engineering',
    });
    const counsellorUser = await prisma.withTenant(demoInst.id, (tx) =>
      tx.user.findFirstOrThrow({ where: { institutionId: demoInst.id, role: 'ADMISSION_COUNSELLOR' } }),
    );
    await crm.assignEnquiry(demoInst.id, actor.sub, Role.ADMISSION_OFFICER, lead.id, counsellorUser.id, 'QA verification assignment');
    const handedOff = await crm.handoffForVerification(demoInst.id, counsellorUser.id, Role.ADMISSION_COUNSELLOR, lead.id, 'Ready for ERP');
    expect(handedOff.applicationCode?.startsWith('APP-')).toBe(true);

    const enrolled = await crm.convertToStudent(demoInst.id, actor.sub, lead.id, demoSection.id, `DEMO-${runId}`, Role.ADMISSION_OFFICER);
    expect(enrolled.registerNumber).toBe(`DEMO-${runId}`);

    const updatedLead = await prisma.withTenant(demoInst.id, (tx) =>
      tx.admissionEnquiry.findUniqueOrThrow({ where: { id: lead.id } }),
    );
    expect(updatedLead.admissionNumber?.startsWith('ADM-')).toBe(true);
    expect(updatedLead.academicAllocated).toBe(true);
    expect(updatedLead.convertedStudent).toBe(enrolled.id);

    // Clean up synthetic QA student, user, and enquiry cleanly
    await prisma.withTenant(demoInst.id, async (tx) => {
      await tx.admissionEnquiry.delete({ where: { id: lead.id } });
      await tx.student.delete({ where: { id: enrolled.id } });
      await tx.user.deleteMany({ where: { institutionId: demoInst.id, email: `qa-${runId.toLowerCase()}@example.test` } });
    });

    // 7. Beta Feedback Persistence
    const fb = await saas.submitFeedback({
      surface: 'BETA_GATEWAY',
      routePath: '/beta',
      rating: 5,
      category: 'USABILITY',
      comment: `Automated QA feedback check ${runId}`,
      institutionCode: 'DEMO01',
    });
    const ownerActor = {
      sub: process.env.CAMPUSONE_OWNER_ID || randomUUID(),
      sessionId: randomUUID(),
      institutionId: demoInst.id,
      email: 'owner@campusone.in',
      fullName: 'Platform Owner',
      role: Role.PLATFORM_OWNER,
    };
    const fbList = await saas.listFeedback(ownerActor);
    expect(fbList.items.some((x) => x.id === fb.id)).toBe(true);
    await (prisma as PrismaClient).userFeedback.delete({ where: { id: fb.id } });

    await prisma.$disconnect();
  });
});
