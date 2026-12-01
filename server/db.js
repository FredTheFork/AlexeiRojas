import 'dotenv/config';
import { createClient } from '@libsql/client';
import { randomBytes, scryptSync, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import fs from 'node:fs';

const production = process.env.NODE_ENV === 'production';
export const SCHEMA_VERSION = '1';

export function allowedOrigins() {
  const raw = process.env.APP_ORIGIN
    ? process.env.APP_ORIGIN.split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean)
    : process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? [`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, '').replace(/\/+$/, '')}`]
      : [];
  return [...new Set(raw)];
}

if (production) {
  const origins = allowedOrigins();
  if (!process.env.TURSO_DATABASE_URL || !origins.length || !process.env.ENCRYPTION_KEY || !process.env.CRON_SECRET || !process.env.VAPID_PRIVATE_KEY || !process.env.VAPID_PUBLIC_KEY) {
    throw new Error('Production configuration incomplete. See DEPLOYMENT.md.');
  }
  if (!process.env.ADMIN_INITIAL_PASSWORD || process.env.ADMIN_INITIAL_PASSWORD.length < 14 || process.env.ADMIN_INITIAL_PASSWORD.toLowerCase().includes('password')) {
    throw new Error('Set a unique ADMIN_INITIAL_PASSWORD of at least 14 characters before production deployment.');
  }
  if (!/^libsql:\/\//.test(process.env.TURSO_DATABASE_URL) || !process.env.TURSO_AUTH_TOKEN || !origins.every(o => /^https:\/\/[^/]+$/.test(o)) || !/^[0-9a-f]{64}$/i.test(process.env.ENCRYPTION_KEY) || process.env.CRON_SECRET.length < 32) {
    throw new Error('Invalid production credentials, HTTPS origin, database URL or encryption key. See DEPLOYMENT.md.');
  }
}

if (!process.env.TURSO_DATABASE_URL) fs.mkdirSync('data', { recursive: true });

export const db = createClient({
  url: process.env.TURSO_DATABASE_URL || 'file:data/rojas.db',
  authToken: process.env.TURSO_AUTH_TOKEN,
});

