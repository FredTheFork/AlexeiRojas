# Production Deployment Guide — Cloudflare Workers + Turso (`alexeirojas.com`)

The public website and the private admin PWA both run from **one Cloudflare Worker** (`worker/index.js`):

| Part | What serves it |
|---|---|
| Public site (`/`, `/assets/*`) and `/admin/` PWA shell | Static files in `public/`, served through **Workers Static Assets** (`env.ASSETS`), with caching/security headers from `public/_headers`. |
| API (`/api/*`) | The existing Express app (`server/app.js`), run inside the same Worker through `cloudflare:node` (`handleAsNodeRequest`). |
| Database | **Turso (libSQL)** over HTTPS. |
| Instant push after a new form submission | Cloudflare `ctx.waitUntil()` — the Worker keeps running after the HTTP response to queue and send the push. |
| Follow-up reminders, retries, daily summary, cleanup | Cloudflare **Cron Trigger** in `wrangler.toml`: every 15 minutes (`*/15 * * * *`). |
| `www.alexeirojas.com` and plain `http://` | Redirected with `301` to `https://alexeirojas.com` by the Worker. |

The old Vercel entry (`api/index.js`, `vercel.json`) is still in the repo as an optional fallback, but the Cloudflare Worker is the primary deployment.

> **Current status (15 December 2026):** The Worker is deployed on `https://alexeirojas.com`, `www.alexeirojas.com` redirects to the apex, and `/admin/` loads. The Worker is currently missing its database secrets because they were added as plain dashboard variables and a deploy removed them. `/api/health` returns a JSON `503` that names the missing values. Re-add all **seven** values as **Secrets** (Step 4); `keep_vars = true` now prevents a repeat. The Vercel fallback at `https://alexeirojas.vercel.app` still has the secrets and a healthy database, so copy the values from its environment settings. Set `ADMIN_INITIAL_PASSWORD` to `AlexeiRojas2026`; the one-time sync applies it to the existing database. After the secrets are saved, `/api/health` returns `200` and login works.

---

## What is VAPID, and why do you need it?

**VAPID** stands for *Voluntary Application Server Identification*. It is a **public/private key pair** that identifies your website's server to the push services run by Apple (iPhone), Google (Chrome/Android) and Mozilla (Firefox). It is not an account, not a password, not a paid service, and it sends no emails or SMS.

- **Public key** (`VAPID_PUBLIC_KEY`): given to the browser/phone when someone taps **Enable notifications**. Safari/Chrome stores it with the subscription.
- **Private key** (`VAPID_PRIVATE_KEY`): stays secret on the server (a Cloudflare Worker secret). Every push message is signed with it.
- When your Worker sends a notification, Apple/Google checks that the signature matches the public key the phone subscribed with. That proves the message came from your server, so the push service accepts it and shows the alert on the lock screen.
- **`VAPID_SUBJECT`**: a contact identifier for the push service (set to `https://alexeirojas.com/admin/`).

You only need VAPID for **phone lock-screen notifications**. Without it, the forms, admin login and inbox still work, but `pushConfigured` is `false` and phones cannot subscribe.

**Rules for VAPID keys:**

1. Generate them once, keep them stable across deploys. The repo ignores `.env` and `.dev.vars`; never commit the private key or paste it in chat.
2. If you replace the keys, existing phones stop receiving push. Delete/re-add the Home Screen app or turn notifications off and on again to resubscribe.
3. If you already had a Vercel deployment with subscribed phones, **reuse the existing `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` from Vercel** so those phones keep working. If you start fresh, generate a new pair.
4. Generate a pair with `npm run generate-secrets` (also creates `ENCRYPTION_KEY` and `CRON_SECRET`) or `npx web-push generate-vapid-keys --json`.

---

## Step 1 — Turso database (2 minutes)

Use your existing Turso database if you already created one for this site. Otherwise:

```sh
# Install the Turso CLI (macOS / Linux)
curl -sSfL https://get.tur.so/install.sh | bash

turso auth signup          # or: turso auth login
turso db create alexei-rojas --location lhr

# Copy these two values:
turso db show alexei-rojas --url        # libsql://...
turso db tokens create alexei-rojas     # auth token
```

