# Alexéi Rojas — Public Website & Private Mobile CRM (`Rojas Admin`)

Public portfolio, speaking & mentoring website (`/`), paired with **Rojas Admin** (`/admin/`) — a private, phone-first installable PWA for managing mentoring clients, speaking enquiries, private session notes, follow-up reminders, and iPhone lock-screen Web Push alerts.

---

## Architecture at a Glance

| Layer | How it runs in production | Why |
|---|---|---|
| **Public Website (`/`, `/assets/**`)** | **100% Static on Vercel Edge CDN** | Pre-rendered ~15 KB gzipped HTML + immutable WebP/JPEG photography (`max-age=31536000, immutable`). Zero cold starts and zero database hits when visitors browse. |
| **Admin PWA Shell (`/admin/*`)** | **Static Edge CDN + Service Worker** | App shell, fonts, and icons load instantly from the iPhone's local Service Worker cache (`Cache-Control: no-store` strictly enforced on all `/api/*` data). |
| **Backend API (`/api/*`)** | **Vercel Serverless Function (`lhr1` London)** | Only invoked for form submissions and authenticated CRM actions. Pinned to London (`lhr1`) with schema-cached cold starts and parallelized SQL queries. |
| **Database** | **Turso (libSQL) in London (`lhr`)** | Stateless HTTPS SQL (`@libsql/client`) — ~3–10 ms queries from `lhr1`, zero TCP connection-pool exhaustion, never auto-pauses after 7 idle days on the free tier, and uses local `file:data/rojas.db` in dev/tests with zero Docker setup. |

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
- **Local dev login:** username `alexeir`, password `password` *(blocked in production)*
- **Seed fictional sample enquiries (while dev server runs):** `npm run seed:demo`
- **Syntax & backend integration suite (24 tests):** `npm run check && npm test`

---

## Repository Layout

```text
.
├── api/
│   └── index.js              Vercel Serverless entry point (/api/* only)
├── public/
│   ├── index.html            Pre-rendered public website (~15 KB gzipped)
│   ├── favicon.png           Optimized site icon
│   ├── robots.txt            Crawler rules (blocks /admin/ and /api/)
│   ├── assets/media/         Immutable-cached WebP/JPEG photography & OpenGraph card
│   └── admin/                Installable mobile CRM PWA, Service Worker, manifest & fonts
├── server/
│   ├── app.js                Authenticated Express API, CSRF/origin checks & local server
│   ├── db.js                 Schema-cached Turso / local SQLite client & AES-256-GCM crypto
│   ├── notifications.js      Transactional outbox, Web Push dispatcher & follow-up scheduler
│   └── index.js              Local development & persistent Node entry point
├── scripts/
│   ├── setup.js              One-command local .env & VAPID key generator
│   ├── seed-demo.js          Optional local sample enquiries
│   ├── backup.js             Portable transactional JSON snapshot
│   ├── restore.js            Safe disaster-recovery restore
│   └── reset-access.js       Trusted CLI owner password / 2FA reset
├── tests/
│   ├── system.test.js        24 automated API, security, PWA client, notification & backup tests
│   └── *.py                  Optional Playwright responsive & WebKit smoke scripts
├── .env.example              Documented environment variable template
├── vercel.json               Edge caching, London region (`lhr1`), CSP & cron config
├── DEPLOYMENT.md             Step-by-step Vercel + Turso + Custom Domain + iPhone setup
└── LAUNCH-CHECKLIST.md       Pre-launch & physical iPhone verification checklist
```

---

## Key Capabilities

- **Public Enquiries + Direct Mentoring Client Logging:** Visitors submit Speaking, Mentoring, and Contact forms from the public site (validated, rate-limited, honeypot-protected, idempotent). Alexéi can also tap **Add client** inside `/admin/` to manually add mentoring clients from WhatsApp, Instagram, or school visits—with or without an email address.
- **Owner Security:** Single owner account, `scrypt` password hashing, `HttpOnly` + `SameSite=Strict` `__Host-` cookies in production, strict Origin + CSRF token validation, database-backed rate limits, device session revocation, and optional TOTP 2-step verification with one-time recovery codes.
- **iPhone PWA & Lock-Screen Alerts:** Home Screen standalone PWA (`manifest.webmanifest` + `sw.js`), unread app icon badge, instant Web Push dispatch via Vercel `waitUntil`, transactional notification outbox with exponential backoff, follow-up reminders, and daily summaries.
- **Seamless Custom Domain Upgrade:** Deploy immediately on `*.vercel.app` (`VERCEL_PROJECT_PRODUCTION_URL` is trusted automatically when `APP_ORIGIN` is unset), then attach your custom domain later in Vercel without changing a line of code.

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the full production setup guide.
