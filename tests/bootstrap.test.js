import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { randomUUID } from 'node:crypto';

fs.mkdirSync('data', { recursive: true });
const file = `data/test-bootstrap-${randomUUID()}.db`;
process.env.TURSO_DATABASE_URL = `file:${file}`;
process.env.NODE_ENV = 'test';
process.env.ADMIN_USERNAME = 'alexeir';
process.env.ADMIN_INITIAL_PASSWORD = 'old-owner-passphrase';
const { init, db, one, run, checkPassword, passwordHash } = await import('../server/db.js');

test('ADMIN_PASSWORD_SYNC applies ADMIN_INITIAL_PASSWORD once to an existing database', async () => {
  try {
    await init();
    let admin = await one('SELECT * FROM admins WHERE id=1');
    assert.equal(admin.username, 'alexeir');
    assert.equal(checkPassword('old-owner-passphrase', admin.password_hash), true);
    assert.equal(checkPassword('old-owner-passphrase', (await one('SELECT value FROM settings WHERE key=?', ['admin_bootstrap_done'])).value), true);

    // Simulate a database created before the bootstrap marker existed, with old credentials,
    // a session, a push device and two-step verification enabled.
    await run('DELETE FROM settings WHERE key=?', ['admin_bootstrap_done']);
    await run("UPDATE admins SET username='old-owner',mfa_secret='encrypted-secret',recovery_hashes='[\"old\"]' WHERE id=1");
    await run('INSERT INTO sessions(id,csrf,created_at,expires_at,last_seen,label) VALUES(?,?,?,?,?,?)', ['s', 'c', 0, Date.now() + 1000, 0, 'test']);
    await run('INSERT INTO subscriptions(id,endpoint,payload,label,created_at,session_id,enabled) VALUES(?,?,?,?,?,?,1)', ['d', 'https://web.push.apple.com/x', '{}', 'test', 0, 's']);

    db.close();
    process.env.ADMIN_PASSWORD_SYNC = 'true';
    process.env.ADMIN_INITIAL_PASSWORD = 'AlexeiRojas2026';
    await init();

    admin = await one('SELECT * FROM admins WHERE id=1');
    assert.equal(admin.username, 'alexeir');
    assert.equal(checkPassword('AlexeiRojas2026', admin.password_hash), true);
    assert.equal(checkPassword('old-owner-passphrase', admin.password_hash), false);
    assert.equal(admin.mfa_secret, null);
    assert.equal(admin.recovery_hashes, '[]');
    assert.equal((await one('SELECT count(*) AS n FROM sessions')).n, 0);
    assert.equal((await one('SELECT enabled FROM subscriptions WHERE id=?', ['d'])).enabled, 0);
    assert.equal(checkPassword('AlexeiRojas2026', (await one('SELECT value FROM settings WHERE key=?', ['admin_bootstrap_done'])).value), true);

    // A legacy unhashed marker must not block the requested reset.
    db.close();
    await run("UPDATE settings SET value='1' WHERE key=?", ['admin_bootstrap_done']);
    await run('UPDATE admins SET password_hash=? WHERE id=1', [passwordHash('legacy-unknown-passphrase')]);
    await init();
    admin = await one('SELECT * FROM admins WHERE id=1');
    assert.equal(checkPassword('AlexeiRojas2026', admin.password_hash), true);
    assert.equal(checkPassword('AlexeiRojas2026', (await one('SELECT value FROM settings WHERE key=?', ['admin_bootstrap_done'])).value), true);

    // A later in-app password change stays even if the schema version is upgraded while the flag is on.
    db.close();
    await run('UPDATE admins SET password_hash=? WHERE id=1', [passwordHash('in-app-changed-passphrase')]);
    await run("UPDATE settings SET value='0' WHERE key='schema_version'");
    await init();
    admin = await one('SELECT * FROM admins WHERE id=1');
    assert.equal(checkPassword('in-app-changed-passphrase', admin.password_hash), true);
    assert.equal(checkPassword('AlexeiRojas2026', admin.password_hash), false);

    // A missing or weak secret does not reset the password or consume the reset.
    db.close();
    await run('DELETE FROM settings WHERE key=?', ['admin_bootstrap_done']);
    process.env.ADMIN_INITIAL_PASSWORD = 'short';
    await init();
    admin = await one('SELECT * FROM admins WHERE id=1');
    assert.equal(checkPassword('in-app-changed-passphrase', admin.password_hash), true);
    assert.equal(await one('SELECT value FROM settings WHERE key=?', ['admin_bootstrap_done']), undefined);
  } finally {
    db.close();
    for (const suffix of ['', '-wal', '-shm']) fs.rmSync(file + suffix, { force: true });
  }
});
