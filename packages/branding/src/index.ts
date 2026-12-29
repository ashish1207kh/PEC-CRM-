export interface TenantBrandConfig {
  code: string;
  institutionName: string;
  shortName: string;
  logoDataUrl: string | null;
  darkLogoDataUrl: string | null;
  faviconUrl: string | null;
  loginBgStyle: string | null;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  welcomeMessage: string | null;
  websiteUrl: string | null;
  supportEmail: string | null;
  supportPhone: string | null;
  address: string | null;
  universityAffiliation: string | null;
  accreditationDetails: string | null;
  emailSignature: string | null;
  invoiceHeader: string | null;
  receiptHeader: string | null;
  certificateHeader: string | null;
  idCardBranding: string | null;
  mobileBranding: string | null;
  revisionNumber?: number;
}

export const CAMPUSONE_CORPORATE_BRAND = {
  brandName: 'Campusone',
  headline: 'One platform for every campus.',
  primaryColor: '#981A1E',
  secondaryColor: '#555555',
  accentColor: '#EB8240',
  backgroundLight: '#FFFFFF',
  backgroundSubtle: '#F8FAFC',
  textPrimary: '#0F172A',
  supportEmail: 'hello@campusone.in',
} as const;

export function parseHexRgb(hex: string): [number, number, number] {
  const cleaned = (hex || '#981A1E').replace('#', '').trim();
  const full = cleaned.length === 3 ? cleaned.split('').map((c) => c + c).join('') : cleaned.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [152, 26, 30];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  const linear = [r, g, b].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function computeContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(parseHexRgb(hexA));
  const l2 = relativeLuminance(parseHexRgb(hexB));
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export function ensureAccessibleButtonForeground(bgHex: string): '#FFFFFF' | '#0F172A' {
  return computeContrastRatio(bgHex, '#FFFFFF') >= 4.5 ? '#FFFFFF' : '#0F172A';
}

export function mixWithWhite(hex: string, ratio = 0.92): string {
  const [r, g, b] = parseHexRgb(hex);
  const nr = Math.round(r + (255 - r) * ratio);
  const ng = Math.round(g + (255 - g) * ratio);
  const nb = Math.round(b + (255 - b) * ratio);
  return `#${[nr, ng, nb].map((x) => x.toString(16).padStart(2, '0')).join('')}`;
}

export function generateBrandCssVariables(brand: Partial<TenantBrandConfig>): Record<string, string> {
  const primary = /^#[0-9a-f]{6}$/i.test(brand.primaryColor || '') ? brand.primaryColor! : '#981A1E';
  const secondary = /^#[0-9a-f]{6}$/i.test(brand.secondaryColor || '') ? brand.secondaryColor! : '#555555';
  const accent = /^#[0-9a-f]{6}$/i.test(brand.accentColor || '') ? brand.accentColor! : '#EB8240';
  return {
    '--primary': primary,
    '--secondary': secondary,
    '--muted': secondary,
    '--accent-orange': accent,
    '--highlight': accent,
    '--selected': mixWithWhite(primary, 0.92),
    '--focus-ring': primary,
    '--chart-1': primary,
    '--chart-2': secondary,
    '--chart-3': accent,
    '--primary-foreground': ensureAccessibleButtonForeground(primary),
  };
}

export function buildInlineLogoSvg(monogram: string, bgColor: string, accentColor: string): string {
  const m = monogram.slice(0, 4).toUpperCase().replace(/[^A-Z0-9]/g, '') || 'CO';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" rx="18" fill="${bgColor}"/><circle cx="76" cy="20" r="9" fill="${accentColor}"/><text x="48" y="59" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="28" font-weight="700" fill="#FFFFFF">${m}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface BetaPresetInstitution {
  code: string;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  welcomeMessage: string;
  supportEmail: string;
  supportPhone: string;
  logoSvg: string;
}

export const BETA_INSTITUTION_PRESETS: BetaPresetInstitution[] = [
  {
    code: 'DEMO01',
    name: 'Campusone Demo Engineering College',
    shortName: 'CDEC',
    city: 'Chennai, Tamil Nadu',
    primaryColor: '#1E3A8A',
    secondaryColor: '#475569',
    accentColor: '#0F766E',
    welcomeMessage: 'Autonomous Engineering Sandbox • Academic Year 2026–27',
    supportEmail: 'helpdesk@demo01.campusone.test',
    supportPhone: '+91-44-0100-1001',
    logoSvg: buildInlineLogoSvg('CD', '#1E3A8A', '#0F766E'),
  },
  {
    code: 'LAKE02',
    name: 'Lakeview Institute of Technology',
    shortName: 'LIT',
    city: 'Coimbatore, Tamil Nadu',
    primaryColor: '#0F766E',
    secondaryColor: '#334155',
    accentColor: '#D97706',
    welcomeMessage: 'Lakeview Unified Campus ERP & Admissions Workspace',
    supportEmail: 'support@lake02.campusone.test',
    supportPhone: '+91-422-0100-2002',
    logoSvg: buildInlineLogoSvg('LIT', '#0F766E', '#D97706'),
  },
  {
    code: 'HORZ03',
    name: 'Horizon College of Engineering',
    shortName: 'HCE',
    city: 'Bengaluru, Karnataka',
    primaryColor: '#6D28D9',
    secondaryColor: '#475569',
    accentColor: '#EC4899',
    welcomeMessage: 'Horizon Autonomous Engineering Portal & CRM Suite',
    supportEmail: 'campusdesk@horz03.campusone.test',
    supportPhone: '+91-80-0100-3003',
    logoSvg: buildInlineLogoSvg('HCE', '#6D28D9', '#EC4899'),
  },
];
