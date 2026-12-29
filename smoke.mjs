import assert from 'node:assert/strict';

const [web, api] = process.argv.slice(2);
if (!web || !api) {
  console.error('Usage: node smoke.mjs https://<vercel-staging-origin> https://<railway-api-origin>');
  process.exit(1);
}

for (const origin of [web, api]) {
  const u = new URL(origin);
  assert(u.protocol === 'https:' || (u.hostname === 'localhost' || u.hostname === '127.0.0.1'), `Origin must be https:// in cloud (${origin})`);
  assert(u.origin === origin.replace(/\/+$/, ''), `Pass pure origin without path: ${origin}`);
}

for (const origin of [api, web]) {
  const res = await fetch(`${origin}/api/v1/health`, { redirect: 'error', signal: AbortSignal.timeout(15000) });
  assert.equal(res.status, 200, `${origin}/api/v1/health returned ${res.status}`);
  const data = await res.json();
  assert.equal(data.service, 'campusone-api');
}

const login = await fetch(`${web}/login`);
assert.equal(login.status, 200);
assert.match(await login.text(), /CampusOne/i);
console.log('Cloud staging health & login surface checks passed. Authenticated staging journeys must also run.');