The app creates its tables automatically on first connection.

> If you already have a database with real enquiries, **keep it**. Reuse its `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, and the same `ENCRYPTION_KEY` (changing `ENCRYPTION_KEY` makes existing encrypted fields unreadable).

---

## Step 2 — Generate production secrets (1 minute)

On your computer, in the project folder:

```sh
npm ci
npm run generate-secrets
```

It prints:

```text
ENCRYPTION_KEY=...
CRON_SECRET=...
VAPID_PUBLIC_KEY=...
VAPID_PRIVATE_KEY=...
```

`ENCRYPTION_KEY` must be 64 hex characters. `CRON_SECRET` must be at least 16 characters. If you already have these values from Vercel, reuse `ENCRYPTION_KEY` and the VAPID keys (see the VAPID notes above).

Choose the owner password for Alexéi. Rules: at least 14 characters, must not contain the word `password`. The password for now is shared separately in chat; change it to a long private passphrase later with the reset command below.

---

## Step 3 — Connect the repository to the Cloudflare Worker

The Worker name in `wrangler.toml` **must match the Cloudflare Worker name** shown in the Cloudflare dashboard:

```toml
name = "alexei-rojas"
```

- **If you already have a Worker serving this site** (the one currently returning the static site), open **Cloudflare dashboard → Workers & Pages**, copy its exact name, and set `name` in `wrangler.toml` to that name. Commit and push.
- **If you want a new Worker**, keep `name = "alexei-rojas"` and create/import it as described below. You will move the custom domains to it in Step 5.

If your live `/api/health` already returns JSON (503 or 200) instead of 404, Workers Builds is already connected to this repo — skip the import and just confirm the Worker name and deploy command below. Otherwise connect GitHub with **Workers Builds**:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Import a repository** (or open your existing Worker → **Settings → Builds & Deployments** and connect `FredTheFork/AlexeiRojas`).
2. Repository: `FredTheFork/AlexeiRojas`; production branch: `main`; root directory: `/`.
3. Build settings:
   - **Build command:** leave empty (optional: `npm run check`)
   - **Deploy command:** `npx wrangler deploy`
4. Save. Workers Builds installs dependencies from `package-lock.json` and runs `npx wrangler deploy`, which reads `wrangler.toml`:
   - static assets from `./public` bound as `ASSETS`,
   - `worker/index.js` as the Worker entry,
   - `/api/*` routed to Express through `cloudflare:node`,
   - cron trigger `*/15 * * * *`.

If your existing Worker was set up with a different deploy command (for example an asset-only upload), change the deploy command to `npx wrangler deploy` so the API code in `worker/index.js` is uploaded too. The live "HTTP 404 on `/api/*`" problem happens when only static files are deployed without the Worker script.

---

## Step 4 — Add Worker variables and secrets

In **Cloudflare dashboard → your Worker → Settings → Variables and Secrets**, add **all seven** as **Secret** (encrypted) under **Production**. Choose the **Secret** type, not **Text**; plain dashboard variables can be removed by a Wrangler deploy. `keep_vars = true` in `wrangler.toml` now protects dashboard values, but secrets are the safer choice. If the values already exist in the Vercel project, copy them from **Vercel → Project → Settings → Environment Variables**. The health check names only the four server secrets it cannot start without; `ADMIN_INITIAL_PASSWORD` is needed to seed an empty database and both VAPID keys are needed for phone push:

| Name | Value |
|---|---|
| `TURSO_DATABASE_URL` | `libsql://...` from Step 1 (must start with `libsql://` or `https://`) |
| `TURSO_AUTH_TOKEN` | Turso token from Step 1 |
| `ADMIN_INITIAL_PASSWORD` | the owner password (seeds a brand-new empty database only) |
| `ENCRYPTION_KEY` | 64-character hex string from Step 2 (or existing Vercel value) |
| `CRON_SECRET` | 32+ character secret from Step 2 |
| `VAPID_PUBLIC_KEY` | public key from Step 2 (or existing Vercel value) |
| `VAPID_PRIVATE_KEY` | private key from Step 2 (or existing Vercel value) |

These public settings are already in `wrangler.toml` `[vars]` and do not need to be added by hand:

```text
NODE_ENV=production
ADMIN_USERNAME=alexeir
APP_ORIGIN=https://alexeirojas.com,https://www.alexeirojas.com
VAPID_SUBJECT=https://alexeirojas.com/admin/
SCHEDULED_WORKER=true
```

`SCHEDULED_WORKER=true` only shows the scheduler as on in admin Settings — the real schedule is the `[triggers] crons` entry in `wrangler.toml`.

CLI alternative (run from your computer after `npx wrangler login`):

```sh
npx wrangler secret put TURSO_DATABASE_URL
npx wrangler secret put TURSO_AUTH_TOKEN
npx wrangler secret put ADMIN_INITIAL_PASSWORD
npx wrangler secret put ENCRYPTION_KEY
npx wrangler secret put CRON_SECRET
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler deploy
```

---

## Step 5 — Attach `alexeirojas.com` and `www.alexeirojas.com`

In **Cloudflare dashboard → your Worker → Settings → Domains & Routes**:

1. **Add → Custom domain → `alexeirojas.com`**.
2. **Add → Custom domain → `www.alexeirojas.com`**.
3. If Cloudflare says a DNS record for a hostname already exists, delete the old conflicting `A` / `AAAA` / `CNAME` record for that hostname in **DNS → Records**, then add the custom domain again. (Cloudflare creates the correct records and SSL certificate automatically.)
4. If the domains are currently attached to an old Cloudflare Pages project or a different Worker, remove them there first. A hostname can only point to one Worker.
5. The Worker redirects `www.alexeirojas.com` to `https://alexeirojas.com` (301) and redirects `http://` to `https://`. No separate redirect rules are needed. This also fixes the old `www` 522 error because the Worker now answers directly.

Keep DNS proxied (orange cloud) on Cloudflare. SSL/TLS mode: **Full (strict)** or **Automatic**.

---

## Step 6 — Deploy and verify

Workers Builds deploys automatically on every push to `main`. To deploy manually from your computer:

```sh
npx wrangler login
npm run deploy            # = wrangler deploy
```

Check these in order:

Test on `https://alexeirojas.com`, not on the Worker's `*.workers.dev` URL: login and form posts only accept origins listed in `APP_ORIGIN` (apex and www). To test on `*.workers.dev`, add that HTTPS origin to `APP_ORIGIN` temporarily.

1. `https://alexeirojas.com/api/health` → `{"ok":true,"pushConfigured":true}`
   - Still `404`? The request is not reaching `worker/index.js` — check the Worker name in `wrangler.toml`, the deploy command `npx wrangler deploy`, and that the Worker's build log shows the latest deploy.
   - `503`? Open the JSON; `issues` lists the missing or invalid Worker secret.
2. `https://www.alexeirojas.com/` → redirects to `https://alexeirojas.com/`.
3. `https://alexeirojas.com/admin/` loads, and login with username `alexeir` + the owner password succeeds.
4. Submit a test enquiry from the public site; it appears in the admin inbox within a second or two.
5. Open `/admin/` → **Settings**: notification status should show push configured, and **Send test** should deliver after enabling it on the iPhone (Step 8).

### If login is rejected (existing database has an old password)

`ADMIN_INITIAL_PASSWORD` seeds a **brand-new empty** database. It does not change an existing owner row by itself. To apply the current `ADMIN_INITIAL_PASSWORD` secret to an existing database **once**, add this line under `[vars]` in `wrangler.toml` and deploy:

```toml
ADMIN_PASSWORD_SYNC = "true"
```

On the next start, the Worker updates the owner username and password to `ADMIN_USERNAME` and `ADMIN_INITIAL_PASSWORD`, clears two-step verification, signs out all sessions, disables push devices, and writes the setting `admin_bootstrap_done`. It never runs again for that database, so later password changes in the admin stay in place. The `ADMIN_INITIAL_PASSWORD` secret must be at least 12 characters and not `password`; if it is missing or weak, the sync is skipped and a warning is logged. Remove `ADMIN_PASSWORD_SYNC` after the reset (or leave it off for new databases). Re-enable two-step verification in Settings after you sign in.

Alternatively, reset from your computer with the database credentials and encryption key (use the same `ENCRYPTION_KEY` as the Worker):

```sh
TURSO_DATABASE_URL='libsql://...' \
TURSO_AUTH_TOKEN='...' \
ENCRYPTION_KEY='<64-hex>' \
NEW_ADMIN_PASSWORD='<new password, at least 14 characters>' \
npm run reset-access
```

This updates the owner password and signs out all sessions/push devices. Sign in again on the phone and turn notifications back on. `NEW_ADMIN_PASSWORD` must be at least 14 characters and must not contain the word `password`.

---

## Step 7 — Background jobs and reminders

- **New enquiry alerts:** instant. The Worker uses `ctx.waitUntil()` after saving the form so push delivery does not delay the visitor's form submission.
- **Follow-up reminders, push retries, daily summary, session cleanup:** Cloudflare Cron Trigger every 15 minutes (`*/15 * * * *`, UTC), configured in `wrangler.toml`. No external cron service is needed.
- You can check the last run time and queued/failed alerts in `/admin/` → Settings/Notifications.
- `/api/cron` (with header `Authorization: Bearer <CRON_SECRET>`) still exists if you ever want to trigger the worker manually or from an external scheduler.

---

## Step 8 — Install on Alexéi's iPhone

1. iOS **16.4 or newer**.
2. Open `https://alexeirojas.com/admin/` in **Safari** (not an in-app browser).
3. **Share → Add to Home Screen** (keep **Open as Web App** on) → **Add**.
4. Open the **Rojas Admin** icon, sign in.
5. **Settings → Enable notifications → Allow**, then **Send test** and lock the phone.
6. Optional: **Enable 2-step** and save the recovery codes.

