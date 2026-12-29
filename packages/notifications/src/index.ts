import type { TenantBrandConfig } from '@campusone/branding';

export interface BrandedEmailEnvelope {
  subject: string;
  headerHtml: string;
  footerText: string;
  replyToEmail: string;
}

export function buildBrandedEmailEnvelope(
  brand: Pick<TenantBrandConfig, 'institutionName' | 'primaryColor' | 'supportEmail' | 'emailSignature' | 'websiteUrl'>,
  subject: string,
): BrandedEmailEnvelope {
  const safeName = brand.institutionName.replace(/[<>&"]/g, '');
  const safeColor = /^#[0-9a-f]{6}$/i.test(brand.primaryColor) ? brand.primaryColor : '#981A1E';
  const safeSignature = (brand.emailSignature || `${safeName} • Powered by Campusone`).replace(/[<>&"]/g, '');
  return {
    subject: `[${safeName}] ${subject}`,
    headerHtml: `<div style="border-top:4px solid ${safeColor};padding:12px 16px;font-family:Inter,Arial,sans-serif;font-weight:700;color:#0F172A">${safeName}</div>`,
    footerText: safeSignature,
    replyToEmail: brand.supportEmail || 'noreply@campusone.in',
  };
}
