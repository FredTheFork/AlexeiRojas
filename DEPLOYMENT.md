# Cloudflare + Turso Setup — `alexeirojas.com`

The website, admin app, API, reminders and push alerts run on **Cloudflare**.
The database runs on **Turso**. You do not need Vercel.

| Part | What serves it |
|---|---|
| Public site (`/`, `/assets/*`) and `/admin/` app | Static files in `public/`, served by the Cloudflare Worker (`env.ASSETS`) with headers from `public/_headers`. |
| API (`/api/*`) | The Express app (`server/app.js`), run inside the same Worker through `cloudflare:node`. |
| Database | Turso (libSQL) over HTTPS. |
| New-enquiry push alerts | Cloudflare `ctx.waitUntil()` sends the push after the form response. |
| Follow-up reminders, retries, daily summary, cleanup | Cloudflare cron trigger every 15 minutes (`wrangler.toml`). |
| `www.alexeirojas.com` and plain `http://` | Redirected with `301` to `https://alexeirojas.com` by the Worker. |

The repo still has the old Vercel files as an optional fallback. They are not needed and can be ignored.

---

## Simple setup: add 6 values to Cloudflare

You need **6 secret values** in Cloudflare:

- 2 from Turso: database URL and token.
- 3 from one script: encryption key and two phone-notification keys.
- 1 owner password: `AlexeiRojas2026` for now.

You do **not** need to copy any old Vercel values. Vercel hides secret values after saving, and we can make new ones instead.

### Step 0 — Delete Vercel first (recommended)

The old Vercel deployment still has the hidden password-sync setting and a daily cron. Either one can reset your database password away from `AlexeiRojas2026` until Vercel is removed or redeployed without that setting.

1. Open <https://vercel.com/planning-index/alexeirojas/settings>.
2. Scroll to **Danger Zone → Delete Project**.

This does not touch Turso or Cloudflare. The repo files `vercel.json` and `api/` are only an old fallback. `vercel.json` no longer applies the password sync or runs a cron.

### Step 1 — Get 2 values from Turso

1. Sign in at <https://app.turso.tech>.
2. Open your existing database. If you do not have one, click **New Database**, name it `alexei-rojas`, and choose a region near London (for example `lhr`).
3. Copy the **database URL**. It starts with `libsql://` (for example `libsql://alexei-rojas-yourname.turso.io`). A `turso://` or `https://` URL also works; the app converts `turso://` to `https://`.
4. Create and copy an **auth token** for that database. Keep the token somewhere safe.

If you reuse your existing database, your enquiries stay. If you create a new database, it starts empty and the app creates its tables automatically.

CLI alternative:

```sh
turso db show alexei-rojas --url       # libsql://...
turso db tokens create alexei-rojas    # auth token
```

### Step 2 — Make 3 security keys

On your computer, in the project folder, run:

```sh
node scripts/generate-secrets.js
```

It prints three lines:

```text
ENCRYPTION_KEY=...
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

- `ENCRYPTION_KEY` protects two-step verification data.
- The two VAPID keys let Apple, Google and Mozilla show phone notifications.
- Never commit these values. Never paste them in chat.

The owner password for now is `AlexeiRojas2026`.

### Step 3 — Add the 6 values to Cloudflare

1. Open your Worker: [alexeirojas production](https://dash.cloudflare.com/440220afc0cd32d97acb30c18a331dcc/workers/services/view/alexeirojas/production).
2. Go to **Settings → Variables and Secrets**.
3. Click **Add**. Set **Type** to **Secret** (not Text).
4. Add these six values. Use **Add variable** to add each one:

| Name | Value |
|---|---|
| `TURSO_DATABASE_URL` | Database URL from Turso (`libsql://...`, `turso://...` or `https://...`) |
| `TURSO_AUTH_TOKEN` | Auth token from Turso |
| `ADMIN_INITIAL_PASSWORD` | `AlexeiRojas2026` |
| `ENCRYPTION_KEY` | From the script |
| `VAPID_PUBLIC_KEY` | From the script |
| `VAPID_PRIVATE_KEY` | From the script |

5. Click **Deploy**.

Notes:

- Choose **Secret** for all six. This hides the values and keeps them safe across deploys.
- `CRON_SECRET` is **not** needed. Cloudflare's cron runs reminders without it. It is only for manual `/api/cron` calls.
- These public settings are already in `wrangler.toml` `[vars]` and do not need to be added by hand:

```text
NODE_ENV=production
ADMIN_USERNAME=alexeir
APP_ORIGIN=https://alexeirojas.com,https://www.alexeirojas.com
VAPID_SUBJECT=https://alexeirojas.com/admin/
SCHEDULED_WORKER=true
ADMIN_PASSWORD_SYNC=true
```

