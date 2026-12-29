import * as fs from 'node:fs';
import { createRequire } from 'node:module';
import * as path from 'node:path';

export interface SharpMetadata {
  width?: number;
  height?: number;
  format?: string;
}

export interface SharpPipeline {
  metadata(): Promise<SharpMetadata>;
  rotate(): SharpPipeline;
  resize(
    widthOrOptions: number | { width?: number; height?: number; fit?: string; withoutEnlargement?: boolean },
    height?: number,
    options?: { fit?: string; withoutEnlargement?: boolean },
  ): SharpPipeline;
  webp(options?: { quality?: number }): SharpPipeline;
  png(): SharpPipeline;
  toBuffer(): Promise<Buffer>;
}

export type SharpInput =
  | Buffer
  | { create: { width: number; height: number; channels: number; background: { r: number; g: number; b: number } } };

export type SharpFn = (input: SharpInput) => SharpPipeline;

const nodeRequire = createRequire(__filename);

function resolveSharpModule(): SharpFn {
  try {
    return nodeRequire('sharp') as SharpFn;
  } catch {
    const pnpmRoot = path.resolve(process.cwd(), '../../node_modules/.pnpm');
    if (fs.existsSync(pnpmRoot)) {
      const match = fs.readdirSync(pnpmRoot).find((dir) => dir.startsWith('sharp@'));
      if (match) {
        return nodeRequire(path.join(pnpmRoot, match, 'node_modules', 'sharp')) as SharpFn;
      }
    }
    throw new Error('Sharp image engine not found in workspace dependencies.');
  }
}

export const loadSharp: SharpFn = resolveSharpModule();
