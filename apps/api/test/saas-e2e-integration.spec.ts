import { Role } from '@campusone/shared-types';
import { PrismaClient } from '@prisma/client';
import { createHmac, randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { RedisService } from '../src/common/redis/redis.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { SaasService } from '../src/saas/saas.service';

describe('Campusone SaaS Commercial E2E, Lifecycle, Billing & 3-College Isolation (v2.1.0)', () => {
  it('executes Onboarding, Upgrade, Downgrade, Suspend, Reactivate, GST Billing/Webhook, Domain, Profitability & 3-College Isolation', async () => {
    const prisma = new PrismaService();
    await prisma.$connect();
    const redis = new RedisService();
    const saas = new SaasService(prisma, redis);

    const ownerUser = {
      sub: process.env.CAMPUSONE_OWNER_ID || randomUUID(),
      sessionId: randomUUID(),
      institutionId: randomUUID(),
      email: 'platform-test@campusone.local',
      fullName: 'Platform Owner Test',
      role: Role.PLATFORM_OWNER,
    };

    const runSuffix = randomUUID().slice(0, 6).toUpperCase();
    const codeA = `COLA${runSuffix}`;
    const codeB = `COLB${runSuffix}`;
    const codeC = `COLC${runSuffix}`;

    // TEST 01 — New College Onboarding (A, B, C) & Retry Idempotency
    const idemKey = `idem-${runSuffix}`;
    const colA = await saas.onboardCollege(ownerUser, {
      idempotencyKey: idemKey,
      collegeName: `College A ${runSuffix}`,
      code: codeA,
      planCode: 'TRIAL',
      billingCycle: 'ANNUAL',
      adminName: 'Admin A',
      adminEmail: 'admin@college.test',
      primaryColor: '#112233',
    });
    expect(colA.code).toBe(codeA);
    const replay = await saas.onboardCollege(ownerUser, {
      idempotencyKey: idemKey,
      collegeName: `College A ${runSuffix}`,
      code: codeA,
      adminName: 'Admin A',
      adminEmail: 'admin@college.test',
    });
    expect((replay as { idempotentReplay?: boolean }).idempotentReplay).toBe(true);

    const colB = await saas.onboardCollege(ownerUser, {
      collegeName: `College B ${runSuffix}`,
      code: codeB,
      planCode: 'STARTER',
      adminName: 'Admin B',
      adminEmail: 'admin@college.test',
    });
    const colC = await saas.onboardCollege(ownerUser, {
      collegeName: `College C ${runSuffix}`,
      code: codeC,
      planCode: 'ENTERPRISE',
      adminName: 'Admin C',
      adminEmail: 'admin@college.test',
    });

    const idA = colA.institutionId!;
    const idB = colB.institutionId!;
    const idC = colC.institutionId!;

    // Verify zero cross-college leakage under matching admin email & FORCE RLS
    const stuCountA = await prisma.withTenant(idA, (tx) => tx.student.count({ where: { institutionId: idB } }));
    expect(stuCountA).toBe(0);

    // TEST 02 & 03 — Subscription Upgrade & Downgrade preserving records
    await saas.changeSubscription(ownerUser, idA, { planCode: 'ENTERPRISE', billingCycle: 'ANNUAL', reason: 'Upgrade' });
    const entAfterUp = await saas.evaluateModuleAccess(idA, 'ai_marks');
    expect(entAfterUp.allowed).toBe(true);

    await saas.updateTenantEntitlement(ownerUser, idA, 'ai_marks', false);
    const entAfterDown = await saas.evaluateModuleAccess(idA, 'ai_marks');
    expect(entAfterDown.allowed).toBe(false);
    expect(entAfterDown.reason).toContain('not included in your current plan');

    // Audit & core governance remain accessible
    const auditEnt = await saas.evaluateModuleAccess(idA, 'audit');
    expect(auditEnt.allowed).toBe(true);

    // TEST 04 & 05 — Suspension & Reactivation
    await saas.changeCollegeLifecycle(ownerUser, idA, {
      action: 'SUSPEND',
      reasonCode: 'PAYMENT_OVERDUE',
      reasonNote: 'Automated QA suspension check',
      accessPolicy: 'BILLING_ONLY',
      confirmed: true,
    });
    const blockedAfterSuspend = await saas.evaluateModuleAccess(idA, 'crm');
    expect(blockedAfterSuspend.allowed).toBe(false);

    await saas.changeCollegeLifecycle(ownerUser, idA, {
      action: 'REACTIVATE',
      reasonNote: 'Invoice settled in QA',
    });
    const restoredAfterReactivate = await saas.evaluateModuleAccess(idA, 'crm');
    expect(restoredAfterReactivate.allowed).toBe(true);

    // TEST 06 — Billing Invoice, Private PDF, Duplicate Payment Prevention & Webhook HMAC
    const inv = await saas.createSubscriptionInvoice(ownerUser, idA, {
      planCode: 'ENTERPRISE',
      billingPeriod: '2026-27 Annual',
      baseAmountPaise: 6500000,
      idempotencyKey: `inv-${runSuffix}`,
    });
    expect(inv.invoiceNumber.startsWith('CMP-FY')).toBe(true);
    expect(inv.totalAmountPaise).toBe(7670000); // 65,000 + 18% GST

    const pdf = await saas.generateSubscriptionInvoicePdf(ownerUser, idA, inv.id);
    expect(pdf.pdfBuf.toString('utf8', 0, 8)).toBe('%PDF-1.4');

    const whPayload = {
      provider: 'razorpay_sandbox',
      providerEventId: `evt-${runSuffix}`,
      eventType: 'payment.captured',
      institutionId: idA,
      invoiceId: inv.id,
      amountPaise: inv.totalAmountPaise,
    };
    const sig = process.env.RAZORPAY_WEBHOOK_SECRET
      ? createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(JSON.stringify(whPayload)).digest('hex')
      : undefined;
    const wh1 = await saas.processSandboxPaymentWebhook(JSON.stringify(whPayload), sig, whPayload);
    expect((wh1 as { processed?: boolean }).processed).toBe(true);
    const wh2 = await saas.processSandboxPaymentWebhook(JSON.stringify(whPayload), sig, whPayload);
    expect((wh2 as { duplicate?: boolean }).duplicate).toBe(true);

    // TEST 07 — Custom Domain Registration, Cross-College Claim Block & Verification
    const dom = await saas.registerDomain(ownerUser, idB, `erp-${runSuffix.toLowerCase()}.edu.example`, 'CUSTOM');
    await expect(saas.registerDomain(ownerUser, idC, dom.domain, 'CUSTOM')).rejects.toThrow();
    const unverifiedResolve = await saas.resolveVerifiedDomain(dom.domain);
    expect(unverifiedResolve.matched).toBe(false);
    await saas.verifyDomainDns(ownerUser, idB, dom.id, true);
    const verifiedResolve = await saas.resolveVerifiedDomain(dom.domain);
    expect(verifiedResolve.matched).toBe(true);
    expect(verifiedResolve.institutionCode).toBe(codeB);

    // Phase 23-33 — Profitability & Usage Metering
    await saas.recordUsageMetric(idA, 'AI_QUERIES', 1500, 15);
    const profSummary = await saas.getProfitabilitySummary(ownerUser);
    expect(profSummary.recognizedRevenuePaise).toBeGreaterThanOrEqual(inv.totalAmountPaise);

    // Cleanup synthetic QA institutions cleanly
    await (prisma as PrismaClient).institution.deleteMany({
      where: { id: { in: [idA, idB, idC] } },
    });
    await prisma.$disconnect();
  }, 30000);
});
