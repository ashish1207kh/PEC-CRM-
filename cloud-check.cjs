const raw = process.env.API_BACKEND_URL;
if (!raw) {
  throw new Error('Set API_BACKEND_URL to the Railway HTTPS API origin before building for cloud staging.');
}
const u = new URL(raw);
if (u.protocol !== 'https:' || u.origin !== raw.replace(/\/+$/, '') || u.hostname === 'localhost' || u.hostname === '127.0.0.1') {
  throw new Error(`Invalid API_BACKEND_URL (${raw}). Must be an HTTPS non-localhost origin without trailing path.`);
}
console.log(`cloud-check passed: proxying /api/v1/* to ${u.origin}`);
