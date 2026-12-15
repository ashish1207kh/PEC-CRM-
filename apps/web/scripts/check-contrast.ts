import fs from 'node:fs';
import path from 'node:path';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const pairs = [
  { theme: 'Light', name: 'Text on Background', fg: '#0F172A', bg: '#F8FAFC', min: 4.5 },
  { theme: 'Light', name: 'Text on Surface', fg: '#0F172A', bg: '#FFFFFF', min: 4.5 },
  { theme: 'Light', name: 'Muted on Surface', fg: '#475569', bg: '#FFFFFF', min: 4.5 },
  { theme: 'Light', name: 'Muted on Background', fg: '#475569', bg: '#F8FAFC', min: 4.5 },
  { theme: 'Light', name: 'White on Brand Primary (#981A1E)', fg: '#FFFFFF', bg: '#981A1E', min: 4.5 },
  { theme: 'Light', name: 'Brand Primary Text on Surface (#981A1E)', fg: '#981A1E', bg: '#FFFFFF', min: 4.5 },
  { theme: 'Light', name: 'White on Brand Accent (#110C2D)', fg: '#FFFFFF', bg: '#110C2D', min: 4.5 },
  { theme: 'Light', name: 'White on Success (#15803D)', fg: '#FFFFFF', bg: '#15803D', min: 4.5 },
  { theme: 'Light', name: 'White on Warning (#B45309)', fg: '#FFFFFF', bg: '#B45309', min: 4.5 },
  { theme: 'Light', name: 'White on Danger (#B91C1C)', fg: '#FFFFFF', bg: '#B91C1C', min: 4.5 },
  { theme: 'Dark', name: 'Text on Background', fg: '#F8FAFC', bg: '#0F172A', min: 4.5 },
  { theme: 'Dark', name: 'Text on Surface', fg: '#F8FAFC', bg: '#1E293B', min: 4.5 },
  { theme: 'Dark', name: 'Muted on Surface', fg: '#94A3B8', bg: '#1E293B', min: 4.5 },
  { theme: 'Dark', name: 'Muted on Background', fg: '#94A3B8', bg: '#0F172A', min: 4.5 },
  { theme: 'Dark', name: 'White on Brand Primary (#981A1E)', fg: '#FFFFFF', bg: '#981A1E', min: 4.5 },
  { theme: 'Dark', name: 'White on Derived Accent (#312E81)', fg: '#FFFFFF', bg: '#312E81', min: 4.5 },
  { theme: 'Dark', name: 'Success on Dark Surface', fg: '#4ADE80', bg: '#1E293B', min: 4.5 },
  { theme: 'Dark', name: 'Warning on Dark Surface', fg: '#FBBF24', bg: '#1E293B', min: 4.5 },
  { theme: 'Dark', name: 'Danger on Dark Surface', fg: '#F87171', bg: '#1E293B', min: 4.5 },
];

const lines = [
  '# CampusOne — WCAG 2.2 AA Contrast Report (PEC Brand Palette)',
  '',
  '| Theme | Pair | Foreground | Background | Ratio | Threshold | Result |',
  '| :--- | :--- | :--- | :--- | :---: | :---: | :---: |',
];

let allPass = true;
for (const p of pairs) {
  const ratio = contrast(p.fg, p.bg);
  const pass = ratio >= p.min;
  if (!pass) allPass = false;
  lines.push(`| ${p.theme} | ${p.name} | \`${p.fg}\` | \`${p.bg}\` | **${ratio.toFixed(2)}:1** | ${p.min}:1 | ${pass ? 'PASS' : 'FAIL'} |`);
}

lines.push('', `Overall Status: **${allPass ? 'ALL PAIRS PASS WCAG 2.2 AA' : 'FAIL'}**`);
fs.mkdirSync(path.resolve('docs/design'), { recursive: true });
fs.writeFileSync(path.resolve('docs/design/contrast-report.md'), lines.join('\n') + '\n');
console.log(lines.join('\n'));
if (!allPass) process.exit(1);
