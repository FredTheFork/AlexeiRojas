import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { withClientIp, applyEnv } from '../worker/request.js';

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

test('Cloudflare headers keep the admin shell uncached and locked down', () => {
  const rules = headerRules(fs.readFileSync(new URL('../public/_headers', import.meta.url), 'utf8'));
  const admin = rules.get('/admin/*') || [];
  assert.ok(admin.includes('X-Frame-Options: DENY'));
  assert.ok(admin.includes('! Referrer-Policy') && admin.includes('Referrer-Policy: no-referrer'));
  assert.ok(admin.some(line => line.startsWith('Content-Security-Policy:') && line.includes("frame-ancestors 'none'")));
  const sw = rules.get('/admin/sw.js') || [];
  assert.ok(sw.includes('! Cache-Control') && sw.includes('Cache-Control: no-cache, no-store, must-revalidate'));
  assert.ok(sw.includes('Service-Worker-Allowed: /admin/'));
});
