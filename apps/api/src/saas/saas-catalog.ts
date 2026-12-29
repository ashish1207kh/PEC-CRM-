export interface PlanBlueprint {
  code: string;
  name: string;
  description: string;
  monthlyPricePaise: number;
  annualPricePaise: number;
  perStudentPaise: number;
  studentLimit: number;
  staffLimit: number;
  storageQuotaGb: number;
  apiMonthlyLimit: number;
  aiMonthlyQueries: number;
  emailAllowance: number;
  smsAllowance: number;
  whatsappAllowance: number;
  customDomainAllowed: boolean;
  trialDays: number;
  gracePeriodDays: number;
  supportPriority: string;
  modules: string[];
}

export const ALL_ENTITLEMENT_MODULES = [
  'crm',
  'marketing',
  'students',
  'people',
  'setup',
  'timetable',
  'attendance',
  'marks',
  'results',
  'ai_marks',
  'fees',
  'library',
  'hostel',
  'transport',
  'mess',
  'placement',
  'complaints',
  'certificates',
  'grc',
  'reports',
  'devices',
  'campchamp',
  'analytics',
  'storage',
] as const;

// Security, governance, auth, RBAC, and tenant self-service are NEVER disabled on downgrade
export const ALWAYS_ENABLED_CORE_MODULES = new Set([
  'auth',
  'rbac',
  'policies',
  'audit',
  'platform',
  'tenant',
]);

export const DEFAULT_PLAN_BLUEPRINTS: PlanBlueprint[] = [
  {
    code: 'TRIAL',
    name: 'Free Trial (Draft)',
    description: '14-day isolated college evaluation sandbox up to 100 students with limited AI & storage.',
    monthlyPricePaise: 0,
    annualPricePaise: 0,
    perStudentPaise: 0,
    studentLimit: 100,
    staffLimit: 25,
    storageQuotaGb: 5,
    apiMonthlyLimit: 50000,
    aiMonthlyQueries: 250,
    emailAllowance: 500,
    smsAllowance: 0,
    whatsappAllowance: 0,
    customDomainAllowed: false,
    trialDays: 14,
    gracePeriodDays: 3,
    supportPriority: 'STANDARD',
    modules: ['crm', 'students', 'people', 'setup', 'timetable', 'attendance', 'marks', 'results', 'fees', 'complaints', 'storage', 'campchamp'],
  },
  {
    code: 'STARTER',
    name: 'Starter (Draft)',
    description: 'Core admissions CRM, attendance, marks, and student fee workflows up to 1,000 students.',
    monthlyPricePaise: 1500000,
    annualPricePaise: 15000000,
    perStudentPaise: 1500,
    studentLimit: 1000,
    staffLimit: 120,
    storageQuotaGb: 50,
    apiMonthlyLimit: 250000,
    aiMonthlyQueries: 1500,
    emailAllowance: 5000,
    smsAllowance: 500,
    whatsappAllowance: 1000,
    customDomainAllowed: false,
    trialDays: 14,
    gracePeriodDays: 7,
    supportPriority: 'STANDARD',
    modules: ['crm', 'students', 'people', 'setup', 'timetable', 'attendance', 'marks', 'results', 'fees', 'complaints', 'certificates', 'reports', 'storage', 'campchamp'],
  },
  {
    code: 'PROFESSIONAL',
    name: 'Professional (Draft)',
    description: 'Full academic ERP, Admissions CRM, Digital Marketing, Library, Hostel, Transport & AI Marksheet recognition.',
    monthlyPricePaise: 3500000,
    annualPricePaise: 35000000,
    perStudentPaise: 1200,
    studentLimit: 3000,
    staffLimit: 350,
    storageQuotaGb: 200,
    apiMonthlyLimit: 1000000,
    aiMonthlyQueries: 6000,
    emailAllowance: 20000,
    smsAllowance: 2000,
    whatsappAllowance: 5000,
    customDomainAllowed: true,
    trialDays: 14,
    gracePeriodDays: 10,
    supportPriority: 'PRIORITY',
    modules: [...ALL_ENTITLEMENT_MODULES],
  },
  {
    code: 'ENTERPRISE',
    name: 'Enterprise (Draft)',
    description: 'Autonomous campus suite with custom domain SSL, GRC audit hub, hardware biometric adapters & SLA.',
    monthlyPricePaise: 6500000,
    annualPricePaise: 65000000,
    perStudentPaise: 1000,
    studentLimit: 5000,
    staffLimit: 600,
    storageQuotaGb: 500,
    apiMonthlyLimit: 3000000,
    aiMonthlyQueries: 15000,
    emailAllowance: 50000,
    smsAllowance: 5000,
    whatsappAllowance: 15000,
    customDomainAllowed: true,
    trialDays: 14,
    gracePeriodDays: 14,
    supportPriority: 'DEDICATED',
    modules: [...ALL_ENTITLEMENT_MODULES],
  },
  {
    code: 'ENTERPRISE_PLUS',
    name: 'Enterprise Plus (Draft)',
    description: 'Multi-campus flagship capacity up to 10,000 students with dedicated infrastructure & white-label options.',
    monthlyPricePaise: 11000000,
    annualPricePaise: 110000000,
    perStudentPaise: 850,
    studentLimit: 10000,
    staffLimit: 1200,
    storageQuotaGb: 1500,
    apiMonthlyLimit: 10000000,
    aiMonthlyQueries: 40000,
    emailAllowance: 150000,
    smsAllowance: 15000,
    whatsappAllowance: 40000,
    customDomainAllowed: true,
    trialDays: 30,
    gracePeriodDays: 14,
    supportPriority: '24X7_SLA',
    modules: [...ALL_ENTITLEMENT_MODULES],
  },
  {
    code: 'CUSTOM',
    name: 'Custom Institutional Plan',
    description: 'Negotiated multi-year university group agreement with custom quotas and dedicated DB-per-tenant support.',
    monthlyPricePaise: 0,
    annualPricePaise: 0,
    perStudentPaise: 0,
    studentLimit: 25000,
    staffLimit: 3000,
    storageQuotaGb: 4000,
    apiMonthlyLimit: 25000000,
    aiMonthlyQueries: 100000,
    emailAllowance: 500000,
    smsAllowance: 50000,
    whatsappAllowance: 100000,
    customDomainAllowed: true,
    trialDays: 30,
    gracePeriodDays: 30,
    supportPriority: 'DEDICATED',
    modules: [...ALL_ENTITLEMENT_MODULES],
  },
];

