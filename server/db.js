import { createClient as createWebClient } from '@libsql/client/web';
import { randomBytes, scryptSync, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import fs from 'node:fs';

export const SCHEMA_VERSION = '1';

export function cleanEnv(name) {
  let v = (process.env[name] || '').trim();
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1).trim();
  return v.replace(/^(['"])([\s\S]*)\1$/, '$2').trim();
}

export function allowedOrigins() {
  const appOrigin = cleanEnv('APP_ORIGIN');
  if (!appOrigin) return [];
  return [...new Set(appOrigin.split(',').map(s => s.trim().replace(/\/+$/, '')).filter(Boolean))];
}

// New Turso databases can print a turso:// URL. The HTTP client uses https://.
export function normalizeDatabaseUrl(raw = cleanEnv('TURSO_DATABASE_URL')) {
  const url = (raw || '').trim();
  return /^turso:\/\//i.test(url) ? `https://${url.slice('turso://'.length)}` : url;
}

export function configIssues() {
  const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  if (!production) return [];
  const issues = [];
  const dbUrl = normalizeDatabaseUrl();
  const dbToken = cleanEnv('TURSO_AUTH_TOKEN');
  const encKey = cleanEnv('ENCRYPTION_KEY');
  const cronSecret = cleanEnv('CRON_SECRET');
  const origins = allowedOrigins();

  if (!dbUrl) issues.push('TURSO_DATABASE_URL is missing.');
  else if (!/^(libsql|https|wss):\/\//i.test(dbUrl)) issues.push('TURSO_DATABASE_URL must start with libsql://, turso://, or https://.');

  if (!dbToken) issues.push('TURSO_AUTH_TOKEN is missing.');

  if (!encKey) issues.push('ENCRYPTION_KEY is missing.');
  else if (!/^[0-9a-f]{64}$/i.test(encKey)) issues.push('ENCRYPTION_KEY must be 64 hex characters.');

  // Optional: Cloudflare's cron trigger runs without it. It only protects /api/cron.
  if (cronSecret && cronSecret.length < 16) issues.push('CRON_SECRET must be at least 16 characters.');

  if (origins.length && !origins.every(o => /^https:\/\/[^/]+$/i.test(o))) {
    issues.push('APP_ORIGIN must be an https:// origin without a path or trailing slash.');
  }
  return issues;
}

const configError = message => Object.assign(new Error(message), { status: 503 });

let clientInstance;
let clientKey;

async function getClient() {
  const remoteUrl = normalizeDatabaseUrl();
  const authToken = cleanEnv('TURSO_AUTH_TOKEN');
  const url = remoteUrl || 'file:data/rojas.db';
  const nextKey = `${url}|${authToken}`;

  if (clientInstance && clientKey === nextKey) return clientInstance;

  if (/^(libsql|https?|wss?):\/\//i.test(url)) {
    clientInstance = createWebClient({ url, authToken: authToken || undefined });
    clientKey = nextKey;
    return clientInstance;
  }

  if (process.env.VERCEL) {
    throw configError('Server setup incomplete: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your hosting environment variables (Cloudflare Worker secrets or Vercel), then redeploy.');
  }

  fs.mkdirSync('data', { recursive: true });
  const { createClient: createLocalClient } = await import('@libsql/client');
  clientInstance = createLocalClient({ url, authToken: authToken || undefined });
  clientKey = nextKey;
  return clientInstance;
}

export const db = {
  async execute(...args) {
    return (await getClient()).execute(...args);
  },
  async batch(...args) {
    return (await getClient()).batch(...args);
  },
  async transaction(...args) {
    return (await getClient()).transaction(...args);
  },
  close() {
    if (clientInstance) {
      try { clientInstance.close(); } catch {}
      clientInstance = null;
      clientKey = null;
    }
    initialized = null;
  },
};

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
const key = () => Buffer.from(cleanEnv('ENCRYPTION_KEY') || hash('local-development-only-encryption-key'), 'hex');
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

const BOOTSTRAP_MARKER = 'admin_bootstrap_done';
const validInitialPassword = value => Boolean(value) && value.length >= 12 && value.toLowerCase() !== 'password';

async function applyOneTimePasswordSync() {
  if (cleanEnv('ADMIN_PASSWORD_SYNC') !== 'true') return false;
  const password = cleanEnv('ADMIN_INITIAL_PASSWORD');
  if (!validInitialPassword(password)) {
    console.error('admin_password_sync_skipped', 'ADMIN_INITIAL_PASSWORD is missing, shorter than 12 characters, or "password".');
    return false;
  }
  const done = await one('SELECT value FROM settings WHERE key=?', [BOOTSTRAP_MARKER]);
  // Only a stored hash that matches this secret means the reset already ran.
  // A missing value or a legacy '1' marker lets the requested reset run once.
  if (done?.value && checkPassword(password, done.value)) return false;
  await atomic(async tx => {
    await tx.execute({
      sql: "UPDATE admins SET username=?,password_hash=?,mfa_secret=NULL,mfa_pending=NULL,mfa_step=-1,recovery_hashes='[]' WHERE id=1",
      args: [cleanEnv('ADMIN_USERNAME') || 'alexeir', passwordHash(password)],
    });
    await tx.execute('DELETE FROM sessions');
    await tx.execute('UPDATE subscriptions SET enabled=0');
    await tx.execute({
      sql: 'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value',
      args: [BOOTSTRAP_MARKER, passwordHash(password)],
    });
  });
  return true;
}

async function migrate() {
  const issues = configIssues();
  if (issues.length) {
    throw configError(`Server setup incomplete (${issues.join(' ')}) Add the missing values in Cloudflare (Worker -> Settings -> Variables and Secrets) and redeploy.`);
  }

  try {
    try {
      const state = await one(
        "SELECT (SELECT value FROM settings WHERE key='schema_version') AS v, (SELECT count(*) FROM admins WHERE id=1) AS has_admin"
      );
      if (state && state.v === SCHEMA_VERSION && Number(state.has_admin) === 1) {
        await applyOneTimePasswordSync();
        return;
      }
    } catch (probeErr) {
      const msg = String(probeErr?.message || '');
      if (/401|403|unauthori|forbidden|jwt|token|invalid url|enotfound|fetch failed/i.test(msg)) {
        throw probeErr;
      }
      // Otherwise tables do not exist yet on a fresh database; proceed to create schema.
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
      const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
      const initialPass = cleanEnv('ADMIN_INITIAL_PASSWORD');
      if (production && !validInitialPassword(initialPass)) {
        throw configError('Set ADMIN_INITIAL_PASSWORD (at least 12 characters, not "password") in Cloudflare Worker secrets and redeploy.');
      }
      await run('INSERT OR IGNORE INTO admins(id,username,password_hash,created_at) VALUES(1,?,?,?)', [
        cleanEnv('ADMIN_USERNAME') || 'alexeir',
        passwordHash(initialPass || 'password'),
        Date.now(),
      ]);
      await run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [BOOTSTRAP_MARKER, passwordHash(initialPass || 'password')]);
    } else {
      await applyOneTimePasswordSync();
    }
  } catch (err) {
    if (err?.status) throw err;
    console.error('db_init_failed', err?.message || err);
    throw configError('Database connection failed. Verify TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in your Cloudflare Worker secrets and redeploy.');
  }
}

export async function audit(action) {
  await run('INSERT INTO audit(id,action,created_at) VALUES(?,?,?)', [token(), action, Date.now()]);
}
