import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { withClientIp, applyEnv, parseRange, fetchAsset } from '../worker/request.js';

function headerRules(text) {
  const rules = new Map();
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) { current = null; continue; }
    if (!/^\s/.test(line)) { current = line.trim(); rules.set(current, []); }
    else if (current) rules.get(current).push(line.trim());
  }
  return rules;
}

test('Worker copies string bindings and secrets from env into process.env', () => {
  const keys = ['TURSO_DATABASE_URL', 'VAPID_PRIVATE_KEY', 'ADMIN_PASSWORD_SYNC'];
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    delete process.env.TURSO_DATABASE_URL;
    delete process.env.VAPID_PRIVATE_KEY;
    delete process.env.ADMIN_PASSWORD_SYNC;
    applyEnv({
      TURSO_DATABASE_URL: 'libsql://example.turso.io',
      VAPID_PRIVATE_KEY: 'secret-value',
      ADMIN_PASSWORD_SYNC: 'true',
      ASSETS: { fetch() {} },
    });
    assert.equal(process.env.TURSO_DATABASE_URL, 'libsql://example.turso.io');
    assert.equal(process.env.VAPID_PRIVATE_KEY, 'secret-value');
    assert.equal(process.env.ADMIN_PASSWORD_SYNC, 'true');
    assert.equal(process.env.ASSETS, undefined);
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});

test('Worker API requests use the Cloudflare visitor IP and ignore spoofed X-Forwarded-For', () => {
  const original = new Request('https://alexeirojas.com/api/auth/login', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.9', 'x-forwarded-for': '198.51.100.77' },
    body: '{}',
  });
  const forwarded = withClientIp(original);
  assert.equal(forwarded.headers.get('x-forwarded-for'), '203.0.113.9');
  assert.equal(forwarded.method, 'POST');
  assert.equal(forwarded.headers.get('content-type'), 'application/json');
});

test('Worker API requests without CF-Connecting-IP drop any client X-Forwarded-For', () => {
  const original = new Request('https://alexeirojas.com/api/enquiries', {
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.77' },
    body: '{}',
  });
  const forwarded = withClientIp(original);
  assert.equal(forwarded.headers.get('x-forwarded-for'), null);
});

test('Byte-range parser handles single, open and suffix ranges', () => {
  assert.deepEqual(parseRange('bytes=0-3', 10), { start: 0, end: 3 });
  assert.deepEqual(parseRange('bytes=5-', 10), { start: 5, end: 9 });
  assert.deepEqual(parseRange('bytes=-3', 10), { start: 7, end: 9 });
  assert.deepEqual(parseRange('bytes=8-50', 10), { start: 8, end: 9 });
  assert.equal(parseRange('bytes=10-', 10), 'unsatisfiable');
  assert.equal(parseRange('bytes=-0', 10), 'unsatisfiable');
  assert.equal(parseRange('bytes=4-2', 10), null);
  assert.equal(parseRange('bytes=0-1,4-5', 10), null);
  assert.equal(parseRange('items=0-1', 10), null);
  assert.equal(parseRange(null, 10), null);
});

function mockAssets(text) {
  const seen = [];
  return {
    seen,
    async fetch(request) {
      seen.push(request);
      if (request.method === 'HEAD') return new Response(null, { status: 200, headers: { 'content-type': 'video/mp4', 'content-length': String(text.length) } });
      return new Response(text, { status: 200, headers: { 'content-type': 'video/mp4' } });
    },
  };
}

test('Static assets answer byte-range requests with 206 so Safari can play video', async () => {
  const assets = mockAssets('0123456789');
  const partial = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4', { headers: { range: 'bytes=2-5' } }), assets);
  assert.equal(partial.status, 206);
  assert.equal(partial.headers.get('content-range'), 'bytes 2-5/10');
  assert.equal(partial.headers.get('content-length'), '4');
  assert.equal(partial.headers.get('accept-ranges'), 'bytes');
  assert.equal(await partial.text(), '2345');
  assert.equal(assets.seen.at(-1).headers.get('range'), null);

  const open = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4', { headers: { range: 'bytes=7-' } }), assets);
  assert.equal(open.status, 206);
  assert.equal(await open.text(), '789');

  const suffix = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4', { headers: { range: 'bytes=-3' } }), assets);
  assert.equal(suffix.status, 206);
  assert.equal(suffix.headers.get('content-range'), 'bytes 7-9/10');
  assert.equal(await suffix.text(), '789');

  const head = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4', { method: 'HEAD', headers: { range: 'bytes=0-4' } }), assets);
  assert.equal(head.status, 206);
  assert.equal(head.headers.get('content-length'), '5');
  assert.equal(await head.text(), '');

  const outside = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4', { headers: { range: 'bytes=20-' } }), assets);
  assert.equal(outside.status, 416);
  assert.equal(outside.headers.get('content-range'), 'bytes */10');

  const full = await fetchAsset(new Request('https://alexeirojas.com/assets/media/rojas.mp4'), assets);
  assert.equal(full.status, 200);
  assert.equal(await full.text(), '0123456789');
});

test('Cloudflare headers keep the admin shell uncached and locked down', () => {
  const rules = headerRules(fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'));
  const admin = rules.get('/admin/*') || [];
  assert.ok(admin.includes('X-Frame-Options: DENY'));
  assert.ok(admin.includes('! Referrer-Policy') && admin.includes('Referrer-Policy: no-referrer'));
  assert.ok(admin.some(line => line.startsWith('Content-Security-Policy:') && line.includes("frame-ancestors 'none'")));
  const sw = rules.get('/admin/sw.js') || [];
  assert.ok(sw.includes('! Cache-Control') && sw.includes('Cache-Control: no-cache, no-store, must-revalidate'));
  assert.ok(sw.includes('Service-Worker-Allowed: /admin/'));
  const assets = rules.get('/assets/*') || [];
  assert.ok(assets.includes('Accept-Ranges: bytes'));
});
