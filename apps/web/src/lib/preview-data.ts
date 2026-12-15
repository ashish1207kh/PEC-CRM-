import { Role, ROLE_DISPLAY_NAMES } from '@campusone/shared-types';
import { StudentRepo } from '../data/repos';
import { SCREEN_REGISTRY } from '../registry/screens';

export const SAMPLE_ROSTER_60 = StudentRepo.list();
export const SAMPLE_AI_SCAN_ROWS = [
  { id: '1', regNo: '111423104001', student: 'Aarav Krishnan', extracted: 88, confidence: 0.97 },
  { id: '2', regNo: '111423104002', student: 'Divya Ramesh', extracted: 64, confidence: 0.68 },
  { id: '3', regNo: '111423104003', student: 'Karthik Subramanian', extracted: 91, confidence: 0.95 },
  { id: '4', regNo: '111423104004', student: 'Sneha Murugan', extracted: 52, confidence: 0.72 },
];

export type PreviewState =
  | 'ready'
  | 'loading'
  | 'empty'
  | 'error'
  | 'success'
  | 'no-permission'
  | 'not-on-campus'
  | 'server-unreachable'
  | 'session-expired'
  | 'unsaved-changes'
  | 'record-locked'
  | 'changed-by-someone-else'
  | 'partial-import-failure';

export interface NavEntry {
  id: string;
  screenId: string;
  label: string;
  bottomNav?: boolean;
}

export const ROLE_LABELS: Record<Role, string> = ROLE_DISPLAY_NAMES;

export const ROLE_NAV: Record<Role, NavEntry[]> = (Object.values(Role) as Role[]).reduce(
  (acc, r) => {
    const items = SCREEN_REGISTRY.filter((s) => s.role === r);
    acc[r] = items.map((s) => ({
      id: s.route.split('/').filter(Boolean)[1] || 'overview',
      screenId: s.id,
      label: s.title,
      bottomNav: s.bottomNav,
    }));
    return acc;
  },
  {} as Record<Role, NavEntry[]>,
);
