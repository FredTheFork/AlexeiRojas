# Production Deployment Guide — Vercel + Turso (+ Custom Domain)

## Why Vercel + Turso (instead of Supabase Free Tier)

1. **Always quick (zero cold-start lag):**
   - The public site (`/`) and PWA shell (`/admin/`) are served **100% statically from Vercel's Global Edge CDN**—visitors never wait on a serverless function or database just to view Alexéi's website.
   - API calls (`/api/*`) run in **Vercel London (`lhr1`)** talking over stateless HTTPS to **Turso London (`lhr`)** in single-digit milliseconds, avoiding Postgres TCP/TLS connection-pool handshakes.
2. **Never pauses after 7 quiet days:**
   - **Supabase's Free Tier pauses your entire database after 7 days of inactivity**, which breaks public forms and the admin PWA until someone manually logs into Supabase and clicks "Restore" (unless you pay $25/month).
   - **Turso's Free Tier does not pause projects after 7 days**, includes 5 GB storage + 500M row reads/month, and wakes automatically in milliseconds.

---

## Step 1 — Create the Turso Database (2 minutes)

Install the Turso CLI (or use the Turso web dashboard) and create a database in **London (`lhr`)**:

```sh
# Install CLI (macOS / Linux)
curl -sSfL https://get.tur.so/install.sh | bash

turso auth signup          # or: turso auth login
turso db create alexei-rojas --location lhr

# Copy these two values for Vercel:
turso db show alexei-rojas --url
turso db tokens create alexei-rojas
```

*(The app creates all tables and seeds the owner account automatically on its first connection.)*

---

## Step 2 — Generate Production Secrets Locally (1 minute)

Run these in your terminal and copy the outputs directly into Vercel (never commit secrets to Git):

```sh
# Run twice: once for ENCRYPTION_KEY and once for CRON_SECRET
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Generate one stable VAPID keypair for iPhone Web Push
npx web-push generate-vapid-keys --json
```

Also generate a unique owner passphrase (**at least 14 characters**, not containing the word `password`) in your password manager.

---

## Step 3 — Deploy to Vercel

1. Go to **Vercel → Add New → Project** and import `FredTheFork/AlexeiRojas`.
2. **Root Directory:** leave as `.` (repo root — `vercel.json` and `package.json` are already at the root).
3. **Framework Preset:** `Other`.
4. Add these **Environment Variables** (Production):

| Variable | Value |
|---|---|
| `TURSO_DATABASE_URL` | `libsql://alexei-rojas-...turso.io` |
| `TURSO_AUTH_TOKEN` | Token from Step 1 |
| `ADMIN_USERNAME` | `alexeir` |
| `ADMIN_INITIAL_PASSWORD` | Your unique 14+ character passphrase *(seeds a new DB only)* |
| `ENCRYPTION_KEY` | First 64-char hex string from Step 2 |
| `CRON_SECRET` | Second 64-char hex string from Step 2 |
| `VAPID_PUBLIC_KEY` | Public key from Step 2 |
| `VAPID_PRIVATE_KEY` | Private key from Step 2 |
| `VAPID_SUBJECT` | `https://your-project.vercel.app/admin/` *(or your custom domain once added)* |
| `APP_ORIGIN` | *(Optional before custom domain)* Leave blank initially to auto-trust `https://$VERCEL_PROJECT_PRODUCTION_URL`, or set `https://your-domain.com` |

5. Click **Deploy**, then visit `https://<your-domain>/api/health` and confirm `{"ok":true}`.

---

## Step 4 — Adding Your Custom Domain Later (Zero Code Changes)

You can launch on `*.vercel.app` now and attach your custom domain (e.g. `alexeirojas.com`) whenever you're ready:

1. In **Vercel → Project → Settings → Domains**, add `alexeirojas.com` and `www.alexeirojas.com` (let Vercel redirect `www` → apex `alexeirojas.com` with a 308 permanent redirect).
2. Point your domain registrar's DNS records to Vercel as prompted (Vercel provisions SSL automatically).
3. In **Vercel → Settings → Environment Variables**, set:
   - `APP_ORIGIN=https://alexeirojas.com` *(supports comma-separated origins if ever needed)*
   - `VAPID_SUBJECT=https://alexeirojas.com/admin/`
4. Trigger a **Redeploy** in Vercel so the updated environment variables take effect.
5. **Important iPhone PWA note when changing domains:** iOS ties Home Screen PWAs and Web Push subscriptions to the exact domain they were installed from. If Alexéi installed a temporary icon from `*.vercel.app` during testing, simply delete that old icon on his iPhone, open `https://alexeirojas.com/admin/` in Safari, tap **Share → Add to Home Screen**, and tap **Enable notifications** once. All enquiries, mentoring clients, and notes live in Turso—**zero data is lost**.

---

## Step 5 — Background Reminders & Scheduling

- **New enquiries push immediately:** When someone submits a public form, `/api/enquiries` dispatches Web Push immediately via Vercel `waitUntil`—Alexéi's phone alerts within ~1 second without waiting on any cron job.
- **Included Vercel Cron (`0 8 * * *`):** Runs daily at 08:00 UTC (compatible with **both Vercel Hobby and Vercel Pro**) to send morning summaries, dispatch due reminders, and clean up expired sessions. In addition, opening `/admin/` on Vercel opportunistically sweeps due reminders in the background.
- **Optional exact-minute follow-up alerts (Free):** If you want follow-up reminders to fire at the exact minute even when the app hasn't been opened all afternoon—without upgrading to Vercel Pro—create a free 5-minute schedule at [cron-job.org](https://cron-job.org) or Upstash QStash:
  - **URL:** `https://your-domain.com/api/cron`
  - **Method:** `GET`
  - **Header:** `Authorization: Bearer <YOUR_CRON_SECRET>`
  - Then set `SCHEDULED_WORKER=true` in Vercel.

---

## Step 6 — Install on Alexéi's iPhone

1. Ensure iOS **16.4 or newer**.
2. Open `https://<your-domain>/admin/` in **Safari** (not an in-app Instagram/WhatsApp browser).
3. Tap **Share → Add to Home Screen** (keep **Open as Web App** enabled) → **Add**.
4. Open the **Rojas Admin** icon from the Home Screen and sign in.
5. Go to **Settings**:
   - Tap **Enable notifications** → Allow, then tap **Send test** and lock the phone to verify lock-screen delivery.
   - Tap **Enable 2-step** to pair Apple Passwords / 1Password / Authenticator and save the 8 recovery codes safely.

---

## Backups & Access Recovery

```sh
# Portable encrypted-ready snapshot (with TURSO_DATABASE_URL + TURSO_AUTH_TOKEN set in shell)
npm run backup -- /secure/path/rojas-backup.json

# Restore into a fresh staging/recovery database (requires matching ENCRYPTION_KEY)
CONFIRM_RESTORE=ERASE_AND_RESTORE npm run restore -- /secure/path/rojas-backup.json

# Reset owner password from a trusted terminal (add RESET_MFA=CONFIRM only if 2FA + recovery codes are lost)
NEW_ADMIN_PASSWORD='a-new-unique-14+-char-passphrase' npm run reset-access
```
