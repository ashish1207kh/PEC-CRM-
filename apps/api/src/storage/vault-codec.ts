import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { gzip, gunzip } from 'node:zlib';
import { BadRequestException } from '@nestjs/common';

const compress = promisify(gzip);
const decompress = promisify(gunzip);
const suffix = '.campone-gz-v1';
export async function packUpload(buffer: Buffer, ext: string, enabled: boolean) {
  if (enabled && buffer.length >= 1024 && ['.txt', '.csv'].includes(ext)) {
    const bytes = await compress(buffer, { level: 6 });
    if (bytes.length < buffer.length * 0.95) return { bytes, suffix };
  }
  return { bytes: buffer, suffix: '' };
}
export async function unpackUpload(
  bytes: Buffer,
  record: { storageKey: string; sizeBytes: number; checksumSha256: string },
  limit: number,
) {
  const fail = (): never => {
    throw new BadRequestException('File integrity check failed. Please contact IT.');
  };
  if (record.sizeBytes < 1 || record.sizeBytes > limit || bytes.length > limit) return fail();
  const original = record.storageKey.endsWith(suffix)
    ? await decompress(bytes, { maxOutputLength: record.sizeBytes }).catch(fail)
    : bytes;
  if (
    original.length !== record.sizeBytes ||
    createHash('sha256').update(original).digest('hex') !== record.checksumSha256
  )
    return fail();
  return original;
}