CLI alternative (run after `npx wrangler login`):

```sh
npx wrangler secret put TURSO_DATABASE_URL
npx wrangler secret put TURSO_AUTH_TOKEN
npx wrangler secret put ADMIN_INITIAL_PASSWORD
npx wrangler secret put ENCRYPTION_KEY
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler deploy
```

### Step 4 — Check health and sign in

Wait about one minute after you click **Deploy**.

1. Open <https://alexeirojas.com/api/health>. You should see:

   ```json
   {"ok":true,"pushConfigured":true}
   ```

   This first request also creates the tables and applies the password. If you see `503`, the `issues` list names a missing or invalid secret. Fix it in Cloudflare and click **Deploy** again.
2. Open <https://alexeirojas.com/admin/>.
3. Sign in with username `alexeir` and password `AlexeiRojas2026`.
4. Submit a test form on the public site. It should appear in the admin inbox in a second or two.

If login says **"Username or password is incorrect"**:

- Open `/api/health` first and make sure it returns `200`.
- Check that `ADMIN_INITIAL_PASSWORD` is exactly `AlexeiRojas2026` (capital A, capital R, digits 2026).
- Check that `ADMIN_PASSWORD_SYNC = "true"` is still in `wrangler.toml`.

### Step 5 — Turn on phone notifications again

The new notification keys and the password reset disconnect old phones. Old Vercel installs also used a different address.

1. On the iPhone, delete any old **Rojas Admin** icon that opens a Vercel address.
2. Open <https://alexeirojas.com/admin/> in **Safari**.
3. Tap **Share → Add to Home Screen**. Keep **Open as Web App** on.
4. Open the **Rojas Admin** icon and sign in.
5. Go to **Settings → Enable notifications → Allow**.
6. Tap **Send test** and lock the phone. The alert should appear on the lock screen.
7. Optional: enable **2-step verification** and save the recovery codes.

---

## What happens with an existing database

`ADMIN_PASSWORD_SYNC = "true"` is in `wrangler.toml`. When the Worker starts with a database that already has an owner:

- It sets the username to `alexeir` and the password to `ADMIN_INITIAL_PASSWORD` (`AlexeiRojas2026`).
- It clears two-step verification, signs out all sessions, and disables old push devices.
- It saves a hash of the password as `admin_bootstrap_done`. Later starts do nothing while the secret is the same, so a password change inside the admin stays.

For a new empty database, the first start creates the owner with the same username and password.

Using new `ENCRYPTION_KEY` and VAPID values with an old database is safe. Two-step verification is the only encrypted data, and the reset clears it. Old enquiries stay. You re-enable notifications in Step 5.

If you later need to reset the password again: change the `ADMIN_INITIAL_PASSWORD` secret in Cloudflare, click **Deploy**, and open `/api/health`. The new secret resets the password and clears 2FA, sessions and push devices.

---

## What is VAPID?

**VAPID** stands for *Voluntary Application Server Identification*. It is a public/private key pair that tells Apple, Google and Mozilla that a phone notification came from your server.

- **Public key** (`VAPID_PUBLIC_KEY`): given to the phone when someone taps **Enable notifications**.
- **Private key** (`VAPID_PRIVATE_KEY`): stays in Cloudflare as a secret. It signs each push message.
- **`VAPID_SUBJECT`**: a contact address for the push service. It is set to `https://alexeirojas.com/admin/` in `wrangler.toml`.

VAPID is not an account, not a payment, and sends no emails or SMS. Without it, forms, login and the inbox still work, but phones cannot get push alerts.

Rules for VAPID keys:

1. Generate them once. Keep them stable across deploys. Never commit the private key.
2. If you replace the keys, every phone must turn notifications off and on again.
3. Generate a new pair with `node scripts/generate-secrets.js` (also creates `ENCRYPTION_KEY`) or `npx web-push generate-vapid-keys --json`.

---

## Start from zero (new Worker or new domain)

If the Worker and domain are already live, skip this section.

### Connect GitHub with Workers Builds

The Worker name in `wrangler.toml` is `alexeirojas` and must match the Cloudflare Worker name.

If `/api/health` returns JSON (`503` or `200`), Workers Builds is already connected. If it returns `404`, connect or fix it:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** (or open the Worker → **Settings → Builds & Deployments** and connect `FredTheFork/AlexeiRojas`).
2. Repository: `FredTheFork/AlexeiRojas`; production branch: `main`; root directory: `/`.
3. Build command: leave empty (optional: `npm run check`).
4. Deploy command: `npx wrangler deploy`.
5. Save. Workers Builds installs from `package-lock.json` and deploys from `wrangler.toml`:
   - static assets from `./public` as `ASSETS`,
   - `worker/index.js` as the Worker entry (API through `cloudflare:node`),
   - cron trigger `*/15 * * * *`.

