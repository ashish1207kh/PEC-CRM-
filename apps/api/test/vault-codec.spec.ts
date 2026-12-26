import { it, expect } from 'vitest';
import { packUpload, unpackUpload } from '../src/storage/vault-codec';
import { createHash } from 'node:crypto';
const buf = Buffer.from('course,section,period\n'.repeat(5000));
const meta = {
  sizeBytes: buf.length,
  checksumSha256: createHash('sha256').update(buf).digest('hex'),
  storageKey: 'legacy.txt',
};
it('round trips a smaller CSV, rejects incorrect metadata', async () => {
  const file = await packUpload(buf, '.csv', true);
  expect(file.bytes.length).toBeLessThan(buf.length);
  const record = { ...meta, storageKey: 'test' + file.suffix };
  expect((await unpackUpload(file.bytes, record, buf.length)).equals(buf)).toBe(true);
  await expect(unpackUpload(file.bytes, { ...record, sizeBytes: 1024 }, buf.length)).rejects.toThrow();
  await expect(
    unpackUpload(file.bytes, { ...record, checksumSha256: 'invalid' }, buf.length),
  ).rejects.toThrow();
});
it('preserves raw files and respects the write switch', async () => {
  expect((await packUpload(buf, '.txt', false)).suffix).toBe('');
  expect((await packUpload(buf, '.pdf', true)).suffix).toBe('');
  expect((await unpackUpload(buf, meta, buf.length)).equals(buf)).toBe(true);
});
