# Alexéi Rojas — Public Website & Private Mobile CRM (`Rojas Admin`)

Public portfolio, speaking & mentoring website (`/`), paired with **Rojas Admin** (`/admin/`) — a private, phone-first installable PWA for managing mentoring clients, speaking enquiries, private session notes, follow-up reminders, and iPhone lock-screen Web Push alerts.

---

## Architecture at a Glance

| Layer | How it runs in production | Why |
|---|---|---|
| **Public Website (`/`, `/assets/**`)** | **Static files on Cloudflare Workers Static Assets** | Pre-rendered ~15 KB gzipped HTML + immutable-cached photography, served from Cloudflare's edge with caching and security headers from `public/_headers`. |
| **Admin PWA Shell (`/admin/*`)** | **Static assets + Service Worker** | App shell, fonts and icons load from the iPhone's Service Worker cache; `public/_headers` enforces `no-cache` on the shell/worker and `no-store` is set on all `/api/*` responses. |
| **Worker (`worker/index.js`)** | **Cloudflare Worker** | Serves `public/` via the `ASSETS` binding, runs the Express API for `/api/*` in the same Worker using `cloudflare:node`, redirects `www` → apex and `http` → `https`, and runs the 15-minute cron job (`wrangler.toml`). |
| **Backend API (`/api/*`)** | **Express inside the Worker** | Handles form submissions and authenticated CRM actions. Instant push notifications run after the response through Cloudflare `ctx.waitUntil()`. |
| **Database** | **Turso (libSQL)** | Stateless HTTPS SQL (`@libsql/client`), never auto-pauses after 7 idle days on the free tier, and uses local `file:data/rojas.db` in dev/tests with zero Docker setup. |

The previous Vercel serverless entry (`api/index.js`, `vercel.json`) is still included as an optional fallback, but the Cloudflare Worker is the primary deployment for `alexeirojas.com`.

---

## Quickstart (Local Development)

Requires **Node.js 20+**.

```sh
npm ci
npm run setup        # Generates gitignored .env + VAPID keys + data/ folder
npm run dev          # Starts http://localhost:3000/ and /admin/
```

- **Public website:** `http://localhost:3000/`
- **Private mobile CRM / PWA:** `http://localhost:3000/admin/`
- **Local dev login:** username `alexeir` and the password in your local `.env` (`ADMIN_INITIAL_PASSWORD`; a fresh `npm run setup` uses `password`, which is blocked in production)
- **Seed fictional sample enquiries (while dev server runs):** `npm run seed:demo`
- **Change a local password:** `NEW_ADMIN_PASSWORD='your-new-password-14+-chars' npm run reset-access`
- **Syntax check & integration suite (27 tests):** `npm run check && npm test` *(if your local `.env` has an `APP_ORIGIN`, run tests with `APP_ORIGIN= npm test`)*
- **Run the Cloudflare Worker locally:** `npm run dev:cloudflare` (needs a gitignored `.dev.vars`, see [DEPLOYMENT.md](DEPLOYMENT.md))
- **Deploy to Cloudflare:** `npm run deploy` (or connect the repo with Workers Builds)

---

## Repository Layout

```text
.
├── worker/
│   ├── index.js              Cloudflare Worker: static assets, /api/* via cloudflare:node, cron, redirects
│   └── request.js            Copies CF-Connecting-IP to X-Forwarded-For for Express rate limits
├── wrangler.toml             Worker config: assets binding, cron trigger, public vars
├── public/
│   ├── index.html            Pre-rendered public website (~15 KB gzipped)
│   ├── favicon.png           Optimized site icon
│   ├── robots.txt            Crawler rules (blocks /admin/ and /api/)
│   ├── _headers              Cloudflare headers: CSP, X-Frame-Options, caching for admin shell & assets
│   ├── assets/media/         Immutable-cached WebP/JPEG photography & OpenGraph card
│   └── admin/                Installable mobile CRM PWA, Service Worker, manifest & fonts
├── server/
│   ├── app.js                Authenticated Express API, CSRF/origin checks & local server
│   ├── db.js                 Schema-cached Turso / local SQLite client & AES-256-GCM crypto
│   ├── notifications.js      Transactional outbox, Web Push dispatcher & follow-up scheduler
│   ├── runtime.js            Per-request waitUntil storage used by the Cloudflare Worker
│   └── index.js              Local development & persistent Node entry point
├── api/
│   └── index.js              Optional Vercel serverless entry point (/api/* only)
├── scripts/
│   ├── setup.js              One-command local .env & VAPID key generator
│   ├── generate-secrets.js   Generates ENCRYPTION_KEY, CRON_SECRET, and VAPID key pair
│   ├── seed-demo.js          Optional local sample enquiries
│   ├── backup.js             Portable transactional JSON snapshot
│   ├── restore.js            Safe disaster-recovery restore
│   └── reset-access.js       Trusted CLI owner password / 2FA reset
├── tests/
│   ├── system.test.js        24 automated API, security, PWA client, notification & backup tests
│   ├── worker.test.js        Cloudflare client-IP and PWA header tests
│   └── *.py                  Optional Playwright responsive & WebKit smoke scripts
├── .env.example              Documented environment variable template
├── vercel.json               Optional Vercel config (legacy fallback)
├── DEPLOYMENT.md             Cloudflare Workers + Turso + Custom Domain + VAPID + iPhone setup
└── LAUNCH-CHECKLIST.md       Pre-launch & physical iPhone verification checklist
```

---

## Key Capabilities

- **Public Enquiries + Direct Mentoring Client Logging:** Visitors submit Speaking, Mentoring, and Contact forms from the public site (validated, rate-limited, honeypot-protected, idempotent). Alexéi can also tap **Add client** inside `/admin/` to manually add mentoring clients from WhatsApp, Instagram, or school visits—with or without an email address.
- **Owner Security:** Single owner account, `scrypt` password hashing, `HttpOnly` + `SameSite=Strict` `__Host-` cookies in production, strict Origin + CSRF token validation, database-backed rate limits, device session revocation, and optional TOTP 2-step verification with one-time recovery codes.
- **iPhone PWA & Lock-Screen Alerts:** Home Screen standalone PWA (`manifest.webmanifest` + `sw.js`), unread app icon badge, instant Web Push dispatch via Cloudflare `ctx.waitUntil()`, transactional notification outbox with exponential backoff, 15-minute cron processing follow-up reminders and daily summaries, and VAPID-signed push messages.
- **One Worker, One Domain:** `https://alexeirojas.com` serves the website, `/admin/` and `/api/*` from the same Worker; `www.alexeirojas.com` and plain `http://` redirect permanently to the apex HTTPS URL.

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full production setup guide, the VAPID explanation, and the Cloudflare secrets checklist.
