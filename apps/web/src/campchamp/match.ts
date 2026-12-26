import { CATALOG_MODULES } from '@campusone/shared-types';
const aliases: Record<string, RegExp> = {
  W02: /\bmfa\b|two.step sign/,
  W03: /provisioning/,
  W07: /access requests?/,
  W09: /teaching assignments?/,
  W10: /website pages?/,
  W11: /announcements?/,
  W12: /my workspaces?/,
  A02: /guardian links?/,
  A05: /curriculum/,
  A07: /learning resources?/,
  A08: /submissions?/,
  A09: /mentoring|advising notes?/,
  A11: /\brfid\b|qr check/,
  A12: /attendance (correction|fix)/,
  A14: /marksheet uploads?|ai scan/,
  A15: /draft marks/,
  A16: /marks (in|under) review/,
  A18: /reopen requests?/,
  A20: /academic outcomes?/,
  C02: /campaign spend/,
  C03: /campaign imports?/,
  C04: /conversion funnel/,
  C05: /new (leads|enquiries)/,
  C06: /active assignments?/,
  C07: /pipeline|lead stages/,
  C08: /call history|counselling notes/,
  C10: /opt.out|suppression/,
  C11: /applicant documents?/,
  C12: /handoff/,
  C13: /admitted enquiries/,
  C14: /admissions? (imports?|exports?)/,
  F01: /fee structures?/,
  F03: /counter collections?/,
  F04: /receipts?/,
  F05: /refund|fee adjustments?/,
  F06: /reconciliation/,
  S01: /student lookup/,
  S03: /borrowed|loans?|books? due|books? to return/,
  S07: /campus requests?/,
  S09: /placement (registrations?|applications?)/,
  S10: /my grievances?/,
  S11: /assigned cases/,
  S13: /support tickets?/,
  S14: /service desk/,
  S15: /campus operations/,
  G02: /control tests?/,
  G04: /attestations?/,
  G06: /expired exceptions?/,
  G10: /backup|restore evidence/,
  G11: /consent|privacy requests?/,
  G12: /monitoring/,
  G13: /governance summary/,
};
export function matchModule(question: string) {
  const q = question.toLowerCase().trim();
  const m = CATALOG_MODULES.find(
    (x) => x.name.toLowerCase() === q || new RegExp('\\b' + x.code + '\\b', 'i').test(q),
  );
  if (m) return m;
  if (/\b(how|where|help|add|delete|edit|download|approve|submit|upload|reset|pay)\b/.test(q))
    return;
  const hits = CATALOG_MODULES.filter((x) => aliases[x.code]?.test(q));
  return hits.length === 1 ? hits[0] : undefined;
}