export const DEFAULT_ADDONS = [
  { code: 'ADDON_AI_MARKSHEET', name: 'AI Marksheet Recognition Pack', description: 'Additional 5,000 OCR marksheet pages/month with human review queue.', chargeType: 'RECURRING', monthlyPricePaise: 500000, oneTimePricePaise: 0, unitCostPaise: 90000 },
  { code: 'ADDON_CAMPCHAMP_PRO', name: 'Advanced CampChamp Knowledge Pack', description: 'Custom college document index & multilingual voice queries.', chargeType: 'RECURRING', monthlyPricePaise: 400000, oneTimePricePaise: 0, unitCostPaise: 80000 },
  { code: 'ADDON_STORAGE_100GB', name: 'Additional 100 GB Private Vault', description: 'Encrypted storage extension for documents, receipts and scans.', chargeType: 'RECURRING', monthlyPricePaise: 250000, oneTimePricePaise: 0, unitCostPaise: 60000 },
  { code: 'ADDON_ANALYTICS', name: 'Premium Executive Analytics', description: 'Board-ready accreditation, NAAC/NBA outcome & placement dashboards.', chargeType: 'RECURRING', monthlyPricePaise: 450000, oneTimePricePaise: 0, unitCostPaise: 50000 },
  { code: 'ADDON_WHITELABEL', name: 'White-Labelled Web & Mobile Apps', description: 'Institution app store listing and full custom domain branding.', chargeType: 'RECURRING', monthlyPricePaise: 1200000, oneTimePricePaise: 2500000, unitCostPaise: 250000 },
  { code: 'ADDON_EXTRA_CAMPUS', name: 'Additional Affiliated Campus', description: 'Link an additional satellite campus under one management hierarchy.', chargeType: 'RECURRING', monthlyPricePaise: 1000000, oneTimePricePaise: 0, unitCostPaise: 180000 },
  { code: 'ADDON_ONBOARDING_MIGRATION', name: 'Legacy Data Migration & On-Site Training', description: 'One-time CSV/Excel student/faculty historical import and staff workshops.', chargeType: 'ONE_TIME', monthlyPricePaise: 0, oneTimePricePaise: 3500000, unitCostPaise: 1200000 },
  { code: 'ADDON_WEBSITE_DEV', name: 'College Public Website Package', description: 'Customized institutional website connected directly to Admissions CRM.', chargeType: 'ONE_TIME', monthlyPricePaise: 0, oneTimePricePaise: 4500000, unitCostPaise: 1500000 },
  { code: 'ADDON_DEDICATED_INFRA', name: 'Dedicated Database & Private Cloud Node', description: 'Contractual single-tenant PostgreSQL instance and backup bucket.', chargeType: 'RECURRING', monthlyPricePaise: 2500000, oneTimePricePaise: 0, unitCostPaise: 1100000 },
];