### Attach `alexeirojas.com` and `www.alexeirojas.com`

Cloudflare dashboard → the Worker → **Settings → Domains & Routes**:

1. **Add → Custom domain → `alexeirojas.com`**.
2. **Add → Custom domain → `www.alexeirojas.com`**.
3. If Cloudflare says a DNS record already exists, delete the old conflicting `A`, `AAAA` or `CNAME` record for that host in **DNS → Records**, then add the custom domain again. Cloudflare creates the correct records and SSL certificate.
4. If an old Pages project or another Worker still holds the hostname, remove it there first.
5. The Worker redirects `www.alexeirojas.com` to `https://alexeirojas.com` and `http://` to `https://`. No extra redirect rules are needed.

Keep DNS proxied (orange cloud). SSL/TLS mode: **Full (strict)** or **Automatic**.

### Deploy and verify

Every push to `main` deploys through Workers Builds. Manual deploy from your computer:

```sh
npx wrangler login
npm run deploy
```

Test on `https://alexeirojas.com`, not on a `*.workers.dev` URL. Production only accepts the origins in `APP_ORIGIN`.

1. `https://alexeirojas.com/api/health` → `{"ok":true,"pushConfigured":true}`
2. `https://www.alexeirojas.com/` → redirects to `https://alexeirojas.com/`
3. `https://alexeirojas.com/admin/` loads; login works.
4. Test form submission shows in the inbox.
5. Settings shows push keys configured; **Send test** reaches the iPhone.

---

## Background jobs and reminders

- **New enquiry alerts:** instant. The Worker uses `ctx.waitUntil()` after saving the form.
- **Follow-up reminders, push retries, daily summary, session cleanup:** Cloudflare cron every 15 minutes (`*/15 * * * *`, UTC) from `wrangler.toml`. No external cron service is needed.
- Check the last run time and queued/failed alerts in `/admin/` → Settings.
- `/api/cron` still exists for manual calls. It needs `Authorization: Bearer <CRON_SECRET>` and is disabled when `CRON_SECRET` is not set.

---

## Backups and password recovery

```sh
# Portable JSON snapshot (set TURSO_DATABASE_URL + TURSO_AUTH_TOKEN in .env or shell)
npm run backup -- /secure/path/rojas-backup.json

# Restore into a database (requires the matching ENCRYPTION_KEY)
CONFIRM_RESTORE=ERASE_AND_RESTORE npm run restore -- /secure/path/rojas-backup.json

# Change the owner password from the CLI (14+ characters; add RESET_MFA=CONFIRM only if 2FA is lost)
NEW_ADMIN_PASSWORD='a-new-long-private-passphrase' npm run reset-access
```

The simple password reset is in Cloudflare: change the `ADMIN_INITIAL_PASSWORD` secret, click **Deploy**, then open `/api/health`.

---

## Local Cloudflare testing (optional)

1. Start a local libSQL server in a separate terminal (needs the Turso CLI with `sqld` installed): `turso dev --db-file /tmp/rojas.db --port 8080`.
2. Create a gitignored `.dev.vars` in the project root with test values:

   ```text
   TURSO_DATABASE_URL=http://127.0.0.1:8080
   TURSO_AUTH_TOKEN=local-test-token
   ADMIN_USERNAME=alexeir
   ADMIN_INITIAL_PASSWORD=<test password, 12+ characters>
   ENCRYPTION_KEY=<64 hex characters>
   VAPID_PUBLIC_KEY=<public key>
   VAPID_PRIVATE_KEY=<private key>
   VAPID_SUBJECT=https://alexeirojas.com/admin/
   APP_ORIGIN=https://alexeirojas.com,https://www.alexeirojas.com,http://127.0.0.1:8787,http://localhost:8787
   NODE_ENV=production
   ```

3. Run `npm run dev:cloudflare` → `http://127.0.0.1:8787/`.
4. Trigger the scheduled job locally: `curl http://127.0.0.1:8787/cdn-cgi/local/scheduled`.
5. Check headers: `/admin/` should return `Cache-Control: no-cache`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and the admin CSP; `/admin/sw.js` should return `Cache-Control: no-cache, no-store, must-revalidate` with `Service-Worker-Allowed: /admin/`.

Local Node development (`npm run dev` on port 3000) is unchanged and uses `file:data/rojas.db`.
