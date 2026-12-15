import fs from 'node:fs';
import path from 'node:path';
import { SCREEN_REGISTRY } from '../src/registry/screens';

const lines = [
  '# CampusOne — Screen Inventory (Generated from `src/registry/screens.ts`)',
  '',
  '| Screen ID | Role | Route | Title | Nav Group | Purpose | Phase |',
  '| :--- | :--- | :--- | :--- | :--- | :--- | :---: |',
  ...SCREEN_REGISTRY.map(
    (s) => `| **${s.id}** | ${s.role} | \`${s.route}\` | ${s.title} | ${s.navGroup} | ${s.purpose} | ${s.phase} |`,
  ),
  '',
  `Total screens registered: **${SCREEN_REGISTRY.length}**`,
];

fs.mkdirSync(path.resolve('docs/design'), { recursive: true });
fs.writeFileSync(path.resolve('docs/design/screens.md'), lines.join('\n') + '\n');
console.log(`Generated docs/design/screens.md with ${SCREEN_REGISTRY.length} screens.`);