> If the icon was previously installed from a Vercel URL or another domain, delete that old icon and install it again from `https://alexeirojas.com/admin/`. Push subscriptions are tied to the exact domain and to the VAPID key pair. All data stays in Turso.

---

## Backups and access recovery

```sh
# Portable JSON snapshot (set TURSO_DATABASE_URL + TURSO_AUTH_TOKEN in .env or shell)
npm run backup -- /secure/path/rojas-backup.json

# Restore into a database (requires the matching ENCRYPTION_KEY)
CONFIRM_RESTORE=ERASE_AND_RESTORE npm run restore -- /secure/path/rojas-backup.json

# Change the owner password (14+ characters; add RESET_MFA=CONFIRM only if 2FA is lost)
NEW_ADMIN_PASSWORD='a-new-long-private-passphrase' npm run reset-access
```

---

## Local Cloudflare testing (optional)

1. Start a local libSQL server in a separate terminal (needs the Turso CLI with `sqld` installed): `turso dev --db-file /tmp/rojas.db --port 8080`.
2. Create a gitignored `.dev.vars` in the project root with the test values:

   ```text
   TURSO_DATABASE_URL=http://127.0.0.1:8080
   TURSO_AUTH_TOKEN=local-test-token
   ADMIN_USERNAME=alexeir
   ADMIN_INITIAL_PASSWORD=<test password, 12+ characters>
   ENCRYPTION_KEY=<64 hex characters>
   CRON_SECRET=<32+ characters>
   VAPID_PUBLIC_KEY=<public key>
   VAPID_PRIVATE_KEY=<private key>
   VAPID_SUBJECT=https://alexeirojas.com/admin/
   APP_ORIGIN=https://alexeirojas.com,https://www.alexeirojas.com,http://127.0.0.1:8787,http://localhost:8787
   NODE_ENV=production
   ```

   `wrangler dev` runs in local-demo mode (`NODE_ENV` is compiled as `development`), so the local origin is allowed for browser testing. Production deploys compile `NODE_ENV` as `production`.
3. Run `npm run dev:cloudflare` → `http://127.0.0.1:8787/`.
4. Trigger the scheduled job locally: `curl http://127.0.0.1:8787/cdn-cgi/local/scheduled`.
5. Check headers: `/admin/` should return `Cache-Control: no-cache`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, and the admin CSP; `/admin/sw.js` should return `Cache-Control: no-cache, no-store, must-revalidate` with `Service-Worker-Allowed: /admin/`.

Local Node development (`npm run dev` on port 3000) is unchanged and uses `file:data/rojas.db`.
