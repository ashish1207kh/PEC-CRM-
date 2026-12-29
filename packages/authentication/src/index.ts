export const BETA_DEMO_COLLEGE_CODES = new Set(['DEMO01', 'LAKE02', 'HORZ03']);

export function normalizeCollegeCode(input: string): string {
  return (input || '').trim().toUpperCase();
}

export function isValidCollegeCode(input: string): boolean {
  return /^[A-Z0-9][A-Z0-9-]{1,19}$/.test(normalizeCollegeCode(input));
}

export function normalizeDomainHost(rawHost: string): string {
  return (rawHost || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '');
}

export function isDemoCollegeCode(code: string): boolean {
  return BETA_DEMO_COLLEGE_CODES.has(normalizeCollegeCode(code));
}

export interface HostDomainConfig {
  corporateDomains: string[];
  platformDomains: string[];
  discoveryDomains: string[];
}

export function resolveConfiguredHostSurface(
  rawHost: string,
  config: HostDomainConfig,
): 'CORPORATE' | 'PLATFORM' | 'DISCOVERY' | 'TENANT_OR_PATH' {
  const host = normalizeDomainHost(rawHost);
  if (!host) return 'TENANT_OR_PATH';
  if (config.platformDomains.includes(host)) return 'PLATFORM';
  if (config.discoveryDomains.includes(host)) return 'DISCOVERY';
  if (config.corporateDomains.includes(host)) return 'CORPORATE';
  return 'TENANT_OR_PATH';
}
