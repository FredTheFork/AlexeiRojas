import webpush from 'web-push';
import { run, one, token, atomic, cleanEnv } from './db.js';

export const pushConfigured = () => !!(cleanEnv('VAPID_PUBLIC_KEY') && cleanEnv('VAPID_PRIVATE_KEY'));
export async function preferences() {
  return JSON.parse((await one("SELECT value FROM settings WHERE key='preferences'")).value);
}
// Called inside the same write transaction as the business event. No network I/O here.
export async function queueEvent(tx, { key, enquiryId = null, title, body = 'Open Rojas Admin to view the details.', kind = 'new', notify = true }) {
  const id = token(), now = Date.now(), url = enquiryId ? `/admin/?enquiry=${encodeURIComponent(enquiryId)}` : '/admin/';
  const res = await tx.execute({ sql: 'INSERT OR IGNORE INTO notifications(id,event_key,enquiry_id,title,body,url,kind,created_at) VALUES(?,?,?,?,?,?,?,?)', args: [id, key, enquiryId, title, body, url, kind, now] });
  if (!res.rowsAffected || !notify) return;
  const devices = (await tx.execute('SELECT * FROM subscriptions WHERE enabled=1')).rows;
  for (const d of devices) await tx.execute({ sql: 'INSERT OR IGNORE INTO jobs(id,event_key,enquiry_id,subscription_id,payload,available_at,created_at) VALUES(?,?,?,?,?,?,?)', args: [token(), `${key}:${d.id}`, enquiryId, d.id, JSON.stringify({ id, title, body, url, tag: key }), now, now] });
}
export async function dispatch(limit = 40) {
  if (!pushConfigured()) return { configured: false, sent: 0 };
  const fallbackHost = cleanEnv('VERCEL_PROJECT_PRODUCTION_URL') || cleanEnv('VERCEL_URL') || 'alexeirojas.vercel.app';
  const defaultOrigin = (cleanEnv('APP_ORIGIN').split(',')[0] || '').trim() || `https://${fallbackHost.replace(/^https?:\/\//, '')}`;
  webpush.setVapidDetails(
    cleanEnv('VAPID_SUBJECT') || `${defaultOrigin.replace(/\/+$/, '')}/admin/`,
    cleanEnv('VAPID_PUBLIC_KEY'),
    cleanEnv('VAPID_PRIVATE_KEY')
  );
  let sent = 0, failed = 0; const started = Date.now();
  const jobs = (await run("SELECT id FROM jobs WHERE (state='pending' AND available_at<=?) OR (state='processing' AND locked_until<?) ORDER BY created_at LIMIT ?", [Date.now(), Date.now(), limit])).rows;
  for (const ref of jobs) {
    if (Date.now() - started > 45000) break;
    const now = Date.now(), claimed = await run("UPDATE jobs SET state='processing',locked_until=?,attempts=attempts+1 WHERE id=? AND ((state='pending' AND available_at<=?) OR (state='processing' AND locked_until<?))", [now + 90000, ref.id, now, now]);
    if (!claimed.rowsAffected) continue;
    const j = await one('SELECT * FROM jobs WHERE id=?', [ref.id]);
    const device = await one('SELECT * FROM subscriptions WHERE id=? AND enabled=1', [j.subscription_id]);
    if (!device) { await run("UPDATE jobs SET state='cancelled',locked_until=NULL WHERE id=?", [j.id]); continue; }
    try {
      await webpush.sendNotification(JSON.parse(device.payload), JSON.stringify(JSON.parse(j.payload)), { TTL: 86400, urgency: 'high', timeout: 10000 });
      await run("UPDATE jobs SET state='sent',completed_at=?,locked_until=NULL,last_error=NULL WHERE id=?", [Date.now(), j.id]);
      await run('UPDATE subscriptions SET last_success=?,last_error=NULL WHERE id=?', [Date.now(), device.id]); sent++;
    } catch (e) {
      const expired = [404, 410].includes(e.statusCode), error = expired ? 'Subscription expired' : `Push service error ${e.statusCode || 'network'}`;
      if (expired) await run('UPDATE subscriptions SET enabled=0,last_error=? WHERE id=?', [error, device.id]);
      const state = expired ? 'cancelled' : j.attempts >= 8 ? 'failed' : 'pending';
      await run('UPDATE jobs SET state=?,available_at=?,locked_until=NULL,last_error=? WHERE id=?', [state, Date.now() + Math.min(3600000, 30000 * 2 ** j.attempts), error, j.id]); failed++;
    }
  }
  await run("INSERT INTO settings(key,value) VALUES('workerLastRun',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [String(Date.now())]);
  return { configured: true, sent, failed };
}
export async function schedule() {
  const prefs = await preferences(), now = Date.now();
  await atomic(async tx => {
    const due = (await tx.execute({ sql: "SELECT id,follow_up,name FROM enquiries WHERE follow_up<=? AND (reminder_for IS NULL OR reminder_for!=follow_up) AND archived=0 AND status!='closed' LIMIT 100", args: [now] })).rows;
    for (const e of due) { await queueEvent(tx, { key: `follow:${e.id}:${e.follow_up}`, enquiryId: e.id, title: 'Follow-up due', body: `Time to follow up with ${e.name}.`, kind: 'followup', notify: prefs.followUps }); await tx.execute({ sql: 'UPDATE enquiries SET reminder_for=? WHERE id=?', args: [e.follow_up, e.id] }); }
    const clock = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: prefs.timezone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    if (prefs.dailySummary && Number(clock.hour) >= prefs.summaryHour) {
      const n = (await tx.execute("SELECT count(*) AS n FROM enquiries WHERE archived=0 AND status!='closed'")).rows[0].n;
      if (n) await queueEvent(tx, { key: `summary:${clock.year}-${clock.month}-${clock.day}`, title: 'Your daily inbox summary', body: `${n} open ${n === 1 ? 'enquiry' : 'enquiries'} in your inbox.`, kind: 'summary' });
    }
  });
  await run('DELETE FROM sessions WHERE expires_at<?', [now]);
  await run('DELETE FROM rate_limits WHERE expires_at<?', [now]);
  // Keep operational metadata bounded; never delete enquiry records automatically.
  await run("DELETE FROM jobs WHERE state IN ('sent','cancelled') AND created_at<?", [now - 30 * 86400000]);
}
export async function worker() { await schedule(); return dispatch(); }
