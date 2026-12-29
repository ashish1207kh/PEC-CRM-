import { EnquiryStage, PrismaClient, Role } from '@prisma/client';
import * as argon2 from 'argon2';
import { BETA_INSTITUTION_PRESETS } from '@campusone/branding';
import { ALL_ENTITLEMENT_MODULES } from '../src/saas/saas-catalog';
import { provision } from '../src/auth/provision';

const prisma = new PrismaClient();

async function seedDemoCollege(
  preset: (typeof BETA_INSTITUTION_PRESETS)[number],
  passwordHash: string,
) {
  const domain = `${preset.code.toLowerCase()}.campusone.test`;
  const college = await prisma.institution.upsert({
    where: { code: preset.code },
    update: {
      name: preset.name,
      brandColor: preset.primaryColor,
      brandLogo: preset.logoSvg,
      email: preset.supportEmail,
      phone: preset.supportPhone,
      subtitle: preset.welcomeMessage,
      isActive: true,
      isDemo: true,
      isShowcaseApproved: false,
      lifecycleStatus: 'ACTIVE',
      accessPolicy: 'FULL',
    },
    create: {
      code: preset.code,
      name: preset.name,
      brandColor: preset.primaryColor,
      brandLogo: preset.logoSvg,
      email: preset.supportEmail,
      phone: preset.supportPhone,
      subtitle: preset.welcomeMessage,
      isActive: true,
      isDemo: true,
      isShowcaseApproved: false,
      lifecycleStatus: 'ACTIVE',
      accessPolicy: 'FULL',
    },
  });

  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.current_institution_id', ${college.id}, true)`;

    await tx.platformTenant.upsert({
      where: { institutionId: college.id },
      update: { subscriptionTier: 'ENTERPRISE', healthStatus: 'HEALTHY' },
      create: { institutionId: college.id, subscriptionTier: 'ENTERPRISE', healthStatus: 'HEALTHY' },
    });

    await tx.tenantBranding.upsert({
      where: { institutionId: college.id },
      update: {
        shortName: preset.shortName,
        tagline: preset.welcomeMessage,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        accentColor: preset.accentColor,
        logoDataUrl: preset.logoSvg,
        welcomeMessage: preset.welcomeMessage,
        supportEmail: preset.supportEmail,
        supportPhone: preset.supportPhone,
        address: `${preset.city} (Beta Sandbox Campus)`,
        universityAffiliation: 'Autonomous Sandbox University Model',
        accreditationDetails: 'Synthetic Beta Testing Environment',
        emailSignature: `${preset.name} • Powered by Campusone`,
        invoiceHeader: `${preset.name} — Tuition & Campus Billing`,
        receiptHeader: `${preset.name} — Official Sandbox Receipt`,
        certificateHeader: `${preset.name} — Academic Registry`,
      },
      create: {
        institutionId: college.id,
        shortName: preset.shortName,
        tagline: preset.welcomeMessage,
        primaryColor: preset.primaryColor,
        secondaryColor: preset.secondaryColor,
        accentColor: preset.accentColor,
        logoDataUrl: preset.logoSvg,
        welcomeMessage: preset.welcomeMessage,
        supportEmail: preset.supportEmail,
        supportPhone: preset.supportPhone,
        address: `${preset.city} (Beta Sandbox Campus)`,
        universityAffiliation: 'Autonomous Sandbox University Model',
        accreditationDetails: 'Synthetic Beta Testing Environment',
        emailSignature: `${preset.name} • Powered by Campusone`,
        invoiceHeader: `${preset.name} — Tuition & Campus Billing`,
        receiptHeader: `${preset.name} — Official Sandbox Receipt`,
        certificateHeader: `${preset.name} — Academic Registry`,
      },
    });

    if ((await tx.tenantBrandingRevision.count({ where: { institutionId: college.id } })) === 0) {
      await tx.tenantBrandingRevision.create({
        data: {
          institutionId: college.id,
          revisionNumber: 1,
          snapshotJson: {
            shortName: preset.shortName,
            primaryColor: preset.primaryColor,
            secondaryColor: preset.secondaryColor,
            accentColor: preset.accentColor,
            welcomeMessage: preset.welcomeMessage,
          },
          note: 'Initial beta sandbox brand baseline',
        },
      });
    }

    const enterprisePlan = await tx.subscriptionPlan.findUnique({ where: { code: 'ENTERPRISE' } });
    if (enterprisePlan) {
      await tx.tenantSubscription.upsert({
        where: { institutionId: college.id },
        update: { status: 'ACTIVE', planCode: 'ENTERPRISE', planId: enterprisePlan.id },
        create: {
          institutionId: college.id,
          planId: enterprisePlan.id,
          planCode: 'ENTERPRISE',
          billingCycle: 'ANNUAL',
          status: 'ACTIVE',
          contractPricePaise: 0,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 365 * 86400000),
        },
      });
    }

    for (const moduleKey of ALL_ENTITLEMENT_MODULES) {
      await tx.tenantEntitlement.upsert({
        where: { institutionId_moduleKey: { institutionId: college.id, moduleKey } },
        update: { enabled: true },
        create: { institutionId: college.id, moduleKey, enabled: true, source: 'BETA_SANDBOX' },
      });
    }

    await provision(tx, college);

    const roleDefs = await tx.roleDefinition.findMany({ where: { institutionId: college.id } });
    const roleMap = new Map(roleDefs.map((r) => [r.code, r.id]));

    const accounts: Array<{ prefix: string; name: string; role: Role }> = [
      { prefix: 'admin', name: `${preset.shortName} Super Admin`, role: Role.INSTITUTION_SUPER_ADMIN },
      { prefix: 'faculty', name: `${preset.shortName} Faculty Lead`, role: Role.FACULTY },
      { prefix: 'admissions', name: `${preset.shortName} Admission Officer`, role: Role.ADMISSION_OFFICER },
      { prefix: 'counsellor', name: `${preset.shortName} Counsellor`, role: Role.ADMISSION_COUNSELLOR },
      { prefix: 'student', name: `${preset.shortName} Sample Student`, role: Role.STUDENT },
    ];

    let studentUserId: string | undefined;
    let counsellorUserId: string | undefined;
    for (const acc of accounts) {
      const email = `${acc.prefix}@${domain}`;
      const u = await tx.user.upsert({
        where: { institutionId_email: { institutionId: college.id, email } },
        update: { role: acc.role, isActive: true, passwordHash },
        create: {
          institutionId: college.id,
          email,
          fullName: acc.name,
          role: acc.role,
          passwordHash,
          isActive: true,
        },
      });
      if (acc.role === Role.STUDENT) studentUserId = u.id;
      if (acc.role === Role.ADMISSION_COUNSELLOR) counsellorUserId = u.id;
      const roleId = roleMap.get(acc.role);
      if (roleId) {
        const existingAssign = await tx.userRoleAssignment.findFirst({
          where: { institutionId: college.id, userId: u.id, roleId },
        });
        if (!existingAssign) {
          await tx.userRoleAssignment.create({
            data: { institutionId: college.id, userId: u.id, roleId, isPrimary: true },
          });
        }
      }
    }

    const campus = await tx.campus.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'MAIN' } },
      update: {},
      create: { institutionId: college.id, name: `${preset.shortName} Main Campus`, code: 'MAIN' },
    });
    const dept = await tx.department.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'CSE' } },
      update: {},
      create: { institutionId: college.id, campusId: campus.id, name: 'Computer Science & Engineering', code: 'CSE' },
    });
    const prog = await tx.programme.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE' } },
      update: {},
      create: { institutionId: college.id, departmentId: dept.id, name: 'B.E. Computer Science & Engineering', code: 'BE-CSE', degreeLevel: 'UG' },
    });
    const course = await tx.course.upsert({
      where: { institutionId_code: { institutionId: college.id, code: 'BE-CSE' } },
      update: {},
      create: { institutionId: college.id, departmentId: dept.id, programmeId: prog.id, name: 'B.E. CSE', code: 'BE-CSE', durationYears: 4 },
    });
    const reg = await tx.regulation.upsert({
      where: { institutionId_name: { institutionId: college.id, name: 'R2024' } },
      update: {},
      create: { institutionId: college.id, name: 'R2024', year: 2024 },
    });
    const ay = await tx.academicYear.upsert({
      where: { institutionId_name: { institutionId: college.id, name: '2026-27' } },
      update: { isCurrent: true },
      create: { institutionId: college.id, name: '2026-27', startDate: new Date('2026-07-01'), endDate: new Date('2027-05-31'), isCurrent: true },
    });
    const existingBatch = await tx.batch.findFirst({ where: { institutionId: college.id, courseId: course.id } });
    const batch = existingBatch ?? (await tx.batch.create({
      data: { institutionId: college.id, courseId: course.id, regulationId: reg.id, startYear: 2026, endYear: 2030 },
    }));
    const section = await tx.section.upsert({
      where: { institutionId_batchId_name: { institutionId: college.id, batchId: batch.id, name: 'CSE-A' } },
      update: {},
      create: { institutionId: college.id, batchId: batch.id, name: 'CSE-A' },
    });

    const student = await tx.student.upsert({
      where: { institutionId_registerNumber: { institutionId: college.id, registerNumber: `${preset.code}-26001` } },
      update: {},
      create: {
        institutionId: college.id,
        userId: studentUserId,
        sectionId: section.id,
        registerNumber: `${preset.code}-26001`,
        fullName: `${preset.shortName} Priya Nair`,
        email: `student@${domain}`,
        phone: '+91-9000011001',
      },
    });

    if ((await tx.feeInvoice.count({ where: { institutionId: college.id } })) === 0) {
      await tx.feeInvoice.create({
        data: {
          institutionId: college.id,
          studentId: student.id,
          title: `${preset.shortName} Tuition Fee 2026-27`,
          amountPaise: 9500000,
          paidPaise: 4500000,
          status: 'PARTIAL',
          receiptNo: `${preset.code}-RCPT-101`,
        },
      });
    }

    if ((await tx.admissionEnquiry.count({ where: { institutionId: college.id } })) === 0) {
      await tx.admissionEnquiry.createMany({
        data: [
          {
            institutionId: college.id,
            applicantName: `${preset.shortName} Applicant Ananya`,
            email: `ananya.${preset.code.toLowerCase()}@example.test`,
            phone: '+91-9000022001',
            source: 'Official Website',
            quota: 'General Counselling',
            courseInterest: 'B.E. Computer Science & Engineering',
            cutoffScore: 184.5,
            city: preset.city,
            stage: EnquiryStage.NEW,
            counsellorId: counsellorUserId,
            applicationCode: `APP-${preset.code}-001`,
          },
          {
            institutionId: college.id,
            applicantName: `${preset.shortName} Applicant Vikram`,
            email: `vikram.${preset.code.toLowerCase()}@example.test`,
            phone: '+91-9000022002',
            source: 'Campus Visit',
            quota: 'Management',
            courseInterest: 'B.Tech. AI & Data Science',
            cutoffScore: 179.0,
            city: preset.city,
            stage: EnquiryStage.VISIT,
            counsellorId: counsellorUserId,
            applicationCode: `APP-${preset.code}-002`,
          },
        ],
      });
    }
  }, { timeout: 60000 });
}

async function main() {
  const passwordHash = await argon2.hash('CampusOne@123', { type: argon2.argon2id });
  for (const preset of BETA_INSTITUTION_PRESETS) {
    await seedDemoCollege(preset, passwordHash);
    console.log(`Seeded sandbox beta college: ${preset.code} (${preset.name})`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