export const DEFAULT_PROVIDER_COSTS = [
  { costKey: 'INFRA_APP_HOSTING', category: 'INFRASTRUCTURE', label: 'Application Hosting (Vercel + Railway API)', unitName: 'per-college-month', unitCostPaise: 0, monthlyFixedPaise: 120000 },
  { costKey: 'INFRA_DATABASE_REDIS', category: 'INFRASTRUCTURE', label: 'PostgreSQL 16 + Redis Cache Share', unitName: 'per-college-month', unitCostPaise: 0, monthlyFixedPaise: 110000 },
  { costKey: 'STORAGE_GB_MONTH', category: 'STORAGE', label: 'Encrypted Object Vault & Backup Storage', unitName: 'per-gb-month', unitCostPaise: 1200, monthlyFixedPaise: 30000 },
  { costKey: 'COMMS_EMAIL_UNIT', category: 'COMMUNICATIONS', label: 'Transactional Email Delivery', unitName: 'per-1000-emails', unitCostPaise: 8500, monthlyFixedPaise: 0 },
  { costKey: 'COMMS_SMS_UNIT', category: 'COMMUNICATIONS', label: 'DLT Transactional SMS', unitName: 'per-sms', unitCostPaise: 22, monthlyFixedPaise: 0 },
  { costKey: 'COMMS_WHATSAPP_UNIT', category: 'COMMUNICATIONS', label: 'WhatsApp Business Template Message', unitName: 'per-msg', unitCostPaise: 80, monthlyFixedPaise: 0 },
  { costKey: 'AI_CAMPCHAMP_QUERY', category: 'AI', label: 'CampChamp LLM Escalation Query', unitName: 'per-query', unitCostPaise: 15, monthlyFixedPaise: 0 },
  { costKey: 'AI_OCR_PAGE', category: 'AI', label: 'AI Marksheet OCR Scan Page', unitName: 'per-page', unitCostPaise: 45, monthlyFixedPaise: 50000 },
  { costKey: 'SUPPORT_ALLOCATION', category: 'SUPPORT', label: 'Customer Engineering Support Overhead', unitName: 'per-college-month', unitCostPaise: 0, monthlyFixedPaise: 150000 },
];

export function computeRecommendedPricePaise(directCostPaise: number, targetMarginBps: number): number {
  const safeMargin = Math.min(Math.max(targetMarginBps, 0), 9500);
  const denomBps = 10000 - safeMargin;
  return Math.round((directCostPaise * 10000) / denomBps);
}

export function buildForecastTrajectory(params: {
  initialColleges: number;
  avgMonthlyFeePaise: number;
  avgDiscountBps: number;
  monthlyGrowthBps: number;
  monthlyChurnBps: number;
  infraMonthlyPaise: number;
  payrollMonthlyPaise: number;
  marketingMonthlyPaise: number;
  commsAiMonthlyPaise: number;
  otherOpexMonthlyPaise: number;
  cacPaise: number;
  months?: number;
}) {
  const months = params.months ?? 36;
  const rows: Array<{
    month: number;
    colleges: number;
    grossRevenuePaise: number;
    opexPaise: number;
    operatingProfitPaise: number;
    cumulativeCashPaise: number;
  }> = [];

  let floatColleges = Math.max(1, params.initialColleges);
  let colleges = Math.round(floatColleges);
  let cumulativeCashPaise = 0;
  const effectiveMonthlyPricePaise = Math.round((params.avgMonthlyFeePaise * (10000 - params.avgDiscountBps)) / 10000);

  for (let m = 1; m <= months; m++) {
    const netGrowthRate = (params.monthlyGrowthBps - params.monthlyChurnBps) / 10000;
    const prevColleges = colleges;
    floatColleges = Math.max(1, floatColleges * (1 + netGrowthRate));
    colleges = Math.round(floatColleges);
    const newAcquisitions = Math.max(0, colleges - prevColleges);

    const grossRevenuePaise = colleges * effectiveMonthlyPricePaise;
    const variableInfraPaise = colleges * Math.round(params.infraMonthlyPaise / Math.max(1, params.initialColleges));
    const opexPaise =
      variableInfraPaise +
      params.payrollMonthlyPaise +
      params.marketingMonthlyPaise +
      params.commsAiMonthlyPaise +
      params.otherOpexMonthlyPaise +
      newAcquisitions * params.cacPaise;
    const operatingProfitPaise = grossRevenuePaise - opexPaise;
    cumulativeCashPaise += operatingProfitPaise;
    rows.push({
      month: m,
      colleges,
      grossRevenuePaise,
      opexPaise,
      operatingProfitPaise,
      cumulativeCashPaise,
    });
  }

  const fixedOpex =
    params.payrollMonthlyPaise + params.marketingMonthlyPaise + params.otherOpexMonthlyPaise;
  const contributionPerCollege = Math.max(
    1,
    effectiveMonthlyPricePaise - Math.round((params.infraMonthlyPaise + params.commsAiMonthlyPaise) / Math.max(1, params.initialColleges)),
  );
  const breakEvenColleges = Math.ceil(fixedOpex / contributionPerCollege);
  const paybackMonths = effectiveMonthlyPricePaise > 0 ? Math.ceil(params.cacPaise / contributionPerCollege) : 0;

  return {
    breakEvenColleges,
    paybackMonths,
    effectiveMonthlyPricePaise,
    year3Summary: rows[Math.min(35, rows.length - 1)],
    year5Summary: rows[rows.length - 1],
    trajectory: rows,
  };
}
