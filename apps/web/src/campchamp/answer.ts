import model from './model.json';

export type Page = { route: string; title: string; friendlyHint: string };
type Topic = {
  title: string;
  paths: string[];
  answer: string;
  weights: Record<string, number | undefined>;
};
const topics: Topic[] = model.topics;
const idf: Record<string, number> = model.idf;
const specific: Record<string, string> = {
  '/faculty/attendance':
    'Choose the class and subject. Mark anyone absent, check the count, then submit.',
  '/student/attendance':
    'Check your attendance by subject. To check in during a live session, use the QR option.',
  '/parent/attendance': 'Check the linked student’s attendance and look for shortage alerts.',
  '/hod/attendance': 'Check department attendance and review pending corrections.',
  '/accounts': 'Find the student, check the fee and confirm the amount before collecting payment.',
};
export function reply(q: string, pages: Page[], inside: boolean) {
  const find = (route: string) => pages.find((p) => p.route === route);
  const fallback = find('/tickets') || find('/help') || find('/contact');
  const clean = q.toLowerCase().trim();
  if (/^(hello|hi|hey|help|vanakkam)[!. ]*$/.test(clean))
    return { text: 'Hi! Pick a shortcut or ask where to find a page.', page: undefined };
  const exact = pages.find((p) => p.title.toLowerCase() === clean);
  const grams = new Set<string>();
  for (const token of clean.match(/[a-z0-9]+/g) || []) {
    if (
      [
        'how',
        'what',
        'where',
        'when',
        'can',
        'find',
        'does',
        'please',
        'show',
        'the',
        'for',
        'are',
        'see',
        'you',
        'want',
        'need',
        'and',
      ].includes(token)
    )
      continue;
    const word = ' ' + token + ' ';
    for (let i = 0; i < word.length - 2; i++) grams.add(word.slice(i, i + 3));
  }
  let norm = 0;
  for (const f of grams) norm += (idf[f] || 3) ** 2;
  const ranked = topics
    .map((t) => {
      let dot = 0;
      for (const f of grams) dot += (idf[f] || 0) * (t.weights[f] || 0);
      return {
        t,
        score: dot / Math.sqrt(norm || 1),
        page: pages.find((p) => t.paths.includes(p.route)),
      };
    })
    .sort((a, b) => b.score - a.score);
  const top = ranked.find((x) => x.page || (inside && x.t.paths.includes('@portal')));
  if (
    top &&
    top.score >= 0.29 &&
    top.score >= ranked[0].score * 0.68 &&
    (!exact || exact === top.page)
  ) {
    return { text: specific[top.page?.route || ''] || top.t.answer, page: top.page };
  }
  const direct = exact || pages.find((p) => p.title.length > 4 && clean.includes(p.title.toLowerCase()));
  if (direct) return { text: direct.friendlyHint, page: direct };
  return {
    text: inside
      ? 'I’m not sure. Try a page name, or ask your college for help.'
      : 'I can guide you around Campusone. Sign in for your own records or contact the college.',
    page: fallback,
  };
}