export const hash = v => createHash('sha256').update(v).digest('hex');
export const token = () => randomBytes(32).toString('base64url');
export function passwordHash(password) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function checkPassword(password, stored) {
  try {
    const [salt, digest] = stored.split(':');
    return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(digest, 'hex'));
  } catch {
    return false;
  }
}
const key = () => Buffer.from(process.env.ENCRYPTION_KEY || hash('local-development-only-encryption-key'), 'hex');
export function encrypt(value) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(value, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
export function decrypt(value) {
  const b = Buffer.from(value, 'base64'), c = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
  c.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([c.update(b.subarray(28)), c.final()]).toString('utf8');
}
export const run = (sql, args = []) => db.execute({ sql, args });
export const one = async (sql, args = []) => (await run(sql, args)).rows[0];
export async function atomic(fn) {
  const tx = await db.transaction('write');
  try {
    const r = await fn(tx);
    await tx.commit();
    return r;
  } catch (e) {
    await tx.rollback().catch(() => {});
    throw e;
  } finally {
    tx.close();
  }
}

let initialized;
export function init() {
  return initialized ||= migrate().catch(e => {
    initialized = null;
    throw e;
  });
}

async function migrate() {
  try {
    const state = await one(
      "SELECT (SELECT value FROM settings WHERE key='schema_version') AS v, (SELECT count(*) FROM admins WHERE id=1) AS has_admin"
    );
    if (state && state.v === SCHEMA_VERSION && Number(state.has_admin) === 1) return;
  } catch {
    // Tables do not exist yet on a fresh database; fall through to create schema.
  }

  await db.batch([
    `CREATE TABLE IF NOT EXISTS admins(id INTEGER PRIMARY KEY CHECK(id=1),username TEXT UNIQUE NOT NULL,password_hash TEXT NOT NULL,mfa_secret TEXT,mfa_pending TEXT,mfa_step INTEGER DEFAULT -1,recovery_hashes TEXT DEFAULT '[]',created_at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,csrf TEXT NOT NULL,created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,last_seen INTEGER NOT NULL,label TEXT NOT NULL,mfa_ok INTEGER DEFAULT 0)`,
    `CREATE TABLE IF NOT EXISTS rate_limits(key TEXT PRIMARY KEY,count INTEGER NOT NULL,expires_at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS enquiries(id TEXT PRIMARY KEY,submission_id TEXT UNIQUE NOT NULL,submission_hash TEXT NOT NULL,type TEXT NOT NULL,category TEXT NOT NULL,name TEXT NOT NULL,email TEXT NOT NULL,organisation TEXT NOT NULL DEFAULT '',message TEXT NOT NULL DEFAULT '',fields TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'new',unread INTEGER NOT NULL DEFAULT 1,archived INTEGER NOT NULL DEFAULT 0,outcome TEXT NOT NULL DEFAULT '',follow_up INTEGER,reminder_for INTEGER,version INTEGER NOT NULL DEFAULT 1,created_at INTEGER NOT NULL,updated_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS enquiries_created ON enquiries(created_at DESC)`,
    `CREATE INDEX IF NOT EXISTS enquiries_follow ON enquiries(follow_up)`,
    `CREATE TABLE IF NOT EXISTS activity(id TEXT PRIMARY KEY,enquiry_id TEXT NOT NULL,kind TEXT NOT NULL,body TEXT NOT NULL,created_at INTEGER NOT NULL)`,
    `CREATE INDEX IF NOT EXISTS activity_enquiry ON activity(enquiry_id,created_at)`,
    `CREATE TABLE IF NOT EXISTS notifications(id TEXT PRIMARY KEY,event_key TEXT UNIQUE NOT NULL,enquiry_id TEXT,title TEXT NOT NULL,body TEXT NOT NULL,url TEXT NOT NULL,kind TEXT NOT NULL,read_at INTEGER,created_at INTEGER NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS subscriptions(id TEXT PRIMARY KEY,endpoint TEXT UNIQUE NOT NULL,payload TEXT NOT NULL,label TEXT NOT NULL,created_at INTEGER NOT NULL,last_success INTEGER,last_error TEXT,enabled INTEGER NOT NULL DEFAULT 1,session_id TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY,event_key TEXT UNIQUE NOT NULL,enquiry_id TEXT,subscription_id TEXT NOT NULL,payload TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',attempts INTEGER NOT NULL DEFAULT 0,available_at INTEGER NOT NULL,locked_until INTEGER,last_error TEXT,created_at INTEGER NOT NULL,completed_at INTEGER)`,
    `CREATE INDEX IF NOT EXISTS jobs_pending ON jobs(state,available_at)`,
    `CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)`,
    `CREATE TABLE IF NOT EXISTS audit(id TEXT PRIMARY KEY,action TEXT NOT NULL,created_at INTEGER NOT NULL)`,
    `INSERT OR IGNORE INTO settings(key,value) VALUES('preferences','{"newEnquiries":true,"followUps":true,"dailySummary":false,"summaryHour":8,"timezone":"Europe/London"}')`,
    `INSERT INTO settings(key,value) VALUES('schema_version','${SCHEMA_VERSION}') ON CONFLICT(key) DO UPDATE SET value=excluded.value`,
  ], 'write');

  const existingAdmin = await one('SELECT id FROM admins WHERE id=1');
  if (!existingAdmin) {
    await run('INSERT OR IGNORE INTO admins(id,username,password_hash,created_at) VALUES(1,?,?,?)', [
      process.env.ADMIN_USERNAME || 'alexeir',
      passwordHash(process.env.ADMIN_INITIAL_PASSWORD || 'password'),
      Date.now(),
    ]);
  }
}

export async function audit(action) {
  await run('INSERT INTO audit(id,action,created_at) VALUES(?,?,?)', [token(), action, Date.now()]);
}
