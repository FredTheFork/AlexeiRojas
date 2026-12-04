# File 05 — Platform, admin app and deployment

**Contains:** everything around the public site — the private admin PWA (a phone-first
CRM for enquiries), its service worker and manifest, the Express API and serverless
entry point, the database layer and schema, the notification system, the operational
scripts, the tests, the deploy configuration, the security headers, the environment
variables, and the complete inventory of fonts, icons, photographs and video.

Back to file 01: [Design system and rules](01-DESIGN-SYSTEM-AND-RULES.md).

---

## Table of contents

- §5.1 What the two "sites" are (public site vs. Rojas Admin)
- §5.2 The API surface (route map)
- §5.3 The database schema and crypto
- §5.4 The admin app's own design system (it does **not** share the public CSS)
- §5.5 Admin markup and service worker (complete source)
- §5.6 Admin styles (complete source)
- §5.7 Admin JavaScript (complete source)
- §5.8 Server, database, notifications, scripts and tests (complete source)
- §5.9 Media and font inventory (every image, video, icon and font, with alt text)
- §5.10 Deployment, headers and environment
- §5.11 Repository documentation and licences (verbatim)

---

<a id="51"></a>
# §5.1 — What the two "sites" are

There is one repository and two front ends:

| | Public website | Rojas Admin |
|---|---|---|
| URL | `/` and `/assets/**` | `/admin/` |
| Audience | everyone, SEO-indexed | one person (Alexéi), on a phone |
| Rendering | one static `index.html`, inline CSS + JS, hash routing | static app shell + JS app, hash-less URLs (`?view=`, `?enquiry=`) |
| Styling | file 03 (inline in `index.html`) | `/admin/style.css` — **a separate stylesheet with its own tokens** |
| Data | none (static) | enquiries, notes, follow-ups, notifications, devices, settings |
| Backend | only `POST /api/enquiries` | the whole authenticated API |
| Install | normal website | PWA (Home Screen, standalone, Web Push) |

**They are visually separate brands that share a palette and two typefaces.** Editing
file 03 changes the public site only. The admin app is styled entirely by
`/admin/style.css` (printed in full in §5.6). If the brief is "restyle the website",
you do not need to touch the admin app; if the brief is "restyle everything", the
admin app is also fully editable here, but it has its own constraints (self-hosted
fonts only because of the Content-Security-Policy, phone-first layout at 390 px,
native `<dialog>` modals, a fixed light theme).

## What must not break in the admin app

- `#app`, `#toast`, `#modal`, `#main`, `#toast` are created and used by `app.js`.
- Every `data-action`, `data-nav`, `data-enquiry`, `data-category`, `data-stat`,
  `data-pref`, `data-disable-device` and `data-notification` hook drives the event
  delegation.
- IDs (`#login-form`, `#search`, `#list-view`, `#note`, `#status`, `#outcome`,
  `#summary-hour`, `#timezone`, `#toast`, `#modal`) are looked up directly.
- `.bottom-nav` is used by the phone layout and by the test scripts.
- The admin CSS is loaded over `/admin/style.css`; the CSP allows only `'self'` for
  styles, fonts, scripts and images, so **no external fonts or CDN links** may be
  added.


---

<a id="52"></a>
# §5.2 — The API surface

All API responses are `Cache-Control: no-store`. Mutating requests from the admin
app require a same-origin `Origin` header plus the `X-CSRF-Token` value issued at
login. The owner session is a 14-day `HttpOnly` cookie (`__Host-rojas` in
production).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | — | config + database check, used to verify a deploy |
| POST | `/api/auth/login` | — | username + password (+ TOTP or recovery code if enabled) |
| GET | `/api/auth/me` | owner | username, CSRF token, MFA state |
| POST | `/api/auth/logout` | owner | revoke this session and its push subscriptions |
| POST | `/api/auth/password` | owner | change passphrase, signs out other devices |
| GET | `/api/auth/sessions` | owner | signed-in devices |
| POST | `/api/auth/revoke-others` | owner | sign out every other device |
| POST | `/api/auth/mfa/setup` | owner | begin TOTP enrolment (returns secret + QR data URL) |
| POST | `/api/auth/mfa/confirm` | owner | confirm TOTP, returns 8 one-time recovery codes |
| POST | `/api/auth/mfa/disable` | owner | remove TOTP |
| POST | `/api/enquiries` | public | the three public forms; idempotent on `submissionId` |
| GET | `/api/admin/enquiries` | owner | paginated list, search, filters, counts |
| POST | `/api/admin/enquiries` | owner | manual client/lead creation ("Add client") |
| GET | `/api/admin/enquiries/:id` | owner | one enquiry + its activity history |
| PATCH | `/api/admin/enquiries/:id` | owner | status, unread, archived, outcome, follow-up (optimistic `version`) |
| POST | `/api/admin/enquiries/:id/notes` | owner | add a private note |
| DELETE | `/api/admin/enquiries/:id` | owner | permanent delete (`confirmation: "DELETE"`) |
| GET | `/api/admin/export` | owner | full JSON export (download) |
| GET | `/api/admin/badge` | owner | unread count for the app icon badge |
| GET | `/api/admin/notifications` | owner | notification history (latest 100) |
| POST | `/api/admin/notifications/read` | owner | mark all read |
| GET | `/api/admin/settings` | owner | preferences, devices, job counts, push keys, worker state |
| PATCH | `/api/admin/settings` | owner | preferences (new enquiries, follow-ups, daily summary, hour, timezone) |
| POST | `/api/admin/push/subscribe` | owner | register a browser push subscription |
| DELETE | `/api/admin/push/:id` | owner | disable a device |
| POST | `/api/admin/push/test` | owner | queue a test notification |
| GET | `/api/admin/jobs` | owner | push delivery jobs and errors |
| POST | `/api/admin/jobs/retry` | owner | requeue failed jobs |
| POST | `/api/admin/worker` | owner | run the scheduler + dispatcher now |
| GET | `/api/cron` | bearer secret | the scheduler entry point for Vercel Cron / external cron |

## Public submission contract

`POST /api/enquiries` accepts:

```json
{
  "submissionId": "uuid-v4",
  "type": "speaking | mentoring | contact",
  "fields": { "name": "…", "email": "…", "...": "…" }
}
```

It then: checks the origin, applies an IP rate limit (20 per hour), validates with
Zod (field names, 500-char caps except `msg`/`goal` at 10 000), verifies required
per-type fields, validates email and date formats and the allowed select options,
checks the honeypot, trims everything, computes a content hash and inserts inside a
transaction — returning the same id if the same `submissionId` arrives twice. A new
enquiry creates a notification event and a push job, then dispatches immediately via
`waitUntil` on Vercel.

Required per type (server-side, exact):

- `speaking`: `name email org event date place format size topic`
- `mentoring`: `name email session date time who goal ok` (with `ok === "on"`)
- `contact`: `name email cat msg`

This is why the field `name` attributes in file 04 must never be renamed.


---

<a id="53"></a>
# §5.3 — The database schema and crypto

Provider: **Turso (libSQL)** in production, a local `file:data/rojas.db` in
development and tests. Accessed over HTTPS through `@libsql/client` (web client on
Vercel).

Tables (created automatically on first connection, schema version `1`):

- `admins` — exactly one row, `id=1`: username, scrypt password hash, encrypted TOTP
  secret and pending secret, TOTP replay step, hashed recovery codes.
- `sessions` — hashed session id, CSRF token, timestamps, device label, `mfa_ok`.
- `rate_limits` — database-backed counters (`key`, `count`, `expires_at`).
- `enquiries` — the CRM record: `submission_id` (unique), `submission_hash`, `type`,
  `category`, `name`, `email`, `organisation`, `message`, `fields` (JSON), `status`
  (`new | in_progress | awaiting_reply | booked | closed`), `unread`, `archived`,
  `outcome` (`'' | completed | declined | not_proceeding | spam`), `follow_up`,
  `reminder_for`, `version` (optimistic locking), `created_at`, `updated_at`.
- `activity` — append-only history per enquiry (`created`, `note`, `status`, `unread`,
  `archived`, `outcome`, `followup`).
- `notifications` — permanent in-app notification history (`event_key` unique).
- `subscriptions` — Web Push devices (endpoint, keys, label, last success/error).
- `jobs` — transactional outbox for push delivery with `attempts`, `available_at`,
  `locked_until`, exponential backoff, states `pending | processing | sent | failed |
  cancelled`.
- `settings` — key/value: `preferences` JSON and `schema_version`.
- `audit` — coarse security audit trail.

Cryptography in `server/db.js`:

- Passwords: **scrypt** with a 16-byte random salt, stored `salt:hex`.
- Session ids: 32 random bytes; only the SHA-256 hash is stored.
- TOTP secrets at rest: **AES-256-GCM** with `ENCRYPTION_KEY` (64 hex chars), random
  12-byte IV, tag stored alongside.
- Recovery codes: SHA-256 hashed, single use.
- Origin checks with constant-time comparison; 14-day sessions; CSRF on every
  mutation.


---

<a id="54"></a>
# §5.4 — The admin app's own design system

The admin app is a **separate visual world**: a calm, paper-like private office, not
the editorial public site. Its full stylesheet is in §5.6 (about 2 400 formatted
lines). Its design tokens are:

```css
:root {
  --paper: #F3F1EC;        /* page background — same warm paper as the site */
  --surface: #FBFAF7;      /* cards and panels */
  --ink: #171A1C;          /* headline and body ink */
  --muted: #74756E;        /* secondary text */
  --line: #DEDCD4;         /* borders */
  --red: #C5321A;          /* the same brick red */
  --red-light: #F7E9E2;    /* red wash for notices */
  --green: #3F6752;        /* success / connected */
  --radius: 12px;
  --body: Hanken, system-ui, sans-serif;
  --display: Shoulders, Impact, sans-serif;
  color-scheme: light;     /* the admin app is deliberately light-only */
}
```

Fonts are self-hosted and declared with `@font-face`:

```css
@font-face { font-family: Hanken;    src: url('/admin/assets/body.ttf')          format('truetype'); font-weight: 400; }
@font-face { font-family: Hanken;    src: url('/admin/assets/body-semibold.ttf') format('truetype'); font-weight: 600; }
@font-face { font-family: Hanken;    src: url('/admin/assets/body-bold.ttf')     format('truetype'); font-weight: 700; }
@font-face { font-family: Shoulders; src: url('/admin/assets/display.ttf')       format('truetype'); font-weight: 800; }
@font-face { font-family: Shirt;     src: url('/admin/assets/number.ttf')        format('truetype'); font-weight: 600; }
```

Key admin components and where they are styled: `.shell` + `.sidebar` + `.workspace`
+ `.topbar` (desktop frame, 1150 px breakpoint), `.bottom-nav` (phone), `.login-layout`
(two-panel login), `.page-heading`, `.stat`, `.enquiry-card`, `.detail-layout`,
`.panel`, `.dialog*` (native `<dialog>`), `.notice` (`success` / `warning`), `.chip`,
`.status-pill`, `.settings-grid`, `.setup-banner`, `.global-banner`, `.toast`,
`.switch`, `.install-steps`, `.device`, `.job-row`, `.recovery-codes`, `.qr-code`,
`.secret`.

Icons: a set of **23 inline SVG paths** defined in `app.js` (`icons` object) and
rendered by `icon(name)`. Stroke-based, 24 × 24 viewBox, `stroke-width: 1.65`,
`stroke: currentColor`, round caps. There is no icon font and no external icon set.
If you restyle buttons, note that the icons inherit `currentColor` and their size
from `svg { width: 20px; height: 20px }` in the stylesheet.

The admin app's colour count is large (64 hex values) because it has many semantic
tints (category avatars, status pills, notices, devices, recovery codes, etc.).
A full list is not useful to memorise; the stylesheet in §5.6 is the source of truth.


---

<a id="55"></a>
# §5.5 — Admin markup and service worker (complete source)

## The app shell — `public/admin/index.html`

The entire document: head with PWA meta, manifest link, icon links, stylesheet, module
script, then `<a class="skip">`, `<div id="app">` with a boot state, `#toast`, the
`<dialog id="modal">` and a `<noscript>` message. Clicking anything happens in
`app.js`.

```html title="public/admin/index.html"
<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
    <meta name="theme-color" content="#F3F1EC" />
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="default" />
    <meta name="apple-mobile-web-app-title" content="Rojas Admin" />
    <meta name="robots" content="noindex,nofollow" />
    <title>Rojas Admin — Private office</title>
    <link rel="manifest" href="/admin/manifest.webmanifest" />
    <link rel="icon" href="/favicon.png" type="image/png" />
    <link rel="apple-touch-icon" href="/admin/assets/icon-180.png" />
    <link rel="stylesheet" href="/admin/style.css" />
    <script type="module" src="/admin/app.js"></script>
  </head>
  <body>
    <a class="skip" href="#main">Skip to content</a>
    <div id="app">
      <div class="boot">
        <span class="number">12</span>
        <p>Opening your private office…</p>
      </div>
    </div>
    <div id="toast" role="status" aria-live="polite"></div>
    <dialog id="modal" aria-labelledby="modal-title"></dialog>
    <noscript>This private app needs JavaScript. Please enable it to sign in.</noscript>
  </body>
</html>
```

## The manifest — `public/admin/manifest.webmanifest`

Standalone display, `/admin/` scope and start URL, paper/red icon set, and two
shortcuts (Inbox, Follow-ups).

```json title="public/admin/manifest.webmanifest"
{
  "id": "/admin/",
  "name": "Rojas Admin",
  "short_name": "Rojas Admin",
  "description": "Alexéi’s private enquiry inbox and follow-ups.",
  "start_url": "/admin/",
  "scope": "/admin/",
  "display": "standalone",
  "background_color": "#F3F1EC",
  "theme_color": "#F3F1EC",
  "lang": "en-GB",
  "icons": [
    {
      "src": "/admin/assets/icon-192.png",
      "sizes": "192x192",
      "type": "image/png",
      "purpose": "any"
    },
    {
      "src": "/admin/assets/icon-512.png",
      "sizes": "512x512",
      "type": "image/png",
      "purpose": "any maskable"
    }
  ],
  "shortcuts": [
    { "name": "Inbox", "url": "/admin/" },
    { "name": "Follow-ups", "url": "/admin/?view=followups" }
  ]
}
```

## The service worker — `public/admin/sw.js`

Behaviour: caches the shell (`rojas-shell-v6`), never caches API responses, navigation
falls back to the cached `/admin/` when offline, and it handles `push` (lock-screen
notification + app icon badge refresh) and `notificationclick` (focus or open the
enquiry). Note the shell list includes every self-hosted font, so a font change means
updating both the CSS and this list (and bumping the cache name).

```js title="public/admin/sw.js"
const CACHE = 'rojas-shell-v6';
const SHELL = [
  '/admin/',
  '/admin/index.html',
  '/admin/style.css',
  '/admin/app.js',
  '/admin/assets/body.ttf',
  '/admin/assets/body-semibold.ttf',
  '/admin/assets/body-bold.ttf',
  '/admin/assets/display.ttf',
  '/admin/assets/number.ttf',
  '/admin/assets/icon-192.png',
  '/admin/assets/icon-512.png',
];
self.addEventListener('install', (e) =>
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))),
);
self.addEventListener('message', (e) => {
  if (e.data?.type === 'ACTIVATE_UPDATE') self.skipWaiting();
});
self.addEventListener('activate', (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith('rojas-shell-') && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (
    u.origin !== self.location.origin ||
    !u.pathname.startsWith('/admin/') ||
    e.request.method !== 'GET'
  )
    return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).catch(() => caches.match('/admin/')));
    return;
  }
  if (SHELL.includes(u.pathname))
    e.respondWith(caches.match(e.request).then((c) => c || fetch(e.request)));
  // API responses, names, messages, notes and credentials are never cached.
});
self.addEventListener('push', (e) =>
  e.waitUntil(
    (async () => {
      let data = {};
      try {
        data = e.data?.json() || {};
      } catch {}
      const url =
        typeof data.url === 'string' && data.url.startsWith('/admin/') ? data.url : '/admin/';
      await self.registration.showNotification(data.title || 'Rojas Admin', {
        body: data.body || 'Open your private office for an update.',
        icon: '/admin/assets/icon-192.png',
        badge: '/admin/assets/icon-192.png',
        tag: data.tag || data.id || 'rojas-update',
        data: { url },
        renotify: false,
      });
      try {
        const r = await fetch('/api/admin/badge', { cache: 'no-store' });
        if (r.ok) {
          const { unread } = await r.json();
          if (self.navigator.setAppBadge) await self.navigator.setAppBadge(unread);
        }
      } catch {}
    })(),
  ),
);
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(
    (async () => {
      const url = new URL(e.notification.data?.url || '/admin/', self.location.origin);
      if (url.origin !== self.location.origin || !url.pathname.startsWith('/admin/')) return;
      const windows = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const w of windows)
        if (new URL(w.url).pathname.startsWith('/admin/')) {
          await w.navigate(url.href);
          await w.focus();
          return;
        }
      await clients.openWindow(url.href);
    })(),
  );
});
```


---

<a id="56"></a>
# §5.6 — Admin styles (complete source)

The whole stylesheet, in its original order.

```css title="public/admin/style.css"
@font-face {
  font-family: Hanken;
  src: url("/admin/assets/body.ttf") format("truetype");
  font-weight: 400;
  font-display: swap;
}
@font-face {
  font-family: Hanken;
  src: url("/admin/assets/body-semibold.ttf") format("truetype");
  font-weight: 600;
  font-display: swap;
}
@font-face {
  font-family: Hanken;
  src: url("/admin/assets/body-bold.ttf") format("truetype");
  font-weight: 700;
  font-display: swap;
}
@font-face {
  font-family: Shoulders;
  src: url("/admin/assets/display.ttf") format("truetype");
  font-weight: 800;
  font-display: swap;
}
@font-face {
  font-family: Shirt;
  src: url("/admin/assets/number.ttf") format("truetype");
  font-weight: 600;
  font-display: swap;
}
:root {
  --paper: #f3f1ec;
  --surface: #fbfaf7;
  --ink: #171a1c;
  --muted: #74756e;
  --line: #dedcd4;
  --red: #c5321a;
  --red-light: #f7e9e2;
  --green: #3f6752;
  --radius: 12px;
  --body: Hanken, system-ui, sans-serif;
  --display: Shoulders, Impact, sans-serif;
  color-scheme: light;
}
* {
  box-sizing: border-box;
}
body {
  margin: 0;
  background: var(--paper);
  color: var(--ink);
  font: 400 15px/1.5 var(--body);
  -webkit-font-smoothing: antialiased;
}
button,
input,
select,
textarea {
  font: inherit;
}
button,
a,
input,
textarea,
select {
  -webkit-tap-highlight-color: transparent;
}
button,
a {
  touch-action: manipulation;
}
button {
  cursor: pointer;
}
a {
  color: inherit;
}
button {
  color: inherit;
}
button:disabled {
  opacity: 0.55;
  cursor: wait;
}
button:focus-visible,
a:focus-visible,
input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 3px solid #c5321a77;
  outline-offset: 3px;
}
button svg {
  pointer-events: none;
}
svg {
  width: 20px;
  height: 20px;
  vertical-align: middle;
  flex-shrink: 0;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.65;
  stroke-linecap: round;
  stroke-linejoin: round;
}
h1,
h2,
h3,
p {
  margin: 0;
}
h1,
h2 {
  font-family: var(--display);
  font-weight: 800;
  text-transform: uppercase;
  line-height: 0.98;
}
h1 {
  font-size: clamp(42px, 5vw, 66px);
  letter-spacing: -0.02em;
}
h2 {
  font-size: 30px;
}
h3 {
  font-size: 16px;
  font-weight: 700;
}
small,
.caption {
  font-size: 12px;
  color: var(--muted);
}
.muted {
  color: var(--muted);
}
.eyebrow {
  font-size: 10px;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  font-weight: 700;
}
.number {
  display: inline-grid;
  place-items: center;
  width: 39px;
  height: 43px;
  background: var(--red);
  color: #fff;
  font:
    600 34px/1 Shirt,
    var(--display);
  padding-top: 4px;
  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);
  border-radius: 4px;
}
.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  text-decoration: none;
}
.brand b {
  font-size: 16px;
  letter-spacing: -0.03em;
}
.brand small {
  display: block;
  font-size: 9px;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  margin-top: 3px;
}
.skip {
  position: fixed;
  left: 16px;
  top: -100px;
  z-index: 99;
  background: var(--ink);
  color: white;
  padding: 12px;
}
.skip:focus {
  top: 8px;
}
.boot {
  min-height: 100svh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
}
.boot p {
  color: var(--muted);
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 44px;
  padding: 10px 20px;
  border-radius: 99px;
  background: var(--red);
  color: #fff;
  border: 1px solid var(--red);
  text-decoration: none;
  font-weight: 600;
  font-size: 13px;
  line-height: 1.3;
  transition:
    background 0.16s,
    transform 0.16s;
}
.btn:hover {
  background: #a92815;
}
.btn.secondary {
  background: transparent;
  color: var(--ink);
  border-color: var(--line);
}
.btn.secondary:hover {
  background: #eae7df;
}
.btn.dark {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}
.btn.danger {
  background: transparent;
  color: var(--red);
  border-color: #dbb8ac;
}
.btn.small {
  min-height: 38px;
  padding: 8px 14px;
  font-size: 12px;
}
.icon-btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: 1px solid var(--line);
  border-radius: 50%;
  width: 42px;
  height: 42px;
  flex-shrink: 0;
}
.icon-btn:hover {
  background: #eae7df;
}
.icon-btn .dot {
  position: absolute;
  top: 3px;
  right: 3px;
  border: 2px solid var(--paper);
  width: 10px;
  height: 10px;
}
.dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  background: var(--red);
  border-radius: 50%;
  flex-shrink: 0;
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.spread {
  justify-content: space-between;
}
.stack {
  display: grid;
  gap: 16px;
}
.field {
  display: grid;
  gap: 7px;
}
.field label {
  font-size: 12px;
  font-weight: 600;
}
.field input,
.field textarea,
.field select,
.search input {
  width: 100%;
  min-width: 0;
  min-height: 46px;
  border: 1px solid var(--line);
  background: var(--surface);
  border-radius: 7px;
  padding: 12px 14px;
  color: var(--ink);
}
.field textarea {
  resize: vertical;
  min-height: 110px;
}
.field select {
  appearance: auto;
}
.field small {
  line-height: 1.5;
}
.form-error {
  color: #ad291b;
  font-size: 13px;
  min-height: 20px;
}
.password-wrap {
  position: relative;
}
.password-wrap input {
  padding-right: 62px;
}
.password-wrap button {
  position: absolute;
  right: 5px;
  top: 5px;
  min-height: 36px;
  border: 0;
  background: none;
  font-size: 12px;
  color: var(--muted);
}
.rule {
  height: 1px;
  background: var(--line);
  margin: 24px 0;
}
.notice {
  display: flex;
  gap: 12px;
  padding: 16px;
  border: 1px solid var(--line);
  border-radius: 9px;
  font-size: 13px;
  background: #eeece5;
  line-height: 1.6;
}
.notice strong {
  display: block;
}
.notice.warning {
  background: #f9ecda;
  border-color: #e8d4b6;
}
.notice.success {
  background: #eaf0e9;
  border-color: #cbd8cb;
}
.link-btn {
  border: 0;
  background: transparent;
  padding: 5px 0;
  font: 600 12px var(--body);
  color: var(--red);
  text-decoration: underline;
  text-underline-offset: 3px;
}
.back-link {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  text-decoration: none;
  color: var(--muted);
}
/* Sign in */
.login-layout {
  min-height: 100svh;
  display: grid;
  grid-template-columns: 1fr 1fr;
}
.login-story {
  background: #141718;
  color: var(--paper);
  padding: 44px clamp(32px, 6vw, 96px);
  display: flex;
  flex-direction: column;
  position: relative;
  overflow: hidden;
}
.login-story .brand small {
  color: #a6a69d;
}
.login-copy {
  margin: auto 0;
  padding: 72px 0;
  position: relative;
  z-index: 1;
}
.login-copy .eyebrow {
  color: #e98970;
  margin-bottom: 22px;
}
.login-copy h1 {
  font-size: clamp(60px, 7.7vw, 112px);
  max-width: 8ch;
  line-height: 0.9;
}
.login-copy > p:last-child {
  margin-top: 28px;
  color: #a7aaa4;
  max-width: 29ch;
  line-height: 1.7;
}
.login-footer {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #a6aaa1;
  font-size: 11px;
}
.login-story:after {
  content: "12";
  position: absolute;
  right: -35px;
  bottom: -185px;
  font: 600 600px/0.9 Shirt;
  opacity: 0.035;
  pointer-events: none;
}
.login-form-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 28px;
  min-width: 0;
}
.login-form {
  width: 100%;
  max-width: 340px;
}
.login-form .eyebrow {
  color: var(--red);
  margin-bottom: 16px;
}
.login-form h2 {
  font-size: 48px;
  margin-bottom: 12px;
}
.login-form > p {
  color: var(--muted);
  font-size: 14px;
  margin-bottom: 32px;
}
.login-form .btn {
  width: 100%;
  margin-top: 6px;
}
.login-bottom {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 11px;
  color: var(--muted);
  margin-top: 24px;
}
.login-form footer {
  margin-top: 48px;
  padding-top: 22px;
  border-top: 1px solid var(--line);
}
/* App frame */
.shell {
  display: grid;
  grid-template-columns: 230px minmax(0, 1fr);
  min-height: 100svh;
}
.sidebar {
  position: sticky;
  top: 0;
  height: 100svh;
  border-right: 1px solid var(--line);
  padding: 32px 22px 24px;
  display: flex;
  flex-direction: column;
  gap: 42px;
  background: var(--paper);
}
.sidebar .brand {
  padding-left: 4px;
}
.sidebar nav {
  display: grid;
  gap: 8px;
}
.nav-item {
  display: flex;
  align-items: center;
  gap: 13px;
  text-decoration: none;
  min-height: 46px;
  padding: 10px 13px;
  font-size: 13px;
  color: var(--muted);
  border-radius: 7px;
}
.nav-item.active {
  background: #e7e4db;
  color: var(--ink);
  font-weight: 700;
}
.nav-item.active svg {
  color: var(--red);
}
.nav-item .nav-count {
  margin-left: auto;
  font-size: 10px;
  min-width: 21px;
  min-height: 21px;
  background: var(--ink);
  color: var(--paper);
  border-radius: 50%;
  display: grid;
  place-items: center;
}
.sidebar-bottom {
  margin-top: auto;
  display: grid;
  gap: 20px;
}
.sidebar-bottom a {
  display: flex;
  gap: 9px;
  text-decoration: none;
  align-items: center;
  font-size: 12px;
  color: var(--muted);
  padding-left: 13px;
}
.account {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 18px 0 0 10px;
  border-top: 1px solid var(--line);
}
.avatar {
  width: 32px;
  height: 32px;
  border: 1px solid var(--line);
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 10px;
  font-weight: 700;
  background: var(--surface);
}
.account b {
  font-size: 12px;
}
.account small {
  display: block;
  font-size: 10px;
}
.account button {
  border: 0;
  background: transparent;
  margin-left: auto;
  min-width: 40px;
  min-height: 40px;
  color: var(--muted);
}
.workspace {
  min-width: 0;
}
.topbar {
  height: 80px;
  border-bottom: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 44px;
}
.breadcrumb {
  font-size: 11px;
  color: var(--muted);
  display: flex;
  gap: 9px;
  align-items: center;
}
.topbar .right {
  display: flex;
  align-items: center;
  gap: 16px;
}
.sync-label {
  font-size: 10px;
  color: var(--muted);
  display: flex;
  align-items: center;
  gap: 7px;
}
.sync-label .dot {
  background: #5b8064;
  width: 5px;
  height: 5px;
}
.topbar .mobile-brand {
  display: none;
}
.main {
  max-width: 1300px;
  margin: 0 auto;
  padding: 42px 44px 72px;
}
.page-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 28px;
}
.page-heading .eyebrow {
  font-size: 9px;
  color: var(--muted);
  margin-bottom: 10px;
}
.page-heading h1 {
  margin-bottom: 10px;
}
.page-heading p {
  color: var(--muted);
  font-size: 13px;
}
.page-heading .heading-aside {
  align-self: flex-end;
  padding-bottom: 5px;
}
.stats {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-bottom: 28px;
}
.stat {
  padding: 21px 22px;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  text-align: left;
  background: transparent;
  position: relative;
}
.stat:hover {
  background: #ece9e1;
}
.stat.active {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--paper);
}
.stat .label {
  display: flex;
  gap: 10px;
  justify-content: space-between;
  font-size: 11px;
  color: var(--muted);
}
.stat.active .label {
  color: #b5b5ac;
}
.stat svg {
  width: 15px;
  height: 15px;
}
.stat b {
  font: 800 43px/1 var(--display);
  display: block;
  margin-top: 16px;
}
.setup-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  padding: 22px 24px;
  background: #e9e6dd;
  border: 1px solid var(--line);
  border-radius: 10px;
  margin-bottom: 28px;
}
.setup-banner > div {
  display: flex;
  align-items: center;
  gap: 16px;
}
.setup-banner .banner-icon {
  width: 43px;
  height: 43px;
  display: grid;
  place-items: center;
  background: var(--paper);
  border-radius: 9px;
  flex-shrink: 0;
}
.setup-banner h3 {
  font-size: 13px;
  margin-bottom: 4px;
}
.setup-banner p {
  font-size: 11px;
  color: var(--muted);
  max-width: 50ch;
}
.setup-banner .btn {
  white-space: nowrap;
}
.toolbar {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  align-items: center;
  margin: 0 0 20px;
}
.tabs {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  max-width: 100%;
  scrollbar-width: none;
}
.chip {
  white-space: nowrap;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 99px;
  padding: 9px 14px;
  font-size: 11px;
  min-height: 38px;
  color: var(--muted);
}
.chip.active {
  background: var(--surface);
  border-color: var(--line);
  color: var(--ink);
  font-weight: 700;
}
.search {
  position: relative;
  min-width: 180px;
  max-width: 260px;
  flex: 1;
}
.search svg {
  position: absolute;
  left: 12px;
  top: 13px;
  width: 16px;
  height: 16px;
  color: var(--muted);
}
.search input {
  min-height: 42px;
  font-size: 12px;
  padding: 10px 12px 10px 36px;
  background: transparent;
}
.list-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0 2px 13px;
  font-size: 10px;
  color: var(--muted);
  letter-spacing: 0.02em;
}
.list-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}
.list-tools select {
  max-width: 130px;
  background: transparent;
  border: 0;
  font-size: 11px;
  color: var(--muted);
  padding: 8px;
  min-height: 36px;
}
.enquiry-list {
  display: grid;
  gap: 10px;
}
.enquiry-card {
  display: grid;
  grid-template-columns: 41px minmax(0, 1fr) auto;
  gap: 15px;
  text-align: left;
  width: 100%;
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 21px;
  transition:
    border-color 0.15s,
    transform 0.15s;
}
.enquiry-card:hover {
  border-color: #aaa99d;
  transform: translateY(-1px);
}
.enquiry-card.unread {
  border-left: 3px solid var(--red);
  padding-left: 19px;
}
.card-avatar {
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  background: #ece8dd;
  border-radius: 9px;
  font: 600 12px var(--body);
  color: #6b695c;
}
.card-avatar.mentoring {
  background: #e4eae1;
  color: #52674e;
}
.card-avatar.other {
  background: #e5e8eb;
  color: #536272;
}
.card-name {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.4;
}
.card-name .org {
  font-weight: 400;
  color: var(--muted);
  font-size: 11px;
}
.category {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.015em;
  padding: 3px 7px;
  border-radius: 4px;
  background: #efe7db;
  color: #886332;
  white-space: nowrap;
}
.category.mentoring {
  background: #e5ede2;
  color: #547047;
}
.category.other {
  background: #e6eaf0;
  color: #596a7f;
}
.card-subject {
  display: block;
  font-size: 12px;
  color: var(--ink);
  margin-top: 7px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  line-height: 1.5;
}
.card-preview {
  display: block;
  font-size: 11px;
  color: var(--muted);
  margin-top: 4px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.card-bottom {
  display: flex;
  align-items: center;
  gap: 13px;
  margin-top: 14px;
  font-size: 10px;
  color: var(--muted);
  flex-wrap: wrap;
}
.status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 9px;
  line-height: 1.3;
  color: var(--muted);
}
.status-pill .dot {
  background: #b9b7ad;
  width: 5px;
  height: 5px;
}
.status-pill.new .dot {
  background: var(--red);
}
.status-pill.booked .dot {
  background: var(--green);
}
.card-date {
  text-align: right;
  color: var(--muted);
  font-size: 10px;
  white-space: nowrap;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
}
.card-date svg {
  width: 15px;
  height: 15px;
}
.due {
  color: #af482a;
  font-size: 10px;
  display: inline-flex;
  gap: 5px;
  align-items: center;
}
.due svg {
  width: 12px;
  height: 12px;
}
.empty {
  padding: 64px 24px;
  text-align: center;
  border: 1px dashed #cfccc1;
  border-radius: 12px;
  display: grid;
  justify-items: center;
  gap: 14px;
}
.empty .empty-icon {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  background: #e9e6dd;
  display: grid;
  place-items: center;
  color: #7d7b70;
}
.empty svg {
  width: 25px;
  height: 25px;
}
.empty h2 {
  font-size: 32px;
}
.empty p {
  font-size: 12px;
  color: var(--muted);
  max-width: 40ch;
}
.load-more {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}
.footer-note {
  margin-top: 28px;
  display: flex;
  justify-content: space-between;
  color: var(--muted);
  font-size: 10px;
  gap: 12px;
}
.footer-note span {
  display: flex;
  gap: 5px;
  align-items: center;
}
.footer-note svg {
  width: 12px;
  height: 12px;
}
.bottom-nav {
  display: none;
}
.global-banner {
  padding: 10px 16px;
  background: #f6e5cc;
  border-bottom: 1px solid #e1cba7;
  font-size: 12px;
  text-align: center;
}
.update-banner {
  background: #e6eddf;
}
.update-banner button {
  margin-left: 12px;
}
/* Detail */
.detail-top {
  margin-bottom: 24px;
}
.detail-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 290px;
  gap: 24px;
}
.detail-main,
.detail-aside {
  min-width: 0;
  display: grid;
  gap: 22px;
  align-content: start;
}
.panel {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 26px;
  min-width: 0;
}
.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 24px;
}
.panel-header h2 {
  font-size: 27px;
}
.person {
  display: flex;
  gap: 15px;
  align-items: center;
}
.person .card-avatar {
  width: 48px;
  height: 48px;
}
.person h1 {
  font-family: var(--body);
  font-size: 23px;
  text-transform: none;
  letter-spacing: -0.03em;
  line-height: 1.2;
}
.person p {
  color: var(--muted);
  font-size: 12px;
  margin-top: 5px;
}
.contact-links {
  display: flex;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 20px;
}
.contact-links a {
  font-size: 12px;
  color: var(--muted);
  text-decoration: none;
  display: flex;
  gap: 7px;
  align-items: center;
  overflow-wrap: anywhere;
}
.contact-links svg {
  width: 15px;
  height: 15px;
}
.message {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  font-size: 13px;
  line-height: 1.9;
  color: #4e504a;
}
.details-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 22px 24px;
}
.details-grid > div {
  min-width: 0;
}
.details-grid dt {
  font-size: 10px;
  color: var(--muted);
  margin-bottom: 7px;
}
.details-grid dd {
  margin: 0;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.details-grid .wide {
  grid-column: 1/-1;
}
.detail-actions {
  display: grid;
  gap: 12px;
}
.detail-actions .btn {
  width: 100%;
}
.detail-actions .field label {
  font-size: 11px;
}
.activity-list {
  display: grid;
  gap: 0;
}
.activity-item {
  padding: 14px 0 14px 20px;
  border-left: 1px solid var(--line);
  position: relative;
  font-size: 12px;
  overflow-wrap: anywhere;
}
.activity-item:before {
  content: "";
  position: absolute;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  left: -4px;
  top: 20px;
  background: #c2bfb2;
}
.activity-item.note:before {
  background: var(--red);
}
.activity-item small {
  font-size: 10px;
}
.activity-item p {
  white-space: pre-wrap;
  margin-top: 5px;
  color: #4e504a;
}
.note-form textarea {
  background: var(--paper);
  font-size: 13px;
}
.note-form .btn {
  margin-top: 12px;
}
.follow-date {
  font-size: 12px;
  padding: 12px 0;
  color: var(--muted);
}
.tiny-actions {
  display: flex;
  gap: 14px;
  flex-wrap: wrap;
  margin-top: 8px;
}
.tiny-actions button {
  font-size: 11px;
}
.detail-more {
  display: flex;
  align-items: center;
  gap: 8px;
}
.danger-text {
  color: var(--red);
}
/* Settings */
.settings-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  align-items: start;
}
.settings-grid .panel {
  padding: 25px;
}
.settings-grid .full {
  grid-column: 1/-1;
}
.settings-grid p {
  font-size: 12px;
  color: var(--muted);
  line-height: 1.7;
}
.settings-grid h3 {
  font-size: 13px;
}
.settings-grid .panel-header {
  margin-bottom: 18px;
}
.setting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 16px 0;
  border-top: 1px solid var(--line);
}
.setting-row:first-child {
  border-top: 0;
}
.setting-row p {
  font-size: 11px;
  margin-top: 3px;
}
.switch {
  appearance: none;
  width: 40px;
  height: 24px;
  background: #cfcdc3;
  border-radius: 20px;
  position: relative;
  cursor: pointer;
  flex-shrink: 0;
  border: 0;
  transition: background 0.2s;
}
.switch:before {
  content: "";
  position: absolute;
  left: 3px;
  top: 3px;
  width: 18px;
  height: 18px;
  background: white;
  border-radius: 50%;
  transition: transform 0.2s;
  box-shadow: 0 1px 2px #0001;
}
.switch:checked {
  background: var(--red);
}
.switch:checked:before {
  transform: translateX(16px);
}
.install-steps {
  list-style: none;
  padding: 0;
  margin: 20px 0;
  display: grid;
  gap: 14px;
  counter-reset: steps;
}
.install-steps li {
  counter-increment: steps;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  font-size: 12px;
  line-height: 1.6;
  color: #56584f;
}
.install-steps li:before {
  content: counter(steps, decimal-leading-zero);
  font-size: 10px;
  font-weight: 700;
  min-width: 24px;
  min-height: 24px;
  display: grid;
  place-items: center;
  border: 1px solid var(--line);
  border-radius: 50%;
  color: var(--red);
}
.device {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 15px 0;
  border-top: 1px solid var(--line);
}
.device > div {
  min-width: 0;
  flex: 1;
}
.device p {
  overflow-wrap: anywhere;
}
.device svg {
  color: var(--muted);
  width: 17px;
  height: 17px;
  margin-top: 3px;
}
.device button {
  font-size: 10px;
}
.health-line {
  display: flex;
  justify-content: space-between;
  gap: 14px;
  border-top: 1px solid var(--line);
  padding: 12px 0;
  font-size: 11px;
  color: var(--muted);
}
.health-line b {
  font-size: 11px;
  text-align: right;
  color: var(--ink);
  font-weight: 600;
}
.badge {
  font-size: 9px;
  padding: 4px 7px;
  border-radius: 4px;
  background: #e7e9e1;
  color: #52634d;
}
.settings-cta {
  display: flex;
  gap: 10px;
  margin-top: 20px;
  flex-wrap: wrap;
}
.settings-grid .field input,
.settings-grid .field select {
  font-size: 13px;
}
.section-heading {
  margin: 28px 0 12px;
  font-size: 10px;
  color: var(--muted);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.check-line {
  display: flex;
  gap: 10px;
  align-items: flex-start;
  font-size: 12px;
}
.check-line input {
  accent-color: var(--red);
  width: 18px;
  height: 18px;
  flex-shrink: 0;
}
/* Dialog / feedback */
dialog {
  border: 1px solid var(--line);
  background: var(--paper);
  color: var(--ink);
  padding: 28px;
  border-radius: 16px;
  width: calc(100% - 32px);
  max-width: 500px;
  max-height: 85svh;
  overflow: auto;
  box-shadow: 0 30px 100px #0003;
}
dialog::backdrop {
  background: #10131288;
  backdrop-filter: blur(3px);
}
.dialog-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
}
.dialog-header h2 {
  font-size: 32px;
}
.dialog-copy {
  font-size: 13px;
  line-height: 1.7;
  color: var(--muted);
  margin-bottom: 20px;
}
.dialog-actions {
  display: flex;
  gap: 10px;
  justify-content: flex-end;
  margin-top: 24px;
}
.notification-item {
  display: block;
  text-align: left;
  width: 100%;
  padding: 16px 0;
  border: 0;
  border-top: 1px solid var(--line);
  background: none;
}
.notification-item strong {
  display: block;
  font-size: 13px;
  margin-bottom: 4px;
}
.notification-item p {
  font-size: 11px;
  color: var(--muted);
  margin: 4px 0;
}
.notification-item small {
  font-size: 10px;
}
.notification-item.unread strong:before {
  content: "";
  display: inline-block;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--red);
  margin-right: 7px;
}
.qr-code {
  display: block;
  width: 210px;
  height: 210px;
  margin: 16px auto;
}
.secret {
  display: block;
  padding: 12px;
  background: #e9e6de;
  border-radius: 5px;
  word-break: break-all;
  font: 12px monospace;
  user-select: all;
  margin: 12px 0;
}
.recovery-codes {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  font: 12px monospace;
  background: #e8e5dc;
  padding: 16px;
  user-select: all;
}
.job-row {
  border-top: 1px solid var(--line);
  padding: 12px 0;
  font-size: 11px;
}
.job-row b {
  text-transform: capitalize;
}
.job-row small {
  display: block;
}
.job-row .danger-text {
  font-size: 11px;
  margin-top: 3px;
}
#toast {
  position: fixed;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) translateY(120px);
  max-width: calc(100% - 32px);
  width: max-content;
  background: #202421;
  color: #fff;
  padding: 13px 21px;
  border-radius: 9px;
  font-size: 12px;
  box-shadow: 0 8px 30px #0002;
  z-index: 100;
  transition: transform 0.2s;
  pointer-events: none;
}
#toast.show {
  transform: translateX(-50%) translateY(0);
}
.loading {
  padding: 48px 0;
  color: var(--muted);
  font-size: 13px;
  text-align: center;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
@media (min-width: 1600px) {
  .main {
    padding-top: 54px;
  }
  .shell {
    grid-template-columns: 250px minmax(0, 1fr);
  }
}
@media (max-width: 1150px) {
  .shell {
    grid-template-columns: 200px minmax(0, 1fr);
  }
  .sidebar {
    padding: 28px 15px;
  }
  .main {
    padding: 32px 28px 60px;
  }
  .topbar {
    padding: 0 28px;
  }
  .detail-layout {
    grid-template-columns: minmax(0, 1fr) 250px;
    gap: 16px;
  }
  .panel {
    padding: 20px;
  }
  .toolbar {
    align-items: stretch;
    flex-direction: column;
  }
  .search {
    max-width: none;
  }
  .setup-banner {
    gap: 16px;
    padding: 18px;
  }
  .settings-grid {
    grid-template-columns: 1fr;
  }
  .settings-grid .full {
    grid-column: auto;
  }
}
@media (max-width: 800px) {
  .shell {
    grid-template-columns: 1fr;
  }
  .sidebar {
    display: none;
  }
  .topbar {
    position: sticky;
    top: 0;
    z-index: 10;
    background: #f3f1eced;
    backdrop-filter: blur(15px);
    height: calc(72px + env(safe-area-inset-top, 0px));
    padding: env(safe-area-inset-top, 0px) 24px 0;
  }
  .topbar .mobile-brand {
    display: flex;
  }
  .topbar .mobile-brand .number {
    width: 31px;
    height: 36px;
    font-size: 29px;
  }
  .topbar .brand b {
    font-size: 14px;
  }
  .topbar .brand small {
    font-size: 8px;
  }
  .breadcrumb {
    display: none;
  }
  .topbar .right {
    gap: 12px;
  }
  .main {
    padding: 30px 24px calc(100px + env(safe-area-inset-bottom, 0px));
  }
  .page-heading {
    margin-bottom: 24px;
  }
  .page-heading h1 {
    font-size: 52px;
  }
  .bottom-nav {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    position: fixed;
    z-index: 15;
    bottom: 0;
    left: 0;
    right: 0;
    border-top: 1px solid var(--line);
    background: #f3f1ecf5;
    backdrop-filter: blur(16px);
    padding: 8px max(8px, env(safe-area-inset-left, 0px)) calc(8px + env(safe-area-inset-bottom, 0px));
    gap: 8px;
  }
  .bottom-nav a {
    display: grid;
    justify-items: center;
    gap: 4px;
    text-decoration: none;
    font-size: 9px;
    min-height: 44px;
    padding: 4px;
    color: var(--muted);
  }
  .bottom-nav a.active {
    color: var(--red);
    font-weight: 700;
  }
  .bottom-nav svg {
    width: 20px;
    height: 20px;
  }
  .detail-layout {
    grid-template-columns: 1fr;
  }
  .detail-aside {
    grid-row: 1;
  }
  .detail-aside .panel {
    padding: 20px;
  }
  .detail-actions {
    grid-template-columns: 1fr 1fr;
  }
  .detail-actions .field {
    grid-column: 1/-1;
  }
  .detail-aside .followup-panel {
    display: none;
  }
  .detail-main {
    gap: 16px;
  }
  .detail-aside {
    gap: 16px;
  }
  .person h1 {
    font-size: 22px;
  }
  .settings-grid .panel {
    padding: 22px;
  }
  .login-story {
    padding: 28px;
  }
  .login-copy h1 {
    font-size: 70px;
  }
  .login-copy {
    padding: 70px 0;
  }
  .login-form-wrap {
    padding: 36px 24px;
  }
  .login-form h2 {
    font-size: 42px;
  }
  #toast {
    bottom: calc(85px + env(safe-area-inset-bottom, 0px));
  }
}
@media (max-width: 580px) {
  .login-layout {
    grid-template-columns: 1fr;
    min-height: 100svh;
    align-content: start;
  }
  .login-story {
    padding: 22px 24px 26px;
  }
  .login-story .brand .number {
    width: 31px;
    height: 36px;
    font-size: 28px;
  }
  .login-story .brand b {
    font-size: 14px;
  }
  .login-copy {
    padding: 34px 0 0;
    margin: 0;
  }
  .login-copy .eyebrow {
    font-size: 9px;
    margin-bottom: 12px;
  }
  .login-copy h1 {
    font-size: 46px;
    max-width: 15ch;
  }
  .login-copy > p:last-child,
  .login-footer {
    display: none;
  }
  .login-story:after {
    font-size: 310px;
    bottom: -140px;
    right: -15px;
  }
  .login-form-wrap {
    padding: 32px 24px 40px;
    align-items: start;
  }
  .login-form {
    max-width: 420px;
  }
  .login-form h2 {
    font-size: 37px;
  }
  .login-form .eyebrow {
    display: none;
  }
  .login-form > p {
    margin-bottom: 24px;
    font-size: 13px;
  }
  .login-form footer {
    margin-top: 30px;
  }
  .topbar {
    padding-left: 20px;
    padding-right: 20px;
  }
  .topbar .sync-label {
    font-size: 0;
    gap: 0;
  }
  .topbar .sync-label .dot {
    width: 6px;
    height: 6px;
  }
  .topbar .right {
    gap: 12px;
  }
  .main {
    padding-left: 20px;
    padding-right: 20px;
  }
  .page-heading .heading-aside {
    display: none;
  }
  .page-heading h1 {
    font-size: 48px;
  }
  .page-heading p {
    font-size: 12px;
  }
  .stats {
    gap: 8px;
    margin-bottom: 22px;
  }
  .stat {
    padding: 15px 12px;
    border-radius: 9px;
  }
  .stat .label {
    font-size: 9px;
    gap: 4px;
    min-height: 27px;
  }
  .stat .label svg {
    display: none;
  }
  .stat b {
    font-size: 36px;
    margin-top: 9px;
  }
  .setup-banner {
    display: block;
    padding: 17px;
  }
  .setup-banner > div {
    gap: 12px;
  }
  .setup-banner p {
    font-size: 10px;
  }
  .setup-banner h3 {
    font-size: 12px;
  }
  .setup-banner .banner-icon {
    width: 36px;
    height: 36px;
  }
  .setup-banner > .btn {
    margin: 14px 0 0 48px;
    min-height: 34px;
    font-size: 10px;
    padding: 8px 12px;
  }
  .toolbar {
    gap: 14px;
    margin-bottom: 14px;
  }
  .tabs {
    gap: 2px;
  }
  .chip {
    font-size: 10px;
    padding: 8px 12px;
  }
  .enquiry-card {
    padding: 17px 14px;
    gap: 11px;
    grid-template-columns: 32px minmax(0, 1fr) auto;
    border-radius: 10px;
  }
  .enquiry-card.unread {
    padding-left: 12px;
  }
  .card-avatar {
    width: 32px;
    height: 34px;
    font-size: 10px;
    border-radius: 7px;
  }
  .card-name {
    font-size: 12px;
    gap: 6px;
  }
  .card-name .org {
    display: none;
  }
  .card-date {
    font-size: 9px;
  }
  .card-subject {
    display: block;
    font-size: 11px;
    margin-top: 7px;
  }
  .card-preview {
    display: block;
    font-size: 10px;
    max-width: 36ch;
  }
  .card-bottom {
    gap: 9px;
    margin-top: 11px;
  }
  .category {
    font-size: 8px;
    padding: 3px 5px;
  }
  .status-pill {
    font-size: 8px;
  }
  .list-heading {
    font-size: 9px;
  }
  .list-tools {
    gap: 6px;
  }
  .list-tools select {
    font-size: 10px;
    max-width: 110px;
  }
  .footer-note {
    font-size: 9px;
  }
  .footer-note > span:last-child {
    display: none;
  }
  .panel {
    padding: 20px;
  }
  .panel-header {
    margin-bottom: 20px;
  }
  .panel-header h2 {
    font-size: 26px;
  }
  .details-grid {
    gap: 18px;
  }
  .details-grid dd {
    font-size: 11px;
  }
  .contact-links {
    gap: 10px;
  }
  .contact-links a {
    font-size: 11px;
  }
  .settings-grid {
    gap: 16px;
  }
  .detail-actions .btn {
    padding: 10px 12px;
    font-size: 11px;
  }
  .notification-item strong {
    font-size: 12px;
  }
  dialog {
    padding: 22px;
  }
  .dialog-header h2 {
    font-size: 29px;
  }
  .person {
    align-items: flex-start;
  }
  .person h1 {
    font-size: 21px;
  }
  .detail-top {
    margin-bottom: 20px;
  }
  .detail-more {
    gap: 5px;
  }
  .detail-more .btn {
    font-size: 10px;
    padding: 7px 10px;
  }
  .global-banner {
    font-size: 10px;
  }
}
@media (max-width: 360px) {
  .main {
    padding-left: 16px;
    padding-right: 16px;
  }
  .topbar {
    padding-left: 16px;
    padding-right: 16px;
  }
  .stat {
    padding: 12px 9px;
  }
  .stat .label {
    font-size: 8px;
  }
  .enquiry-card {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .enquiry-card > .card-avatar {
    display: none;
  }
  .chip {
    padding: 8px 10px;
  }
  .card-date {
    font-size: 8px;
  }
  .brand b {
    font-size: 13px;
  }
  .page-heading h1 {
    font-size: 44px;
  }
  .details-grid {
    grid-template-columns: 1fr;
  }
  .details-grid .wide {
    grid-column: auto;
  }
}
@media (prefers-reduced-motion: reduce) {
  *,
  *:before,
  *:after {
    animation: none !important;
    transition: none !important;
    scroll-behavior: auto !important;
  }
}

@media (max-width: 800px) {
  input,
  textarea,
  select,
  .field input,
  .field select,
  .field textarea,
  .search input,
  .settings-grid .field input,
  .settings-grid .field select {
    font-size: 16px;
  }
  .card-date {
    min-width: 40px;
  }
}
```


---

<a id="57"></a>
# §5.7 — Admin JavaScript (complete source)

The whole client app: state, API wrapper, login, shell, router, inbox (search,
filters, stats, pagination), enquiry detail (status, outcome, follow-ups, private
notes, history, delete), notifications, push enrolment, settings, account security
(password, TOTP, recovery codes, sessions), installation help and the update banner.

```js title="public/admin/app.js"
const $ = (q, root = document) => root.querySelector(q);
const requestTimeout = (ms) => {
  if (AbortSignal.timeout) return AbortSignal.timeout(ms);
  const c = new AbortController();
  setTimeout(() => c.abort(new DOMException('Connection timed out', 'TimeoutError')), ms);
  return c.signal;
};
const escape = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const icons = {
  inbox: '<path d="M4 4h16l2 12v4H2v-4L4 4Z"/><path d="M2 14h6l2 3h4l2-3h6"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  settings:
    '<path d="m9 3-.7 2.3-2.1 1.2L4 6l-2 3.5L3.5 11v2L2 14.5 4 18l2.2-.5 2.1 1.2L9 21h6l.7-2.3 2.1-1.2 2.2.5 2-3.5-1.5-1.5v-2L22 9.5 20 6l-2.2.5-2.1-1.2L15 3H9Z"/><circle cx="12" cy="12" r="3"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  back: '<path d="M20 12H4m6-6-6 6 6 6"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  external: '<path d="M14 3h7v7M21 3l-9 9M10 3H3v18h18v-7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
  share: '<path d="M12 15V2m-4 4 4-4 4 4M7 10H4v12h16V10h-3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  mail: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 5 10 8L22 5"/>',
  call: '<path d="M6 3H3C1 13 11 23 21 21v-3l-5-3-3 3-7-7 3-3-3-5Z"/>',
  refresh: '<path d="M20 8a8 8 0 1 0 0 8M20 3v5h-5"/>',
  logout: '<path d="M9 3H3v18h6m5-15 6 6-6 6m-6-6h12"/>',
  archive: '<path d="M3 3h18v5H3zM5 8v13h14V8M10 12h4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
  spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3Z"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/>',
  wifi: '<path d="M2 8a16 16 0 0 1 20 0M5 12a11 11 0 0 1 14 0m-11 4a6 6 0 0 1 8 0m-4 4h.01"/>',
  alert: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3h.01"/>',
};
const icon = (name, cls = '') =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${icons[name] || icons.inbox}</svg>`;
const brand = () =>
  `<span class="number" aria-hidden="true">12</span><span><b>Alexéi Rojas</b><small>${state.me?.localDemo ? 'Test workspace' : 'Private office'}</small></span>`;
const statuses = {
  new: 'New',
  in_progress: 'In progress',
  awaiting_reply: 'Awaiting reply',
  booked: 'Booked',
  closed: 'Closed',
};
const fieldLabels = {
  org: 'Organisation',
  phone: 'Phone number',
  event: 'Event',
  date: 'Requested date',
  place: 'Location',
  format: 'Format',
  size: 'Audience size',
  topic: 'Topic',
  budget: 'Budget',
  session: 'Session',
  time: 'Preferred time (UK)',
  who: 'Who is it for?',
  goal: 'Goals',
  msg: 'Message',
  cat: 'Enquiry category',
  ok: 'Mentoring acknowledgement',
};
const state = {
  me: null,
  settings: null,
  items: [],
  counts: { unread: 0, new: 0, attention: 0, upcoming: 0 },
  category: 'all',
  listView: 'all',
  q: '',
  next: null,
  detail: null,
  notifications: [],
  reg: null,
  installPrompt: null,
  lastSync: null,
  loading: false,
  requestId: 0,
  noteDraft: '',
  draftFor: null,
  lastUrl: location.href,
};
let toastTimer, searchTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 5000);
}
function current() {
  const p = new URLSearchParams(location.search);
  return { page: p.get('view') || 'inbox', id: p.get('enquiry') };
}
function navigate(page = 'inbox', id = null) {
  if (state.noteDraft.trim() && !confirm('Discard your unsaved private note?')) return;
  state.noteDraft = '';
  state.draftFor = null;
  const q = id ? `?enquiry=${encodeURIComponent(id)}` : page === 'inbox' ? '' : `?view=${page}`;
  history.pushState(null, '', '/admin/' + q);
  window.scrollTo(0, 0);
  renderShell();
  route();
}
async function api(url, options = {}) {
  if (!navigator.onLine)
    throw new Error('You’re offline. Reconnect before reading or saving enquiries.');
  const headers = {
    'Content-Type': 'application/json',
    ...(state.me ? { 'X-CSRF-Token': state.me.csrf } : {}),
    ...options.headers,
  };
  const res = await fetch('/api' + url, {
    credentials: 'same-origin',
    cache: 'no-store',
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: requestTimeout(25000),
  });
  let data;
  try {
    data = await res.json();
  } catch {
    throw new Error(`The server could not be reached (HTTP ${res.status}). Check /api/health.`);
  }
  if (!res.ok) {
    if (res.status === 401 && url !== '/auth/login') {
      state.me = null;
      state.items = [];
      state.detail = null;
      state.noteDraft = '';
      state.draftFor = null;
      state.notifications = [];
      renderLogin();
    }
    const err = new Error(data.error || 'Something went wrong.');
    err.status = res.status;
    throw err;
  }
  return data;
}
const dt = (value, options = {}) =>
  value
    ? new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', ...options }).format(
        new Date(Number(value)),
      )
    : '—';
const fullDate = (value) => dt(value, { year: 'numeric', hour: '2-digit', minute: '2-digit' });
function ago(value) {
  const d = Date.now() - Number(value);
  if (d < 60000) return 'Just now';
  if (d < 3600000) return `${Math.floor(d / 60000)}m ago`;
  if (d < 86400000) return `${Math.floor(d / 3600000)}h ago`;
  if (d < 7 * 86400000) return `${Math.floor(d / 86400000)}d ago`;
  return dt(value);
}
const initials = (name) =>
  String(name)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join('')
    .toUpperCase();
const categoryClass = (e) =>
  e.category === 'Speaking' ? 'speaking' : e.category === 'Mentoring' ? 'mentoring' : 'other';
const btn = (action, text, type = 'secondary', ico = '') =>
  `<button type="button" class="btn ${type}" data-action="${action}">${ico ? icon(ico) : ''}${text}</button>`;
function dialog(title, body) {
  const modal = $('#modal');
  modal.innerHTML = `<div class="dialog-header"><h2 id="modal-title">${title}</h2><button class="icon-btn" data-action="close-modal" aria-label="Close dialog">${icon('close')}</button></div>${body}`;
  if (!modal.open) modal.showModal();
}
function closeDialog() {
  $('#modal').close();
}
function errorBlock(error) {
  return `<div class="notice warning">${icon('alert')}<div><strong>We couldn’t load this.</strong>${escape(error.message)}<br><button class="link-btn" data-action="reload">Try again</button></div></div>`;
}
function renderLogin(message = '') {
  clearInterval(window.refreshTimer);
  $('#app').innerHTML =
    `<main class="login-layout" id="main"><section class="login-story"><a href="/" class="brand">${brand()}</a><div class="login-copy"><p class="eyebrow">The work beyond the pitch</p><h1>Good things start with a conversation.</h1><p>Your enquiries, opportunities and next steps. Together in one quiet place.</p></div><div class="login-footer">${icon('lock')} A private space. Just for you.</div></section><section class="login-form-wrap"><div class="login-form"><p class="eyebrow">Rojas Admin / 01</p><h2>Welcome back.</h2><p>Sign in to your private office.</p><form id="login-form" class="stack"><div class="field"><label for="username">Username</label><input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required value="alexeir"></div><div class="field"><label for="password">Password</label><div class="password-wrap"><input id="password" name="password" type="password" autocomplete="current-password" required><button type="button" data-action="show-password">Show</button></div></div><div id="mfa-field"></div><p class="form-error" role="alert">${escape(message)}</p><button class="btn" type="submit">Sign in ${icon('arrow')}</button></form><div class="login-bottom">${icon('lock')} Secure, private access</div><footer><a class="back-link" href="/">${icon('back')} Back to the website</a><p class="caption" id="login-offline">${navigator.onLine ? 'Only Alexéi can access this workspace.' : 'You’re offline. Reconnect to sign in.'}</p></footer></div></section></main>`;
}
function renderShell() {
  state.lastUrl = location.href;
  if (!state.me) {
    renderLogin();
    return;
  }
  const c = current(),
    page = c.id ? 'inbox' : c.page,
    nav = [
      ['inbox', 'Inbox', 'inbox'],
      ['followups', 'Follow-ups', 'clock'],
      ['settings', 'Settings', 'settings'],
    ];
  const navHtml = (mobile = false) =>
    nav
      .map(
        ([p, label, i]) =>
          `<a href="${p === 'inbox' ? '/admin/' : `/admin/?view=${p}`}" data-nav="${p}" class="${mobile ? '' : 'nav-item '}${page === p ? 'active' : ''}" ${page === p ? 'aria-current="page"' : ''}>${icon(i)}<span>${label}</span>${p === 'inbox' && state.counts.unread && !mobile ? `<span class="nav-count">${state.counts.unread}</span>` : ''}</a>`,
      )
      .join('');
  $('#app').innerHTML =
    `<div class="shell"><aside class="sidebar"><a class="brand" href="/admin/" data-nav="inbox">${brand()}</a><nav aria-label="Workspace">${navHtml()}</nav><div class="sidebar-bottom"><a href="/" target="_blank" rel="noopener">${icon('external')} View website</a><div class="account"><span class="avatar">AR</span><span><b>Alexéi Rojas</b><small>Personal workspace</small></span><button data-action="logout" aria-label="Sign out">${icon('logout')}</button></div></div></aside><div class="workspace"><header class="topbar"><a class="brand mobile-brand" href="/admin/" data-nav="inbox">${brand()}</a><div class="breadcrumb">Private office <span>/</span> ${page === 'settings' ? 'Settings' : page === 'followups' ? 'Follow-ups' : 'Inbox'}</div><div class="right"><span class="sync-label" title="Connection status"><span class="dot"></span><span id="sync-text">${navigator.onLine ? 'Connected' : 'Offline'}</span></span><button class="icon-btn" data-action="notifications" aria-label="Open notifications">${icon('bell')}<span id="bell-dot"></span></button></div></header><div id="connection-banner" aria-live="polite"></div><div id="update-banner"></div><main id="main" class="main"><div class="loading">Opening your workspace…</div></main></div><nav class="bottom-nav" aria-label="Workspace">${navHtml(true)}</nav></div>`;
  updateConnection();
  showUpdate();
}
async function route() {
  if (!state.me) return;
  const c = current();
  try {
    if (c.id) await loadDetail(c.id);
    else if (c.page === 'settings') await loadSettings();
    else await loadInbox(true);
  } catch (e) {
    if (state.me) $('#main').innerHTML = errorBlock(e);
  }
}
function heading(kicker, title, description, aside = '') {
  return `<div class="page-heading"><div><p class="eyebrow">${kicker}</p><h1>${title}</h1><p>${description}</p></div><div class="heading-aside">${aside}</div></div>`;
}
function card(e) {
  const cls = categoryClass(e),
    subject = e.fields.event || e.fields.session || e.fields.topic || e.category + ' enquiry';
  return `<button class="enquiry-card ${e.unread ? 'unread' : ''}" data-enquiry="${escape(e.id)}"><span class="card-avatar ${cls}">${escape(initials(e.name))}</span><span><span class="card-name">${escape(e.name)}${e.unread ? '<span class="dot" aria-label="Unread"></span>' : ''}${e.organisation ? `<span class="org">${escape(e.organisation)}</span>` : ''}</span><span class="card-subject">${escape(subject)}</span><span class="card-preview">${escape(e.message)}</span><span class="card-bottom"><span class="category ${cls}">${escape(e.category)}</span><span class="status-pill ${e.status}"><span class="dot"></span>${statuses[e.status]}</span>${e.follow_up && e.status !== 'closed' ? `<span class="due">${icon('clock')}${Number(e.follow_up) < Date.now() ? 'Due ' : ''}${dt(e.follow_up)}</span>` : ''}</span></span><span class="card-date"><span>${ago(e.created_at)}</span>${icon('arrow')}</span></button>`;
}
function statsHtml() {
  return [
    ['new', 'New enquiries', 'inbox'],
    ['attention', 'Needs attention', 'spark'],
    ['upcoming', 'Upcoming', 'calendar'],
  ]
    .map(
      ([k, label, i]) =>
        `<button class="stat ${state.listView === k ? 'active' : ''}" data-stat="${k}"><span class="label">${label}${icon(i)}</span><b>${state.counts[k] || 0}</b></button>`,
    )
    .join('');
}
function emptyHtml(follow = false) {
  return `<div class="empty"><span class="empty-icon">${icon(follow ? 'calendar' : 'inbox')}</span><h2>${state.q ? 'Nothing matched.' : follow ? 'A little breathing room.' : 'Ready for what’s next.'}</h2><p>${state.q ? 'Try a different name, organisation or email address.' : follow ? 'Set a follow-up on any enquiry. Your next steps will appear here.' : 'Speaking, mentoring and contact requests will arrive here as soon as someone submits a form.'}</p>${!state.q && !follow ? '<a class="btn secondary small" href="/#contact" target="_blank" rel="noopener">Open contact form ' + icon('external') + '</a>' : ''}</div>`;
}
async function loadInbox(initial = false, append = false) {
  const c = current(),
    follow = c.page === 'followups';
  if (c.id || c.page === 'settings') return;
  if (initial) {
    state.next = null;
    $('#main').innerHTML =
      `${heading('Your private office', follow ? 'Follow-ups.' : 'Your inbox.', follow ? 'A clear view of what needs to happen next.' : 'Every conversation. A new opportunity.', `<span class="caption">${dt(Date.now(), { weekday: 'long', year: 'numeric' })}</span>`)}${follow ? '' : '<div class="stats" id="stats">' + statsHtml() + '</div>'}<div id="setup-slot"></div><div class="toolbar"><div class="tabs" role="group" aria-label="Filter by category">${['all', 'Speaking', 'Mentoring', 'Other'].map((x) => `<button class="chip ${state.category === x ? 'active' : ''}" data-category="${x}">${x === 'all' ? 'All enquiries' : x}</button>`).join('')}</div><label class="search">${icon('search')}<span class="sr-only">Search enquiries</span><input id="search" type="search" placeholder="Search your inbox…" value="${escape(state.q)}"></label></div><div class="list-heading"><span id="result-label">Loading enquiries…</span><div class="list-tools">${
        follow
          ? ''
          : `<label><span class="sr-only">Enquiry view</span><select id="list-view">${[
              ['all', 'All statuses'],
              ['new', 'New'],
              ['attention', 'Needs attention'],
              ['upcoming', 'Upcoming'],
              ['closed', 'Closed'],
              ['archived', 'Archived'],
            ]
              .map(
                ([v, t]) =>
                  `<option value="${v}" ${state.listView === v ? 'selected' : ''}>${t}</option>`,
              )
              .join('')}</select></label>`
      }${btn('new-client', 'Add client', 'secondary small', 'plus')}<button class="icon-btn" data-action="refresh-inbox" aria-label="Refresh enquiries">${icon('refresh')}</button></div></div><div class="enquiry-list" id="enquiry-list"></div><div id="load-more" class="load-more"></div><div class="footer-note"><span>${icon('lock')} Private. Secure. Just for you.</span><span id="last-sync">Checking for updates…</span></div>`;
    renderSetupBanner();
  }
  const request = ++state.requestId;
  state.loading = true;
  try {
    const category = state.category;
    const data = await api(
      `/admin/enquiries?${new URLSearchParams({ view: follow ? 'upcoming' : state.listView, category, q: state.q, cursor: append ? state.next || 0 : 0 })}`,
    );
    if (request !== state.requestId || current().id || current().page !== c.page) return;
    state.items = append ? [...state.items, ...data.items] : data.items;
    state.next = data.nextCursor;
    state.counts = data.counts;
    state.lastSync = Date.now();
    updateCounts();
    $('#enquiry-list').innerHTML = state.items.length
      ? state.items.map(card).join('')
      : emptyHtml(follow);
    $('#result-label').textContent =
      `${state.items.length}${state.next !== null ? '+' : ''} ${follow ? 'follow-up' : 'conversation'}${state.items.length === 1 ? '' : 's'}${state.listView === 'archived' ? ' · archived' : ''}`;
    $('#load-more').innerHTML =
      state.next !== null ? btn('load-more', 'Load more', 'secondary small') : '';
    if ($('#stats')) $('#stats').innerHTML = statsHtml();
    if ($('#last-sync')) $('#last-sync').textContent = 'Updated just now';
    $('#sync-text').textContent = 'Synced just now';
    if (navigator.setAppBadge) navigator.setAppBadge(data.counts.unread).catch(() => {});
    loadNotifications(false).catch(() => {});
  } finally {
    state.loading = false;
  }
}
function renderSetupBanner() {
  const slot = $('#setup-slot');
  if (!slot) return;
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (installed && 'Notification' in window && Notification.permission === 'granted') {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `<section class="setup-banner"><div><span class="banner-icon">${icon(installed ? 'bell' : 'phone')}</span><div><h3>${installed ? 'Keep your next opportunity close.' : 'Your private office. In your pocket.'}</h3><p>${installed ? 'Enable notifications to hear when a new enquiry arrives.' : 'Add Rojas Admin to your Home Screen, then turn on notifications.'}</p></div></div>${btn('install-help', installed ? 'Set up alerts' : 'Set up your phone', 'secondary small', 'arrow')}</section>`;
}
async function loadDetail(id) {
  const request = ++state.requestId;
  let e = await api('/admin/enquiries/' + encodeURIComponent(id));
  if (request !== state.requestId || current().id !== id) return;
  if (e.unread) {
    try {
      e = {
        ...e,
        ...(await api('/admin/enquiries/' + id, {
          method: 'PATCH',
          body: { version: e.version, unread: false },
        })),
      };
    } catch (err) {
      if (err.status !== 409) throw err;
    }
  }
  if (state.draftFor !== e.id) state.noteDraft = '';
  state.draftFor = e.id;
  state.detail = e;
  renderDetail();
  api('/admin/badge')
    .then((data) => {
      state.counts.unread = data.unread;
      updateCounts();
    })
    .catch(() => {});
}
function renderDetail() {
  const e = state.detail;
  if (!e) return;
  const cls = categoryClass(e),
    details = Object.entries(e.fields).filter(
      ([k, v]) => !['name', 'email', 'website', 'goal', 'msg', 'phone'].includes(k) && v,
    );
  const contactLinks = `${e.email ? `<a href="mailto:${encodeURIComponent(e.email)}">${icon('mail')}${escape(e.email)}</a>` : ''}${e.fields.phone ? `<a href="tel:${escape(e.fields.phone.replace(/[^+\d]/g, ''))}">${icon('call')}${escape(e.fields.phone)}</a>` : ''}`;
  $('#main').innerHTML =
    `<div class="row spread detail-top"><a href="/admin/" data-nav="inbox" class="back-link">${icon('back')} All enquiries</a><div class="detail-more"><span class="category ${cls}">${escape(e.category)}</span><button class="icon-btn" data-action="more-enquiry" aria-label="More enquiry actions">${icon('archive')}</button></div></div><div class="detail-layout"><div class="detail-main"><section class="panel"><div class="person"><span class="card-avatar ${cls}">${escape(initials(e.name))}</span><div><h1>${escape(e.name)}</h1><p>${e.organisation ? escape(e.organisation) + ' · ' : ''}Received ${fullDate(e.created_at)}</p></div></div>${contactLinks ? `<div class="contact-links">${contactLinks}</div>` : ''}<div class="rule"></div><p class="message">${escape(e.message || 'No additional message supplied.')}</p></section>${details.length ? `<section class="panel"><div class="panel-header"><h2>Enquiry details</h2>${icon(e.type === 'speaking' ? 'calendar' : e.type === 'mentoring' ? 'clock' : 'inbox')}</div><dl class="details-grid">${details.map(([k, v]) => `<div class="${['topic', 'session'].includes(k) ? 'wide' : ''}"><dt>${escape(fieldLabels[k] || k)}</dt><dd>${escape(k === 'ok' ? 'Acknowledged' : v)}</dd></div>`).join('')}</dl></section>` : ''}<section class="panel"><div class="panel-header"><h2>Private notes</h2>${icon('lock')}</div><form class="note-form" id="note-form"><div class="field"><label for="note" class="sr-only">Add a private note</label><textarea id="note" name="body" rows="3" placeholder="Something to remember. Only you can see this." maxlength="10000" required>${escape(state.noteDraft)}</textarea></div><button class="btn secondary small" type="submit">${icon('plus')} Add note</button></form></section><section class="panel"><div class="panel-header"><h2>Activity</h2><span class="caption">${e.activity.length} updates</span></div><div class="activity-list">${e.activity.map((a) => `<div class="activity-item ${a.kind === 'note' ? 'note' : ''}"><small>${fullDate(a.created_at)}${a.kind === 'note' ? ' · Private note' : ''}</small><p>${escape(a.body)}</p></div>`).join('')}</div></section></div><aside class="detail-aside"><section class="panel"><div class="panel-header"><h2>Next steps</h2><span class="status-pill ${e.status}"><span class="dot"></span>${statuses[e.status]}</span></div><div class="detail-actions">${e.email ? `<a class="btn" data-action="reply" href="mailto:${encodeURIComponent(e.email)}?subject=${encodeURIComponent('Re: ' + (e.fields.event || e.fields.session || e.category + ' enquiry'))}">${icon('mail')} Reply by email</a>` : e.fields.phone ? `<a class="btn" href="tel:${escape(e.fields.phone.replace(/[^+\d]/g, ''))}">${icon('call')} Call client</a>` : ''}${btn('followup', 'Set follow-up', 'secondary', 'clock')}<div class="field"><label for="status">Enquiry status</label><select id="status">${Object.entries(
      statuses,
    )
      .map(([v, t]) => `<option value="${v}" ${e.status === v ? 'selected' : ''}>${t}</option>`)
      .join('')}</select></div>${
      e.status === 'closed'
        ? `<div class="field"><label for="outcome">Closing outcome</label><select id="outcome">${Object.entries(
            {
              '': 'Choose an outcome',
              completed: 'Completed',
              declined: 'Declined',
              not_proceeding: 'Not proceeding',
              spam: 'Spam',
            },
          )
            .map(
              ([v, t]) => `<option value="${v}" ${e.outcome === v ? 'selected' : ''}>${t}</option>`,
            )
            .join('')}</select></div>`
        : ''
    }</div>${e.follow_up ? `<p class="follow-date">${icon('clock')} Follow-up: ${fullDate(e.follow_up)}</p><button class="link-btn" data-action="clear-followup">Clear follow-up</button>` : ''}<div class="rule"></div><p class="caption">${e.email ? 'Reply opens your email app. Use “Mark contacted” after you have actually sent your message.' : 'Track status, follow-ups and private session notes here.'}</p><div class="tiny-actions"><button class="link-btn" data-action="mark-contacted">Mark contacted</button><button class="link-btn" data-action="mark-unread">Mark unread</button></div>${e.archived ? '<div class="notice warning">This enquiry is archived.</div>' : ''}</section><section class="panel followup-panel"><p class="eyebrow muted">One conversation at a time</p><h2>Keep it moving.</h2><p class="caption">A clear next step means nothing gets left behind.</p></section></aside></div>`;
}
function newClientDialog() {
  dialog(
    'Add client or enquiry.',
    `<p class="dialog-copy">Log a mentoring client, speaking lead or contact directly from your phone.</p><form id="new-client-form" class="stack"><div class="field"><label for="nc-category">Category</label><select id="nc-category" name="category">${['Mentoring', 'Speaking', 'Media or podcast', 'Partnership', 'Football', 'Education', 'Social impact', 'General'].map((c) => `<option value="${c}" ${c === 'Mentoring' ? 'selected' : ''}>${c}</option>`).join('')}</select></div><div class="field"><label for="nc-name">Name</label><input id="nc-name" name="name" required maxlength="200" placeholder="Client or contact name"></div><div class="field"><label for="nc-email">Email (optional)</label><input id="nc-email" name="email" type="email" maxlength="300" placeholder="name@example.com"></div><div class="field"><label for="nc-phone">Phone or WhatsApp (optional)</label><input id="nc-phone" name="phone" type="tel" maxlength="100" placeholder="+44…"></div><div class="field"><label for="nc-org">Club, school or organisation (optional)</label><input id="nc-org" name="organisation" maxlength="200"></div><div class="field"><label for="nc-status">Initial status</label><select id="nc-status" name="status">${[
      ['in_progress', 'In progress'],
      ['booked', 'Booked'],
      ['new', 'New'],
      ['awaiting_reply', 'Awaiting reply'],
    ]
      .map(([v, t]) => `<option value="${v}">${t}</option>`)
      .join(
        '',
      )}</select></div><div class="field"><label for="nc-follow">Next follow-up (optional)</label><input id="nc-follow" name="followUpDate" type="datetime-local"></div><div class="field"><label for="nc-msg">Goals, session plan or background (optional)</label><textarea id="nc-msg" name="message" rows="3" maxlength="10000" placeholder="What you are working on together…"></textarea></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Save to workspace ${icon('check')}</button></form>`,
  );
}
async function patchDetail(changes) {
  if (!navigator.onLine) throw new Error('You’re offline. Reconnect before saving.');
  const e = state.detail;
  try {
    const result = await api('/admin/enquiries/' + e.id, {
      method: 'PATCH',
      body: { version: e.version, ...changes },
    });
    state.detail = { ...e, ...result };
    if (changes.unread !== true) await loadDetail(e.id);
    toast('Changes saved.');
  } catch (err) {
    if (err.status === 409) {
      await loadDetail(e.id);
      throw new Error('Updated from the server. Please review and make your change again.');
    }
    throw err;
  }
}
function followupDialog() {
  const now = new Date(state.detail.follow_up || Date.now() + 86400000);
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16);
  dialog(
    'The next conversation.',
    `<p class="dialog-copy">Choose when you want to follow up. Times use this device’s local time zone. You’ll see it in Follow-ups and receive a reminder if notifications are enabled.</p><form id="followup-form" class="stack"><div class="field"><label for="follow-date">Follow-up date & time</label><input id="follow-date" name="date" type="datetime-local" value="${local}" required></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Set follow-up ${icon('check')}</button></form>`,
  );
}
async function loadNotifications(open = true) {
  state.notifications = await api('/admin/notifications');
  const unread = state.notifications.some((n) => !n.read_at);
  if ($('#bell-dot')) $('#bell-dot').className = unread ? 'dot' : '';
  if (!open) return;
  dialog(
    'Your notifications.',
    `<p class="dialog-copy">Your permanent update history. Push attempts and lock-screen alerts are separate from this inbox.</p>${state.notifications.length ? state.notifications.map((n) => `<button class="notification-item ${n.read_at ? '' : 'unread'}" data-notification="${escape(n.enquiry_id || '')}" data-notification-kind="${n.kind}"><strong>${escape(n.title)}</strong><p>${escape(n.body)}</p><small>${fullDate(n.created_at)}</small></button>`).join('') : '<p class="caption">No notifications yet. New enquiries and due follow-ups will appear here.</p>'}<div class="dialog-actions">${btn('read-notifications', 'Mark all as read', 'secondary small')}</div>`,
  );
}
function notificationSupport() {
  const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ios =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return {
    installed,
    ios,
    supported: 'Notification' in window && 'PushManager' in window && 'serviceWorker' in navigator,
    permission: 'Notification' in window ? Notification.permission : 'unsupported',
  };
}
async function loadSettings() {
  state.settings = await api('/admin/settings');
  const s = state.settings,
    p = s.preferences,
    n = notificationSupport();
  if (current().page !== 'settings' || current().id) return;
  const perm =
    n.permission === 'granted'
      ? 'Allowed'
      : n.permission === 'denied'
        ? 'Blocked in device settings'
        : 'Not enabled';
  $('#main').innerHTML =
    `${heading('Make it yours', 'Your settings.', 'A private office that works around you.')}<div class="settings-grid"><section class="panel" id="install"><div class="panel-header"><h2>On your Home Screen</h2>${icon('phone')}</div>${n.installed ? `<div class="notice success">${icon('check')}<div><strong>You’re using the installed app.</strong>One tap from your Home Screen.</div></div>` : `<p>Make Rojas Admin feel at home on your iPhone.</p><ol class="install-steps"><li>Open this page in Safari and tap Share ${icon('share')}.</li><li>Choose “Add to Home Screen”. Keep “Open as Web App” switched on if shown.</li><li>Open the new Rojas Admin icon and sign in again if needed.</li></ol>${state.installPrompt ? btn('native-install', 'Install Rojas Admin', '', 'plus') : ''}`}<div class="rule"></div><h3>Notifications</h3><p>${n.ios && !n.installed ? 'Install and open the Home Screen app first. Then enable notifications here.' : 'Get a private alert when a new enquiry arrives or a follow-up is due.'}</p><div class="health-line"><span>Device permission</span><b>${perm}</b></div><div class="settings-cta">${btn('enable-push', 'Enable notifications', '', 'bell')}${btn('test-push', 'Send test', 'secondary')}${btn('reset-push', 'Reconnect device', 'secondary small')}</div><p class="caption">A test is successful only when you see the notification on your device. Focus and device settings can delay or silence alerts.</p>${!s.pushConfigured ? '<div class="notice warning">Server push keys are missing. Configure VAPID keys before enabling notifications.</div>' : ''}</section><section class="panel"><div class="panel-header"><h2>What reaches you</h2>${icon('bell')}</div>${[
      ['newEnquiries', 'New enquiries', 'Speaking, mentoring and all contact forms.'],
      ['followUps', 'Follow-up reminders', 'A nudge when your next step is due.'],
      ['dailySummary', 'Daily summary', 'A quiet reminder of outstanding enquiries.'],
    ]
      .map(
        ([key, title, copy]) =>
          `<label class="setting-row"><span><h3>${title}</h3><p>${copy}</p></span><input class="switch" type="checkbox" data-pref="${key}" aria-label="${title}" ${p[key] ? 'checked' : ''}></label>`,
      )
      .join(
        '',
      )}<div class="field"><label for="summary-hour">Daily summary hour</label><select id="summary-hour">${Array.from({ length: 24 }, (_, i) => `<option value="${i}" ${p.summaryHour === i ? 'selected' : ''}>${String(i).padStart(2, '0')}:00</option>`).join('')}</select></div><div class="field"><label for="timezone">Reminder time zone</label><select id="timezone">${[...new Set([p.timezone, 'Europe/London', 'Europe/Lisbon', 'America/Bogota', 'UTC'])].map((v) => `<option ${v === p.timezone ? 'selected' : ''}>${v}</option>`).join('')}</select></div><p>Preferences affect future push jobs. Every event remains in your notification history.</p></section><section class="panel"><div class="panel-header"><h2>Account & security</h2>${icon('lock')}</div><div class="health-line"><span>Username</span><b>${escape(state.me.username)}</b></div><div class="health-line"><span>Two-step verification</span><b>${state.me.mfaEnabled ? 'Enabled' : 'Not enabled'}</b></div>${state.me.localDemo ? '<div class="notice warning"><div><strong>Local test workspace</strong>The starter password is for testing only. Production refuses weak initial passwords.</div></div>' : ''}<div class="settings-cta">${btn('change-password', 'Change password', 'secondary small')}${btn(state.me.mfaEnabled ? 'disable-mfa' : 'setup-mfa', state.me.mfaEnabled ? 'Manage 2-step' : 'Enable 2-step', 'secondary small')}</div><div class="settings-cta">${btn('sessions', 'Signed-in devices', 'secondary small', 'phone')}${btn('logout', 'Sign out', 'secondary small', 'logout')}</div><p>No email recovery is configured. Keep your authenticator recovery codes somewhere safe.</p></section><section class="panel"><div class="panel-header"><h2>Notification devices</h2>${icon('phone')}</div>${s.devices.length ? s.devices.map((d) => `<div class="device">${icon('phone')}<div><h3>${escape(d.label)} ${d.current ? '<span class="badge">This session</span>' : ''}</h3><p>${d.enabled ? 'Active' : 'Disabled'}${d.last_success ? ' · Push service accepted ' + ago(d.last_success) : ''}</p>${d.last_error ? `<p class="danger-text">${escape(d.last_error)}</p>` : ''}</div>${d.enabled ? `<button class="link-btn" data-disable-device="${escape(d.id)}">Disable</button>` : ''}</div>`).join('') : '<p>No notification devices yet. Enable notifications on your installed app to connect this phone.</p>'}<p>Disabling a device stops future push attempts. It does not change iOS notification permissions.</p></section><section class="panel"><div class="panel-header"><h2>System health</h2>${icon('wifi')}</div><div class="health-line"><span>Database</span><b>Connected</b></div><div class="health-line"><span>Push service</span><b>${s.pushConfigured ? 'Keys configured' : 'Not configured'}</b></div><div class="health-line"><span>Background worker</span><b>${s.workerLastRun ? fullDate(s.workerLastRun) : 'Not run yet'}</b></div><div class="health-line"><span>Scheduler configuration</span><b>${s.production ? (s.scheduledWorker ? 'External scheduler active' : 'Daily Vercel Cron + on-demand') : 'Local worker · every 30s'}</b></div><div class="health-line"><span>Queued / failed jobs</span><b>${s.pendingJobs} / ${s.failedJobs}</b></div><div class="health-line"><span>Email alerts</span><b>Not configured · planned later</b></div>${s.failedJobs ? '<div class="notice warning">Some push attempts failed permanently. Review delivery jobs and retry after fixing the cause.</div>' : ''}${s.workerLastRun && Date.now() - s.workerLastRun > (s.scheduledWorker ? 10 * 60000 : 26 * 3600000) ? '<div class="notice warning">The worker has not checked in recently. Check the deployment scheduler.</div>' : ''}<div class="settings-cta">${btn('delivery-jobs', 'Delivery jobs', 'secondary small')}${btn('run-worker', 'Run checks now', 'secondary small')}</div></section><section class="panel"><div class="panel-header"><h2>Your data</h2>${icon('archive')}</div><p>Your enquiries and private notes stay on the server. They are not stored in this app’s offline cache.</p><div class="settings-cta"><a class="btn secondary small" href="/api/admin/export" download>${icon('download')} Export enquiries</a><a class="btn secondary small" href="/" target="_blank" rel="noopener">View website ${icon('external')}</a></div><div class="rule"></div><p>Export files contain personal information. Store them securely and delete copies you no longer need. Enquiries can be deleted individually from their action menu.</p><div class="rule"></div><p class="caption">Rojas Admin · v1.0.0<br>Offline shell only. Reconnect before reading or editing enquiries.</p></section></div>`;
}
function installHelp() {
  const n = notificationSupport();
  dialog(
    n.installed ? 'Your notification setup.' : 'Your office. One tap away.',
    `<p class="dialog-copy">${n.installed ? 'Your app is installed. Next, enable notifications in Settings and send a test.' : 'On iPhone, installation is handled by Safari’s Share menu. A website cannot complete those taps for you.'}</p>${n.installed ? '' : `<ol class="install-steps"><li>Open this address in Safari.</li><li>Tap Share ${icon('share')}, then “Add to Home Screen”.</li><li>Keep “Open as Web App” on if shown, then tap Add.</li><li>Open the new icon, sign in, and enable notifications in Settings.</li></ol>`}<div class="notice"><div>Notifications require a supported iOS version, a deployed HTTPS site, permission, and an active push subscription.</div></div><div class="dialog-actions">${btn('open-settings', 'Open settings', '', 'arrow')}</div>`,
  );
}
async function enablePush() {
  const n = notificationSupport();
  if (!window.isSecureContext) throw new Error('Notifications require an HTTPS website.');
  if (n.ios && !n.installed) {
    installHelp();
    return;
  }
  if (!n.supported)
    throw new Error(
      'Push is not available here. On iPhone, open the installed Home Screen app on iOS 16.4 or later.',
    );
  if (n.permission === 'denied')
    throw new Error(
      'Notifications are blocked. Enable them for Rojas Admin in your iPhone notification settings, then return here.',
    );
  if (!state.settings?.publicKey)
    throw new Error('The server needs push notification keys before setup can finish.');
  if (!state.reg?.active)
    throw new Error(
      'The app is still preparing. Wait a moment, then tap Enable notifications again.',
    );
  const key = Uint8Array.from(
    atob(state.settings.publicKey.replace(/-/g, '+').replace(/_/g, '/')),
    (c) => c.charCodeAt(0),
  );
  // Subscription is initiated directly from the button gesture (important on iOS).
  const subscriptionPromise = state.reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  const subscription = await subscriptionPromise;
  await api('/admin/push/subscribe', {
    method: 'POST',
    body: {
      subscription: subscription.toJSON(),
      label: n.ios
        ? 'Alexéi’s iPhone'
        : /Android/.test(navigator.userAgent)
          ? 'Android phone'
          : 'Desktop browser',
    },
  });
  toast('This device is connected. Send a test notification next.');
  await loadSettings();
}
async function savePreference(key, value) {
  const old = { ...state.settings.preferences };
  state.settings.preferences[key] = value;
  try {
    await api('/admin/settings', { method: 'PATCH', body: state.settings.preferences });
    toast('Preference saved.');
  } catch (e) {
    state.settings.preferences = old;
    await loadSettings().catch(() => {});
    throw e;
  }
}
function passwordDialog() {
  dialog(
    'Keep it private.',
    `<p class="dialog-copy">Choose a unique passphrase of at least 14 characters. Other devices will be signed out and their push subscriptions disabled.</p><form id="password-form" class="stack"><div class="field"><label for="current-password">Current password</label><input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required></div><div class="field"><label for="new-password">New passphrase</label><input id="new-password" name="newPassword" type="password" autocomplete="new-password" minlength="14" maxlength="200" required></div>${state.me.mfaEnabled ? '<div class="field"><label for="security-code">Authenticator or recovery code</label><input id="security-code" name="code" autocomplete="one-time-code" required></div>' : ''}<p class="form-error" role="alert"></p><button class="btn" type="submit">Update password ${icon('lock')}</button></form>`,
  );
}
async function showSessions() {
  const sessions = await api('/auth/sessions');
  dialog(
    'Signed-in devices.',
    `<p class="dialog-copy">If a phone is lost, revoke other sessions. This also disables their notification subscriptions.</p>${sessions.map((s) => `<div class="device">${icon('phone')}<div><h3>${s.current ? 'This device' : 'Other device'}</h3><p>${escape(s.label)}</p><p>Last active ${fullDate(s.last_seen)}</p></div></div>`).join('')}<div class="dialog-actions">${btn('revoke-others', 'Sign out other devices', 'danger')}</div>`,
  );
}
async function startMfa() {
  dialog(
    'Add a second layer.',
    `<p class="dialog-copy">Use an authenticator such as Apple Passwords, 1Password or another TOTP app. Confirm your password to begin.</p><form id="mfa-setup-form" class="stack"><div class="field"><label for="mfa-password">Current password</label><input id="mfa-password" name="password" type="password" autocomplete="current-password" required></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Continue ${icon('arrow')}</button></form>`,
  );
}
function renderMfaSetup(data) {
  dialog(
    'Connect your authenticator.',
    `<p class="dialog-copy">Scan this QR code on another device, or add a setup key manually on this phone. Choose time-based codes.</p><img class="qr-code" src="${escape(data.qr)}" alt="Authenticator setup QR code"><p class="caption">Manual setup key</p><code class="secret">${escape(data.secret)}</code><form id="mfa-confirm-form" class="stack"><div class="field"><label for="mfa-confirm">Current six-digit code</label><input id="mfa-confirm" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div><p class="form-error" role="alert"></p><button class="btn" type="submit">Enable two-step verification</button></form>`,
  );
}
function disableMfa() {
  dialog(
    'Manage two-step verification.',
    `<p class="dialog-copy">Disabling this removes your authenticator protection and recovery codes.</p><form id="mfa-disable-form" class="stack"><div class="field"><label for="mfa-disable-pass">Current password</label><input id="mfa-disable-pass" name="password" type="password" autocomplete="current-password" required></div><div class="field"><label for="mfa-disable-code">Authenticator or recovery code</label><input id="mfa-disable-code" name="code" autocomplete="one-time-code" required></div><p class="form-error" role="alert"></p><button class="btn danger" type="submit">Disable two-step verification</button></form>`,
  );
}
function moreEnquiry() {
  const e = state.detail;
  dialog(
    'Enquiry actions.',
    `<p class="dialog-copy">Manage this enquiry from ${escape(e.name)}.</p><div class="stack">${btn('toggle-archive', e.archived ? 'Restore to inbox' : 'Archive enquiry', 'secondary', 'archive')}${btn('mark-spam', 'Close as spam', 'secondary')}${btn('delete-enquiry', 'Permanently delete', 'danger')}</div><p class="caption">Archiving keeps the record and notes. Deletion permanently removes the enquiry, notes and associated notification records.</p>`,
  );
}
async function logout() {
  if (state.noteDraft.trim() && !confirm('Discard your unsaved private note and sign out?')) return;
  await api('/auth/logout', { method: 'POST', body: {} });
  if (navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  state.me = null;
  state.detail = null;
  state.items = [];
  state.noteDraft = '';
  state.draftFor = null;
  state.notifications = [];
  closeDialog();
  renderLogin();
}
function updateConnection() {
  const slot = $('#connection-banner');
  if (slot)
    slot.innerHTML = navigator.onLine
      ? ''
      : '<div class="global-banner">You’re offline. Displayed information may be out of date. Reconnect before making changes.</div>';
  if ($('#sync-text')) $('#sync-text').textContent = navigator.onLine ? 'Connected' : 'Offline';
}
let pendingUpdate;
function showUpdate() {
  const el = $('#update-banner');
  if (el && pendingUpdate)
    el.innerHTML =
      '<div class="global-banner update-banner">A new version is ready. Finish any unsaved notes before updating. <button class="link-btn" data-action="update-app">Update app</button></div>';
}
async function registerWorker() {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
  try {
    state.reg = await navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin/' });
    if (state.reg.waiting) {
      pendingUpdate = state.reg.waiting;
      showUpdate();
    }
    state.reg.addEventListener('updatefound', () => {
      const w = state.reg.installing;
      w?.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) {
          pendingUpdate = w;
          showUpdate();
        }
      });
    });
  } catch {
    console.warn('Offline app setup unavailable.');
  }
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  state.installPrompt = e;
});
window.addEventListener('appinstalled', () => {
  state.installPrompt = null;
  toast('App installed. Open it from your Home Screen.');
});
window.addEventListener('online', () => {
  updateConnection();
  if (state.me && !current().id && current().page !== 'settings') loadInbox().catch(() => {});
});
window.addEventListener('offline', updateConnection);
window.addEventListener('popstate', () => {
  if (state.noteDraft.trim() && !confirm('Discard your unsaved private note?')) {
    history.pushState(null, '', state.lastUrl);
    return;
  }
  state.noteDraft = '';
  state.draftFor = null;
  if (state.me) {
    renderShell();
    route();
  }
});
window.addEventListener('beforeunload', (e) => {
  if (state.noteDraft.trim()) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('pageshow', () => {
  if (state.me) api('/auth/me').catch(() => {});
});
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && state.me) {
    api('/auth/me')
      .then(() => {
        if (!current().id && current().page !== 'settings') return loadInbox();
      })
      .catch(() => {});
  }
});

document.addEventListener('click', async (event) => {
  const nav = event.target.closest('[data-nav]');
  if (nav) {
    event.preventDefault();
    navigate(nav.dataset.nav);
    return;
  }
  const card = event.target.closest('[data-enquiry]');
  if (card) {
    navigate('inbox', card.dataset.enquiry);
    return;
  }
  const cat = event.target.closest('[data-category]');
  if (cat) {
    state.category = cat.dataset.category;
    document
      .querySelectorAll('[data-category]')
      .forEach((b) => b.classList.toggle('active', b === cat));
    loadInbox().catch((e) => toast(e.message));
    return;
  }
  const stat = event.target.closest('[data-stat]');
  if (stat) {
    state.listView = state.listView === stat.dataset.stat ? 'all' : stat.dataset.stat;
    if ($('#list-view')) $('#list-view').value = state.listView;
    loadInbox().catch((e) => toast(e.message));
    return;
  }
  const notification = event.target.closest('[data-notification]');
  if (notification) {
    closeDialog();
    if (notification.dataset.notification) navigate('inbox', notification.dataset.notification);
    else navigate(notification.dataset.notificationKind === 'summary' ? 'inbox' : 'settings');
    return;
  }
  const device = event.target.closest('[data-disable-device]');
  if (device) {
    try {
      await api('/admin/push/' + device.dataset.disableDevice, { method: 'DELETE' });
      await loadSettings();
      toast('Device disabled.');
    } catch (e) {
      toast(e.message);
    }
    return;
  }
  const action = event.target.closest('[data-action]');
  if (!action) return;
  const name = action.dataset.action;
  if (name === 'reply') {
    toast('Email opened. Mark contacted only after sending.');
    return;
  }
  event.preventDefault();
  try {
    switch (name) {
      case 'close-modal':
        closeDialog();
        break;
      case 'show-password': {
        const input = $('#password');
        input.type = input.type === 'password' ? 'text' : 'password';
        action.textContent = input.type === 'password' ? 'Show' : 'Hide';
        break;
      }
      case 'logout':
        await logout();
        break;
      case 'reload':
        await route();
        break;
      case 'refresh-inbox':
        await loadInbox();
        toast('Inbox updated.');
        break;
      case 'new-client':
        newClientDialog();
        break;
      case 'load-more':
        await loadInbox(false, true);
        break;
      case 'install-help':
        installHelp();
        break;
      case 'open-settings':
        closeDialog();
        navigate('settings');
        break;
      case 'notifications':
        await loadNotifications();
        break;
      case 'read-notifications':
        await api('/admin/notifications/read', { method: 'POST', body: {} });
        await loadNotifications();
        break;
      case 'enable-push':
        await enablePush();
        break;
      case 'reset-push': {
        const subscription = await state.reg?.pushManager.getSubscription();
        if (subscription) await subscription.unsubscribe();
        for (const device of state.settings.devices.filter((d) => d.current && d.enabled))
          await api('/admin/push/' + device.id, { method: 'DELETE' });
        await loadSettings();
        toast('Device disconnected. Tap Enable notifications to reconnect.');
        break;
      }
      case 'test-push':
        await api('/admin/push/test', { method: 'POST', body: {} });
        toast('Test queued. Check your device—not just this message.');
        break;
      case 'native-install':
        if (state.installPrompt) {
          await state.installPrompt.prompt();
          state.installPrompt = null;
        }
        break;
      case 'followup':
        followupDialog();
        break;
      case 'clear-followup':
        await patchDetail({ followUp: null });
        break;
      case 'mark-contacted':
        await patchDetail({ status: 'awaiting_reply' });
        break;
      case 'mark-unread':
        await patchDetail({ unread: true });
        navigate('inbox');
        break;
      case 'more-enquiry':
        moreEnquiry();
        break;
      case 'toggle-archive':
        closeDialog();
        await patchDetail({ archived: !state.detail.archived });
        break;
      case 'mark-spam':
        closeDialog();
        await patchDetail({ status: 'closed', outcome: 'spam', archived: true });
        break;
      case 'delete-enquiry':
        dialog(
          'Delete this enquiry?',
          `<p class="dialog-copy">This permanently removes ${escape(state.detail.name)}’s enquiry, its private notes and associated records. This cannot be undone from the app.</p><form id="delete-form" class="stack"><div class="field"><label for="delete-confirm">Type DELETE to confirm</label><input id="delete-confirm" name="confirmation" pattern="DELETE" autocomplete="off" required></div><p class="form-error" role="alert"></p><button class="btn danger" type="submit">Permanently delete</button></form>`,
        );
        break;
      case 'change-password':
        passwordDialog();
        break;
      case 'sessions':
        await showSessions();
        break;
      case 'revoke-others':
        await api('/auth/revoke-others', { method: 'POST', body: {} });
        closeDialog();
        toast('Other sessions and notification devices revoked.');
        break;
      case 'setup-mfa':
        await startMfa();
        break;
      case 'disable-mfa':
        disableMfa();
        break;
      case 'delivery-jobs': {
        const jobs = await api('/admin/jobs');
        dialog(
          'Push delivery jobs.',
          `<p class="dialog-copy">“Sent” means accepted by the push service—not necessarily seen on the phone.</p>${jobs.length ? jobs.map((j) => `<div class="job-row"><b>${escape(j.state)}</b> · ${j.attempts} attempt${j.attempts === 1 ? '' : 's'}<small>${fullDate(j.created_at)}</small>${j.last_error ? `<p class="danger-text">${escape(j.last_error)}</p>` : ''}</div>`).join('') : '<p class="caption">No push jobs yet. Enable notifications on a device to start receiving pushes.</p>'}<div class="dialog-actions">${btn('retry-jobs', 'Retry failed jobs', 'secondary small')}</div>`,
        );
        break;
      }
      case 'retry-jobs':
        await api('/admin/jobs/retry', { method: 'POST', body: {} });
        closeDialog();
        toast('Failed jobs requeued.');
        await loadSettings();
        break;
      case 'run-worker':
        await api('/admin/worker', { method: 'POST', body: {} });
        await loadSettings();
        toast('Checks completed.');
        break;
      case 'update-app':
        pendingUpdate?.postMessage({ type: 'ACTIVATE_UPDATE' });
        navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), {
          once: true,
        });
        break;
    }
  } catch (e) {
    toast(e.message);
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'note') {
    state.noteDraft = e.target.value;
    state.draftFor = state.detail?.id;
  }
  if (e.target.id === 'search') {
    state.q = e.target.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => loadInbox().catch((e) => toast(e.message)), 300);
  }
});
document.addEventListener('change', async (e) => {
  const t = e.target;
  try {
    if (t.id === 'list-view') {
      state.listView = t.value;
      await loadInbox();
    }
    if (t.id === 'status') await patchDetail({ status: t.value });
    if (t.id === 'outcome') await patchDetail({ outcome: t.value });
    if (t.dataset.pref) await savePreference(t.dataset.pref, t.checked);
    if (t.id === 'summary-hour') await savePreference('summaryHour', Number(t.value));
    if (t.id === 'timezone') await savePreference('timezone', t.value);
  } catch (err) {
    toast(err.message);
    if (state.detail && current().id) renderDetail();
  }
});
document.addEventListener('submit', async (event) => {
  const f = event.target;
  if (!f.id) return;
  event.preventDefault();
  const data = Object.fromEntries(new FormData(f));
  const submit = $('button[type="submit"]', f);
  if (submit) submit.disabled = true;
  const err = $('.form-error', f);
  if (err) err.textContent = '';
  try {
    switch (f.id) {
      case 'login-form': {
        const r = await api('/auth/login', { method: 'POST', body: data });
        if (r.mfaRequired) {
          $('#mfa-field').innerHTML =
            '<div class="field"><label for="login-code">Authenticator or recovery code</label><input id="login-code" name="code" autocomplete="one-time-code" autofocus required></div>';
          $('#login-code').focus();
          break;
        }
        state.me = await api('/auth/me');
        state.settings = await api('/admin/settings');
        renderShell();
        await route();
        startRefresh();
        break;
      }
      case 'note-form':
        await api('/admin/enquiries/' + state.detail.id + '/notes', { method: 'POST', body: data });
        state.noteDraft = '';
        await loadDetail(state.detail.id);
        toast('Private note saved.');
        break;
      case 'new-client-form': {
        const followUp = data.followUpDate ? new Date(data.followUpDate).getTime() : null;
        if (data.followUpDate && (!Number.isFinite(followUp) || followUp <= Date.now()))
          throw new Error('Choose a future follow-up date and time.');
        const created = await api('/admin/enquiries', {
          method: 'POST',
          body: {
            category: data.category,
            name: data.name,
            email: data.email || '',
            phone: data.phone || '',
            organisation: data.organisation || '',
            status: data.status,
            followUp,
            message: data.message || '',
          },
        });
        closeDialog();
        toast('Saved to your workspace.');
        navigate('inbox', created.id);
        break;
      }
      case 'followup-form': {
        const ms = new Date(data.date).getTime();
        if (!Number.isFinite(ms) || ms <= Date.now())
          throw new Error('Choose a future date and time.');
        await patchDetail({ followUp: ms });
        closeDialog();
        break;
      }
      case 'password-form':
        await api('/auth/password', { method: 'POST', body: data });
        closeDialog();
        toast('Password updated. Other devices signed out.');
        await loadSettings();
        break;
      case 'mfa-setup-form':
        renderMfaSetup(await api('/auth/mfa/setup', { method: 'POST', body: data }));
        break;
      case 'mfa-confirm-form': {
        const result = await api('/auth/mfa/confirm', { method: 'POST', body: data });
        state.me = await api('/auth/me');
        dialog(
          'Save your recovery codes.',
          `<p class="dialog-copy">Each code works once if you lose your authenticator. Store these outside this phone in a secure password manager. They will not be shown again.</p><div class="recovery-codes">${result.recoveryCodes.map((c) => `<span>${escape(c)}</span>`).join('')}</div><div class="dialog-actions">${btn('close-modal', 'I have saved these', '', 'check')}</div>`,
        );
        await loadSettings();
        break;
      }
      case 'mfa-disable-form':
        await api('/auth/mfa/disable', { method: 'POST', body: data });
        state.me = await api('/auth/me');
        closeDialog();
        await loadSettings();
        toast('Two-step verification disabled.');
        break;
      case 'delete-form':
        await api('/admin/enquiries/' + state.detail.id, { method: 'DELETE', body: data });
        state.noteDraft = '';
        closeDialog();
        navigate('inbox');
        toast('Enquiry permanently deleted.');
        break;
    }
  } catch (e) {
    if (err && err.isConnected) err.textContent = e.message;
    else toast(e.message);
  } finally {
    if (submit?.isConnected) submit.disabled = false;
  }
});
function updateCounts() {
  const nav = $('.sidebar nav [data-nav=inbox]');
  if (nav) {
    let badge = $('.nav-count', nav);
    if (state.counts.unread) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'nav-count';
        nav.append(badge);
      }
      badge.textContent = state.counts.unread;
    } else badge?.remove();
  }
  if (navigator.setAppBadge)
    navigator.setAppBadge(Number(state.counts.unread) || 0).catch(() => {});
}
function startRefresh() {
  clearInterval(window.refreshTimer);
  window.refreshTimer = setInterval(() => {
    if (
      !document.hidden &&
      navigator.onLine &&
      state.me &&
      !current().id &&
      current().page !== 'settings' &&
      !state.loading
    )
      loadInbox().catch(() => {
        if ($('#sync-text')) $('#sync-text').textContent = 'Sync paused';
      });
    else if (!document.hidden && navigator.onLine && state.me)
      loadNotifications(false).catch(() => {});
  }, 20000);
}
(async () => {
  registerWorker();
  try {
    state.me = await api('/auth/me');
    state.settings = await api('/admin/settings');
    renderShell();
    await route();
    startRefresh();
  } catch (e) {
    if (!state.me)
      renderLogin(
        e.status === 401
          ? ''
          : e.status === 503
            ? e.message
            : navigator.onLine
              ? 'Unable to reach your workspace. Please try again.'
              : 'You’re offline. Reconnect to sign in.',
      );
  }
})();
```


---

<a id="58"></a>
# §5.8 — Server, database, notifications, scripts and tests (complete source)

None of these files usually change in a visual redesign. They are included so the
pack is genuinely complete: if a design change needs a new field, a new select option
or a new email/notification, this is where it would go. Note that **`server/app.js`
validates the public form field names and the allowed select values**, so changing
the wording of a select option in file 04 requires the matching change in the
`choices` object of `validateSubmission` here.

## Serverless entry point — `api/index.js`

```js title="api/index.js"
let appPromise;

export default async function handler(req, res) {
  try {
    if (req.url && !req.url.startsWith('/api')) {
      req.url = '/api' + (req.url.startsWith('/') ? '' : '/') + req.url;
    }
    appPromise ||= import('../server/app.js').then((m) => m.default);
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    appPromise = null;
    console.error('api_boot_failed', err?.message || err);
    res.statusCode = err?.status || 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(
      JSON.stringify({
        error:
          err?.status && err.status < 500
            ? err.message
            : 'Server startup failed. Visit /api/health or check Vercel Environment Variables.',
      }),
    );
  }
}
```

## Express app (all routes) — `server/app.js`

```js title="server/app.js"
import express from 'express';
import helmet from 'helmet';
import { parse, serialize } from 'cookie';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import * as OTPAuth from 'otpauth';
import QRCode from 'qrcode';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { waitUntil } from '@vercel/functions';
import {
  db,
  init,
  run,
  one,
  atomic,
  token,
  hash,
  passwordHash,
  checkPassword,
  encrypt,
  decrypt,
  audit,
  allowedOrigins,
  cleanEnv,
  configIssues,
} from './db.js';
import { queueEvent, dispatch, worker, preferences, pushConfigured } from './notifications.js';

const app = express(),
  prod = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    hsts: prod ? undefined : false,
    frameguard: prod ? undefined : false,
  }),
);
app.use(express.json({ limit: '40kb' }));
app.get('/api/health', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  const issues = configIssues();
  if (issues.length)
    return res
      .status(503)
      .json({ ok: false, issues, error: `Server setup incomplete: ${issues.join(' ')}` });
  try {
    await init();
    await one('SELECT 1');
    return res.json({ ok: true, pushConfigured: pushConfigured() });
  } catch (e) {
    return res
      .status(503)
      .json({
        ok: false,
        error: e?.status
          ? e.message
          : 'Database connection failed. Check TURSO_DATABASE_URL and TURSO_AUTH_TOKEN.',
      });
  }
});
app.use('/api', async (req, res, next) => {
  try {
    await init();
    res.set('Cache-Control', 'no-store');
    res.set('Vary', 'Cookie');
    next();
  } catch (e) {
    next(e);
  }
});
const fail = (status, message) => Object.assign(new Error(message), { status });
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
function deviceLabel(ua) {
  const device = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Windows/.test(ua)
          ? 'Windows'
          : /Macintosh/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'Device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'browser';
  return `${device} · ${browser}`;
}
const exact = (a, b) => {
  const x = Buffer.from(a || ''),
    y = Buffer.from(b || '');
  return x.length === y.length && timingSafeEqual(x, y);
};
const cookieName = prod ? '__Host-rojas' : 'rojas_session';
function cookieOptions(req) {
  const preview = !prod && req.secure;
  return {
    httpOnly: true,
    sameSite: preview ? 'none' : 'strict',
    secure: prod || req.secure,
    partitioned: preview,
    path: '/',
    maxAge: 14 * 86400,
  };
}
function origin(req) {
  const received = req.get('origin');
  if (!received) throw fail(403, 'This request must come from the website.');
  const configured = allowedOrigins();
  const host = req.get('x-forwarded-host') || req.get('host');
  const allowed = configured.length
    ? configured
    : prod
      ? [`https://${host}`]
      : [`http://${host}`, `https://${host}`];
  if (!allowed.includes(received)) throw fail(403, 'Request origin not allowed.');
}
async function limit(key, max, windowMs) {
  const now = Date.now();
  const row = await one(
    'INSERT INTO rate_limits(key,count,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=CASE WHEN expires_at<? THEN 1 ELSE count+1 END,expires_at=CASE WHEN expires_at<? THEN excluded.expires_at ELSE expires_at END RETURNING count',
    [hash(key), now + windowMs, now, now],
  );
  if (row.count > max) throw fail(429, 'Too many attempts. Please try again later.');
}
async function auth(req) {
  const sid = parse(req.headers.cookie || '')[cookieName];
  if (!sid) throw fail(401, 'Please sign in.');
  const session = await one('SELECT * FROM sessions WHERE id=? AND expires_at>?', [
    hash(sid),
    Date.now(),
  ]);
  if (!session) throw fail(401, 'Your session has expired. Please sign in.');
  req.session = session;
  if (Date.now() - session.last_seen > 60000)
    await run('UPDATE sessions SET last_seen=? WHERE id=?', [Date.now(), session.id]);
  return session;
}
const protectedRoute = (fn) =>
  wrap(async (req, res) => {
    await auth(req);
    if (!['GET', 'HEAD'].includes(req.method)) {
      origin(req);
      if (!exact(req.get('x-csrf-token'), req.session.csrf))
        throw fail(403, 'Security check failed. Refresh and try again.');
    }
    return fn(req, res);
  });
let lastOpportunisticSweep = 0;
function background(sweep = false) {
  const promise = (
    sweep && process.env.VERCEL && Date.now() - lastOpportunisticSweep > 60000
      ? ((lastOpportunisticSweep = Date.now()), worker())
      : dispatch()
  ).catch((e) => console.error('notification_dispatch_failed', e.message));
  if (process.env.VERCEL) waitUntil(promise);
  else void promise;
}
function serializeEnquiry(row) {
  return { ...row, fields: JSON.parse(row.fields), unread: !!row.unread, archived: !!row.archived };
}
async function activity(tx, id, kind, body) {
  await tx.execute({
    sql: 'INSERT INTO activity(id,enquiry_id,kind,body,created_at) VALUES(?,?,?,?,?)',
    args: [token(), id, kind, body, Date.now()],
  });
}
async function verifyMfa(admin, code) {
  if (!admin.mfa_secret) return true;
  const totp = new OTPAuth.TOTP({
    issuer: 'Rojas Admin',
    label: admin.username,
    algorithm: 'SHA1',
    digits: 6,
    period: 30,
    secret: OTPAuth.Secret.fromBase32(decrypt(admin.mfa_secret)),
  });
  if (/^\d{6}$/.test(code || '')) {
    const delta = totp.validate({ token: code, window: 1 });
    if (delta === null) return false;
    const step = Math.floor(Date.now() / 30000) + delta;
    const changed = await run('UPDATE admins SET mfa_step=? WHERE id=1 AND mfa_step<?', [
      step,
      step,
    ]);
    return !!changed.rowsAffected;
  }
  const codes = JSON.parse(admin.recovery_hashes),
    at = codes.indexOf(hash(code || ''));
  if (at < 0) return false;
  codes.splice(at, 1);
  const changed = await run(
    'UPDATE admins SET recovery_hashes=? WHERE id=1 AND recovery_hashes=?',
    [JSON.stringify(codes), admin.recovery_hashes],
  );
  return !!changed.rowsAffected;
}

app.post(
  '/api/auth/login',
  wrap(async (req, res) => {
    origin(req);
    await limit(`login:${req.ip}`, 10, 15 * 60000);
    const { username, password, code } = z
      .object({
        username: z.string().max(100),
        password: z.string().max(300),
        code: z.string().max(100).optional(),
      })
      .parse(req.body);
    const admin = await one('SELECT * FROM admins WHERE id=1');
    const valid = checkPassword(password, admin.password_hash);
    if (!exact(username, admin.username) || !valid)
      throw fail(401, 'Username or password is incorrect.');
    if (admin.mfa_secret && !code) return res.json({ mfaRequired: true });
    if (!(await verifyMfa(admin, code)))
      throw fail(401, 'Authenticator or recovery code is incorrect.');
    const sid = token(),
      csrf = token(),
      now = Date.now();
    await run(
      'INSERT INTO sessions(id,csrf,created_at,expires_at,last_seen,label,mfa_ok) VALUES(?,?,?,?,?,?,?)',
      [
        hash(sid),
        csrf,
        now,
        now + 14 * 86400000,
        now,
        deviceLabel(req.get('user-agent') || ''),
        admin.mfa_secret ? 1 : 0,
      ],
    );
    res.setHeader('Set-Cookie', serialize(cookieName, sid, cookieOptions(req)));
    await audit('Signed in');
    res.json({ ok: true });
  }),
);
app.get(
  '/api/auth/me',
  protectedRoute(async (req, res) => {
    const admin = await one('SELECT username,mfa_secret FROM admins WHERE id=1');
    res.json({
      username: admin.username,
      csrf: req.session.csrf,
      mfaEnabled: !!admin.mfa_secret,
      localDemo: !prod,
      expiresAt: req.session.expires_at,
    });
  }),
);
app.post(
  '/api/auth/logout',
  protectedRoute(async (req, res) => {
    await run('DELETE FROM sessions WHERE id=?', [req.session.id]);
    await run('UPDATE subscriptions SET enabled=0 WHERE session_id=?', [req.session.id]);
    res.setHeader('Set-Cookie', serialize(cookieName, '', { ...cookieOptions(req), maxAge: 0 }));
    res.json({ ok: true });
  }),
);
app.post(
  '/api/auth/password',
  protectedRoute(async (req, res) => {
    await limit(`security:${req.session.id}`, 10, 15 * 60000);
    const data = z
      .object({
        currentPassword: z.string().max(300),
        newPassword: z.string().min(14).max(200),
        code: z.string().max(100).optional(),
      })
      .parse(req.body);
    if (data.newPassword.toLowerCase().includes('password'))
      throw fail(400, 'Choose a stronger passphrase without the word password.');
    const admin = await one('SELECT * FROM admins WHERE id=1');
    if (
      !checkPassword(data.currentPassword, admin.password_hash) ||
      !(await verifyMfa(admin, data.code))
    )
      throw fail(403, 'Current password or security code is incorrect.');
    await atomic(async (tx) => {
      await tx.execute({
        sql: 'UPDATE admins SET password_hash=? WHERE id=1',
        args: [passwordHash(data.newPassword)],
      });
      await tx.execute({ sql: 'DELETE FROM sessions WHERE id!=?', args: [req.session.id] });
      await tx.execute({
        sql: 'UPDATE subscriptions SET enabled=0 WHERE session_id!=?',
        args: [req.session.id],
      });
    });
    await audit('Password changed; other sessions revoked');
    res.json({ ok: true });
  }),
);
app.get(
  '/api/auth/sessions',
  protectedRoute(async (req, res) => {
    const sessions = (
      await run(
        'SELECT id,label,created_at,last_seen,expires_at FROM sessions WHERE expires_at>? ORDER BY last_seen DESC',
        [Date.now()],
      )
    ).rows;
    res.json(sessions.map((s) => ({ ...s, current: s.id === req.session.id })));
  }),
);
app.post(
  '/api/auth/revoke-others',
  protectedRoute(async (req, res) => {
    await run('DELETE FROM sessions WHERE id!=?', [req.session.id]);
    await run('UPDATE subscriptions SET enabled=0 WHERE session_id!=?', [req.session.id]);
    await audit('Revoked other devices');
    res.json({ ok: true });
  }),
);
app.post(
  '/api/auth/mfa/setup',
  protectedRoute(async (req, res) => {
    await limit(`security:${req.session.id}`, 10, 15 * 60000);
    const { password } = z.object({ password: z.string().max(300) }).parse(req.body),
      admin = await one('SELECT * FROM admins WHERE id=1');
    if (!checkPassword(password, admin.password_hash)) throw fail(403, 'Password is incorrect.');
    if (admin.mfa_secret) throw fail(409, 'Two-step verification is already enabled.');
    const totp = new OTPAuth.TOTP({
      issuer: 'Rojas Admin',
      label: admin.username,
      secret: new OTPAuth.Secret({ size: 20 }),
    });
    await run('UPDATE admins SET mfa_pending=? WHERE id=1', [encrypt(totp.secret.base32)]);
    res.json({
      secret: totp.secret.base32,
      qr: await QRCode.toDataURL(totp.toString(), { width: 240, margin: 2 }),
    });
  }),
);
app.post(
  '/api/auth/mfa/confirm',
  protectedRoute(async (req, res) => {
    await limit(`security:${req.session.id}`, 10, 15 * 60000);
    const { code } = z.object({ code: z.string().regex(/^\d{6}$/) }).parse(req.body),
      admin = await one('SELECT * FROM admins WHERE id=1');
    if (!admin.mfa_pending) throw fail(400, 'Start setup first.');
    const totp = new OTPAuth.TOTP({
      secret: OTPAuth.Secret.fromBase32(decrypt(admin.mfa_pending)),
    });
    if (totp.validate({ token: code, window: 1 }) === null)
      throw fail(400, 'Incorrect code. Try the latest code.');
    const codes = Array.from({ length: 8 }, () => token().slice(0, 12));
    await run(
      'UPDATE admins SET mfa_secret=mfa_pending,mfa_pending=NULL,recovery_hashes=?,mfa_step=-1 WHERE id=1',
      [JSON.stringify(codes.map(hash))],
    );
    await run('DELETE FROM sessions WHERE id!=?', [req.session.id]);
    await run('UPDATE subscriptions SET enabled=0 WHERE session_id!=?', [req.session.id]);
    await audit('Two-step verification enabled');
    res.json({ recoveryCodes: codes });
  }),
);
app.post(
  '/api/auth/mfa/disable',
  protectedRoute(async (req, res) => {
    await limit(`security:${req.session.id}`, 10, 15 * 60000);
    const { password, code } = z
        .object({ password: z.string().max(300), code: z.string().max(100) })
        .parse(req.body),
      admin = await one('SELECT * FROM admins WHERE id=1');
    if (!checkPassword(password, admin.password_hash) || !(await verifyMfa(admin, code)))
      throw fail(403, 'Incorrect password or security code.');
    await run("UPDATE admins SET mfa_secret=NULL,recovery_hashes='[]',mfa_step=-1 WHERE id=1");
    await audit('Two-step verification disabled');
    res.json({ ok: true });
  }),
);

const fieldNames = [
  'name',
  'email',
  'org',
  'phone',
  'event',
  'date',
  'place',
  'format',
  'size',
  'topic',
  'budget',
  'msg',
  'session',
  'time',
  'who',
  'goal',
  'ok',
  'cat',
  'website',
];
const fieldsSchema = z
  .object(
    Object.fromEntries(
      fieldNames.map((k) => [
        k,
        z
          .string()
          .max(['msg', 'goal'].includes(k) ? 10000 : 500)
          .optional(),
      ]),
    ),
  )
  .strict();
const submissionSchema = z.object({
  submissionId: z.string().uuid(),
  type: z.enum(['speaking', 'mentoring', 'contact']),
  fields: fieldsSchema,
});
function validateSubmission(data) {
  const f = data.fields,
    required =
      data.type === 'speaking'
        ? ['name', 'email', 'org', 'event', 'date', 'place', 'format', 'size', 'topic']
        : data.type === 'mentoring'
          ? ['name', 'email', 'session', 'date', 'time', 'who', 'goal', 'ok']
          : ['name', 'email', 'cat', 'msg'];
  for (const k of required) if (!f[k]?.trim()) throw fail(400, `Please complete ${k}.`);
  if (!z.email().safeParse(f.email).success) throw fail(400, 'Enter a valid email address.');
  if (f.date && !z.iso.date().safeParse(f.date).success) throw fail(400, 'Choose a valid date.');
  const choices = {
    format: [
      'Keynote',
      'Panel',
      'Workshop',
      'School or university visit',
      'Interview or fireside chat',
    ],
    session: [
      'Introductory conversation (15–20 min)',
      'One-to-one mentoring (30–60 min)',
      'Follow-up session',
    ],
    time: ['Morning', 'Afternoon', 'Evening'],
    who: ['Myself, I am 18 or over', 'My child (I am their parent or guardian)'],
    cat: [
      'Speaking',
      'Mentoring',
      'Media or podcast',
      'Partnership',
      'Football',
      'Education',
      'Social impact',
      'General',
    ],
  };
  for (const [k, values] of Object.entries(choices))
    if (f[k] && !values.includes(f[k])) throw fail(400, `Choose a valid ${k}.`);
  if (data.type === 'mentoring' && f.ok !== 'on')
    throw fail(400, 'Please accept the mentoring acknowledgement.');
  return data;
}
app.post(
  '/api/enquiries',
  wrap(async (req, res) => {
    origin(req);
    await limit(`submit:${req.ip}`, 20, 3600000);
    const data = submissionSchema.parse(req.body);
    if (data.fields.website) return res.json({ ok: true });
    validateSubmission(data);
    delete data.fields.website;
    const clean = Object.fromEntries(Object.entries(data.fields).map(([k, v]) => [k, v.trim()]));
    const contentHash = hash(
      JSON.stringify({ type: data.type, fields: Object.fromEntries(Object.entries(clean).sort()) }),
    );
    const prefs = await preferences(),
      id = randomUUID(),
      now = Date.now();
    let savedId = id;
    await atomic(async (tx) => {
      const old = (
        await tx.execute({
          sql: 'SELECT id,submission_hash FROM enquiries WHERE submission_id=?',
          args: [data.submissionId],
        })
      ).rows[0];
      if (old) {
        if (old.submission_hash !== contentHash)
          throw fail(409, 'This submission has already been saved with different details.');
        savedId = old.id;
        return;
      }
      const category =
        data.type === 'contact' ? clean.cat : data.type === 'speaking' ? 'Speaking' : 'Mentoring';
      await tx.execute({
        sql: 'INSERT INTO enquiries(id,submission_id,submission_hash,type,category,name,email,organisation,message,fields,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
        args: [
          id,
          data.submissionId,
          contentHash,
          data.type,
          category,
          clean.name,
          clean.email,
          clean.org || '',
          clean.msg || clean.goal || clean.topic || '',
          JSON.stringify(clean),
          now,
          now,
        ],
      });
      await activity(tx, id, 'created', 'Enquiry received from the website');
      await queueEvent(tx, {
        key: `new:${id}`,
        enquiryId: id,
        title: `New ${category.toLowerCase()} enquiry`,
        notify: prefs.newEnquiries,
      });
    });
    res.status(201).json({ ok: true, id: savedId });
    background();
  }),
);
app.get(
  '/api/admin/enquiries',
  protectedRoute(async (req, res) => {
    const q = z
      .object({
        q: z.string().max(200).default(''),
        category: z.string().max(50).default('all'),
        view: z.enum(['all', 'new', 'attention', 'upcoming', 'archived', 'closed']).default('all'),
        cursor: z.coerce.number().int().min(0).default(0),
      })
      .parse(req.query);
    const where = [],
      args = [];
    where.push(q.view === 'archived' ? 'archived=1' : 'archived=0');
    if (q.view === 'new') where.push("status='new'");
    if (q.view === 'attention') {
      where.push("status!='closed' AND (unread=1 OR (follow_up IS NOT NULL AND follow_up<=?))");
      args.push(Date.now());
    }
    if (q.view === 'upcoming') {
      where.push("status!='closed' AND follow_up IS NOT NULL");
    }
    if (q.view === 'closed') where.push("status='closed'");
    if (q.category === 'Other') where.push("category NOT IN ('Speaking','Mentoring')");
    else if (q.category !== 'all') {
      where.push('category=?');
      args.push(q.category);
    }
    if (q.q) {
      where.push(
        '(name LIKE ? OR email LIKE ? OR organisation LIKE ? OR message LIKE ? OR fields LIKE ?)',
      );
      for (let i = 0; i < 5; i++) args.push(`%${q.q}%`);
    }
    const order = q.view === 'upcoming' ? 'follow_up ASC,created_at DESC' : 'created_at DESC';
    const now = Date.now();
    const [listRes, counts] = await Promise.all([
      run(
        `SELECT * FROM enquiries WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 51 OFFSET ?`,
        [...args, q.cursor],
      ),
      one(
        "SELECT count(*) AS total,coalesce(sum(CASE WHEN archived=0 AND unread=1 THEN 1 ELSE 0 END),0) AS unread,coalesce(sum(CASE WHEN archived=0 AND status='new' THEN 1 ELSE 0 END),0) AS new,coalesce(sum(CASE WHEN archived=0 AND status!='closed' AND (unread=1 OR follow_up<=?) THEN 1 ELSE 0 END),0) AS attention,coalesce(sum(CASE WHEN archived=0 AND status!='closed' AND follow_up IS NOT NULL THEN 1 ELSE 0 END),0) AS upcoming FROM enquiries",
        [now],
      ),
    ]);
    const rows = listRes.rows;
    if (process.env.VERCEL && now - lastOpportunisticSweep > 60000) background(true);
    res.json({
      items: rows.slice(0, 50).map(serializeEnquiry),
      nextCursor: rows.length > 50 ? q.cursor + 50 : null,
      counts,
      serverTime: now,
    });
  }),
);
const manualEnquirySchema = z
  .object({
    category: z
      .enum([
        'Mentoring',
        'Speaking',
        'Media or podcast',
        'Partnership',
        'Football',
        'Education',
        'Social impact',
        'General',
      ])
      .default('Mentoring'),
    name: z.string().trim().min(1, 'Enter a name.').max(200),
    email: z.string().trim().max(300).optional().default(''),
    phone: z.string().trim().max(100).optional().default(''),
    organisation: z.string().trim().max(200).optional().default(''),
    session: z.string().trim().max(200).optional().default(''),
    status: z.enum(['new', 'in_progress', 'awaiting_reply', 'booked']).default('in_progress'),
    followUp: z.number().int().positive().nullable().optional().default(null),
    message: z.string().trim().max(10000).optional().default(''),
  })
  .strict();
app.post(
  '/api/admin/enquiries',
  protectedRoute(async (req, res) => {
    const data = manualEnquirySchema.parse(req.body);
    if (data.email && !z.email().safeParse(data.email).success)
      throw fail(400, 'Enter a valid email address or leave it blank.');
    if (data.followUp && data.followUp > Date.now() + 5 * 365 * 86400000)
      throw fail(400, 'Choose a follow-up within five years.');
    const id = randomUUID(),
      now = Date.now();
    const type =
      data.category === 'Speaking'
        ? 'speaking'
        : data.category === 'Mentoring'
          ? 'mentoring'
          : 'contact';
    const fields = {
      name: data.name,
      ...(data.email ? { email: data.email } : {}),
      ...(data.phone ? { phone: data.phone } : {}),
      ...(data.organisation ? { org: data.organisation } : {}),
      ...(data.session ? { session: data.session } : {}),
      ...(data.message ? { msg: data.message } : {}),
    };
    await atomic(async (tx) => {
      await tx.execute({
        sql: 'INSERT INTO enquiries(id,submission_id,submission_hash,type,category,name,email,organisation,message,fields,status,unread,follow_up,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?,0,?,?,?)',
        args: [
          id,
          `manual:${id}`,
          hash(id),
          type,
          data.category,
          data.name,
          data.email,
          data.organisation,
          data.message,
          JSON.stringify(fields),
          data.status,
          data.followUp,
          now,
          now,
        ],
      });
      await activity(tx, id, 'created', 'Added manually in Rojas Admin');
      if (data.followUp)
        await activity(
          tx,
          id,
          'followup',
          `Follow-up set for ${new Date(data.followUp).toISOString()}`,
        );
    });
    res.status(201).json({ ok: true, id });
  }),
);
app.get(
  '/api/admin/enquiries/:id',
  protectedRoute(async (req, res) => {
    const [row, actRes] = await Promise.all([
      one('SELECT * FROM enquiries WHERE id=?', [req.params.id]),
      run('SELECT * FROM activity WHERE enquiry_id=? ORDER BY created_at DESC', [req.params.id]),
    ]);
    if (!row) throw fail(404, 'Enquiry not found.');
    res.json({ ...serializeEnquiry(row), activity: actRes.rows });
  }),
);
const patchSchema = z
  .object({
    version: z.number().int(),
    status: z.enum(['new', 'in_progress', 'awaiting_reply', 'booked', 'closed']).optional(),
    unread: z.boolean().optional(),
    archived: z.boolean().optional(),
    outcome: z.enum(['', 'completed', 'declined', 'not_proceeding', 'spam']).optional(),
    followUp: z.number().int().positive().nullable().optional(),
  })
  .strict();
app.patch(
  '/api/admin/enquiries/:id',
  protectedRoute(async (req, res) => {
    const data = patchSchema.parse(req.body),
      changes = [],
      args = [];
    let result;
    await atomic(async (tx) => {
      const old = (
        await tx.execute({ sql: 'SELECT * FROM enquiries WHERE id=?', args: [req.params.id] })
      ).rows[0];
      if (!old) throw fail(404, 'Enquiry not found.');
      if (old.version !== data.version)
        throw fail(409, 'This enquiry changed on another device. Refresh it before saving.');
      for (const key of ['status', 'unread', 'archived', 'outcome'])
        if (data[key] !== undefined) {
          changes.push(`${key}=?`);
          args.push(typeof data[key] === 'boolean' ? Number(data[key]) : data[key]);
          if (old[key] !== args.at(-1))
            await activity(
              tx,
              old.id,
              key,
              `${key === 'unread' ? (data[key] ? 'Marked unread' : 'Marked read') : key === 'archived' ? (data[key] ? 'Archived' : 'Restored') : `${key}: ${String(data[key]).replaceAll('_', ' ')}`}`,
            );
        }
      if (data.followUp !== undefined) {
        if (data.followUp && data.followUp > Date.now() + 5 * 365 * 86400000)
          throw fail(400, 'Choose a follow-up within five years.');
        changes.push('follow_up=?', 'reminder_for=NULL');
        args.push(data.followUp);
        await activity(
          tx,
          old.id,
          'followup',
          data.followUp
            ? `Follow-up set for ${new Date(data.followUp).toISOString()}`
            : 'Follow-up cleared',
        );
      }
      if (!changes.length) throw fail(400, 'No changes supplied.');
      if (data.status && data.status !== 'closed') {
        changes.push("outcome=''");
      }
      if (data.status === 'closed') changes.push('follow_up=NULL');
      await tx.execute({
        sql: `UPDATE enquiries SET ${changes.join(',')},version=version+1,updated_at=? WHERE id=?`,
        args: [...args, Date.now(), old.id],
      });
      result = (await tx.execute({ sql: 'SELECT * FROM enquiries WHERE id=?', args: [old.id] }))
        .rows[0];
    });
    res.json(serializeEnquiry(result));
  }),
);
app.post(
  '/api/admin/enquiries/:id/notes',
  protectedRoute(async (req, res) => {
    const { body } = z.object({ body: z.string().trim().min(1).max(10000) }).parse(req.body);
    if (!(await one('SELECT id FROM enquiries WHERE id=?', [req.params.id])))
      throw fail(404, 'Enquiry not found.');
    await atomic((tx) => activity(tx, req.params.id, 'note', body));
    res.json({ ok: true });
  }),
);
app.delete(
  '/api/admin/enquiries/:id',
  protectedRoute(async (req, res) => {
    const { confirmation } = z.object({ confirmation: z.literal('DELETE') }).parse(req.body);
    await atomic(async (tx) => {
      for (const table of ['activity', 'jobs', 'notifications'])
        await tx.execute({ sql: `DELETE FROM ${table} WHERE enquiry_id=?`, args: [req.params.id] });
      await tx.execute({ sql: 'DELETE FROM enquiries WHERE id=?', args: [req.params.id] });
    });
    await audit('Permanently deleted an enquiry and associated records');
    res.json({ ok: true });
  }),
);
app.get(
  '/api/admin/export',
  protectedRoute(async (req, res) => {
    const [enqRes, actRes] = await Promise.all([
      run('SELECT * FROM enquiries ORDER BY created_at DESC'),
      run('SELECT * FROM activity ORDER BY created_at'),
    ]);
    res.set('Content-Disposition', 'attachment; filename="rojas-enquiries.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      enquiries: enqRes.rows.map(serializeEnquiry),
      activity: actRes.rows,
    });
  }),
);
app.get(
  '/api/admin/badge',
  protectedRoute(async (req, res) => {
    res.json(await one('SELECT count(*) AS unread FROM enquiries WHERE unread=1 AND archived=0'));
  }),
);
app.get(
  '/api/admin/notifications',
  protectedRoute(async (req, res) => {
    res.json((await run('SELECT * FROM notifications ORDER BY created_at DESC LIMIT 100')).rows);
  }),
);
app.post(
  '/api/admin/notifications/read',
  protectedRoute(async (req, res) => {
    await run('UPDATE notifications SET read_at=? WHERE read_at IS NULL', [Date.now()]);
    res.json({ ok: true });
  }),
);
app.get(
  '/api/admin/settings',
  protectedRoute(async (req, res) => {
    const [settingsRes, jobCounts, devicesRes] = await Promise.all([
      run("SELECT key,value FROM settings WHERE key IN ('preferences','workerLastRun')"),
      one(
        "SELECT coalesce(sum(CASE WHEN state='failed' THEN 1 ELSE 0 END),0) AS failed,coalesce(sum(CASE WHEN state IN ('pending','processing') THEN 1 ELSE 0 END),0) AS pending FROM jobs",
      ),
      run(
        'SELECT id,label,created_at,last_success,last_error,enabled,session_id FROM subscriptions ORDER BY created_at DESC',
      ),
    ]);
    const kv = Object.fromEntries(settingsRes.rows.map((r) => [r.key, r.value]));
    const pref = JSON.parse(kv.preferences);
    res.json({
      preferences: pref,
      pushConfigured: pushConfigured(),
      publicKey: cleanEnv('VAPID_PUBLIC_KEY') || null,
      workerLastRun: kv.workerLastRun ? Number(kv.workerLastRun) : null,
      failedJobs: jobCounts.failed,
      pendingJobs: jobCounts.pending,
      devices: devicesRes.rows.map(({ session_id, ...d }) => ({
        ...d,
        current: session_id === req.session.id,
      })),
      production: prod,
      scheduledWorker: cleanEnv('SCHEDULED_WORKER') === 'true',
      emailConfigured: false,
    });
  }),
);
app.patch(
  '/api/admin/settings',
  protectedRoute(async (req, res) => {
    const pref = z
      .object({
        newEnquiries: z.boolean(),
        followUps: z.boolean(),
        dailySummary: z.boolean(),
        summaryHour: z.number().int().min(0).max(23),
        timezone: z.string().max(100),
      })
      .parse(req.body);
    try {
      new Intl.DateTimeFormat('en', { timeZone: pref.timezone });
    } catch {
      throw fail(400, 'Choose a valid time zone.');
    }
    await run("UPDATE settings SET value=? WHERE key='preferences'", [JSON.stringify(pref)]);
    res.json({ ok: true });
  }),
);
app.post(
  '/api/admin/push/subscribe',
  protectedRoute(async (req, res) => {
    if (!pushConfigured()) throw fail(503, 'Push notifications are not configured on the server.');
    const { subscription, label } = z
      .object({
        subscription: z.object({
          endpoint: z.url().max(2000),
          expirationTime: z.number().nullable().optional(),
          keys: z.object({
            p256dh: z.string().min(50).max(250),
            auth: z.string().min(10).max(100),
          }),
        }),
        label: z.string().min(1).max(100),
      })
      .parse(req.body);
    // Restrict to real browser push services; do not let user-supplied endpoints become SSRF.
    const url = new URL(subscription.endpoint);
    if (
      url.protocol !== 'https:' ||
      url.port ||
      url.username ||
      url.password ||
      !['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com'].some(
        (h) => url.hostname === h || url.hostname.endsWith('.' + h),
      )
    )
      throw fail(400, 'Unrecognised browser push endpoint.');
    await run(
      'INSERT INTO subscriptions(id,endpoint,payload,label,created_at,session_id) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET payload=excluded.payload,label=excluded.label,enabled=1,session_id=excluded.session_id,last_error=NULL',
      [
        token(),
        subscription.endpoint,
        JSON.stringify(subscription),
        label,
        Date.now(),
        req.session.id,
      ],
    );
    res.json({ ok: true });
  }),
);
app.delete(
  '/api/admin/push/:id',
  protectedRoute(async (req, res) => {
    await run('UPDATE subscriptions SET enabled=0 WHERE id=?', [req.params.id]);
    res.json({ ok: true });
  }),
);
app.post(
  '/api/admin/push/test',
  protectedRoute(async (req, res) => {
    const enabled = await one('SELECT count(*) AS n FROM subscriptions WHERE enabled=1');
    if (!enabled.n) throw fail(400, 'Enable notifications on this device first.');
    await atomic((tx) =>
      queueEvent(tx, {
        key: `test:${token()}`,
        title: 'You’re all set, Alexéi',
        body: 'Test notification from Rojas Admin.',
        kind: 'test',
      }),
    );
    res.json({ ok: true, message: 'Test queued. Check your device notifications.' });
    background();
  }),
);
app.get(
  '/api/admin/jobs',
  protectedRoute(async (req, res) => {
    res.json(
      (
        await run(
          'SELECT id,state,attempts,last_error,created_at,completed_at FROM jobs ORDER BY created_at DESC LIMIT 100',
        )
      ).rows,
    );
  }),
);
app.post(
  '/api/admin/jobs/retry',
  protectedRoute(async (req, res) => {
    await run("UPDATE jobs SET state='pending',attempts=0,available_at=? WHERE state='failed'", [
      Date.now(),
    ]);
    res.json({ ok: true });
    background();
  }),
);
app.post(
  '/api/admin/worker',
  protectedRoute(async (req, res) => {
    res.json(await worker());
  }),
);
app.get(
  '/api/cron',
  wrap(async (req, res) => {
    const secret = cleanEnv('CRON_SECRET');
    if (!secret || !exact(req.get('authorization'), `Bearer ${secret}`))
      throw fail(401, 'Not authorised.');
    res.json(await worker());
  }),
);

app.use('/api', (req, res) => res.status(404).json({ error: 'API route not found.' }));
app.use('/assets', (req, res, next) => {
  res.set('Cache-Control', 'public, max-age=31536000, immutable');
  next();
});
app.use('/admin', (req, res, next) => {
  res.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://*.push.apple.com https://fcm.googleapis.com https://updates.push.services.mozilla.com; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'" +
      (prod ? "; frame-ancestors 'none'" : ''),
  );
  res.set(
    'Cache-Control',
    req.path.includes('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  );
  res.set('Referrer-Policy', 'no-referrer');
  next();
});
app.use(express.static(root, { index: 'index.html', etag: true }));
app.get('/admin/{*path}', (req, res) => res.sendFile(path.join(root, 'admin/index.html')));
app.use((err, req, res, next) => {
  const status = err instanceof z.ZodError ? 400 : err.status || 500;
  if (status === 500) console.error('request_failed', err.message);
  res
    .status(status)
    .json({
      error:
        status === 500
          ? 'Something went wrong. Please try again.'
          : err instanceof z.ZodError
            ? 'Please check the information you entered.'
            : err.message,
    });
});
export default app;
```

## Database layer and schema — `server/db.js`

```js title="server/db.js"
import 'dotenv/config';
import { createClient as createWebClient } from '@libsql/client/web';
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  createCipheriv,
  createDecipheriv,
} from 'node:crypto';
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
  return [
    ...new Set(
      appOrigin
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    ),
  ];
}

export function configIssues() {
  const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
  if (!production) return [];
  const issues = [];
  const dbUrl = cleanEnv('TURSO_DATABASE_URL');
  const dbToken = cleanEnv('TURSO_AUTH_TOKEN');
  const encKey = cleanEnv('ENCRYPTION_KEY');
  const cronSecret = cleanEnv('CRON_SECRET');
  const origins = allowedOrigins();

  if (!dbUrl) issues.push('TURSO_DATABASE_URL is missing.');
  else if (!/^(libsql|https|wss):\/\//i.test(dbUrl))
    issues.push('TURSO_DATABASE_URL must start with libsql:// or https://.');

  if (!dbToken) issues.push('TURSO_AUTH_TOKEN is missing.');

  if (!encKey) issues.push('ENCRYPTION_KEY is missing.');
  else if (!/^[0-9a-f]{64}$/i.test(encKey))
    issues.push('ENCRYPTION_KEY must be 64 hex characters.');

  if (!cronSecret) issues.push('CRON_SECRET is missing.');
  else if (cronSecret.length < 16) issues.push('CRON_SECRET must be at least 16 characters.');

  if (origins.length && !origins.every((o) => /^https:\/\/[^/]+$/i.test(o))) {
    issues.push('APP_ORIGIN must be an https:// origin without a path or trailing slash.');
  }
  return issues;
}

const configError = (message) => Object.assign(new Error(message), { status: 503 });

let clientInstance;
let clientKey;

async function getClient() {
  const remoteUrl = cleanEnv('TURSO_DATABASE_URL');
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
    throw configError(
      'Server setup incomplete: set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables, then redeploy.',
    );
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
      try {
        clientInstance.close();
      } catch {}
      clientInstance = null;
      clientKey = null;
    }
    initialized = null;
  },
};

export const hash = (v) => createHash('sha256').update(v).digest('hex');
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
const key = () =>
  Buffer.from(cleanEnv('ENCRYPTION_KEY') || hash('local-development-only-encryption-key'), 'hex');
export function encrypt(value) {
  const iv = randomBytes(12),
    c = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([c.update(value, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString('base64');
}
export function decrypt(value) {
  const b = Buffer.from(value, 'base64'),
    c = createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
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
  return (initialized ||= migrate().catch((e) => {
    initialized = null;
    throw e;
  }));
}

async function migrate() {
  const issues = configIssues();
  if (issues.length) {
    throw configError(
      `Server setup incomplete (${issues.join(' ')}) Add missing variables in Vercel Settings -> Environment Variables and redeploy.`,
    );
  }

  try {
    try {
      const state = await one(
        "SELECT (SELECT value FROM settings WHERE key='schema_version') AS v, (SELECT count(*) FROM admins WHERE id=1) AS has_admin",
      );
      if (state && state.v === SCHEMA_VERSION && Number(state.has_admin) === 1) return;
    } catch (probeErr) {
      const msg = String(probeErr?.message || '');
      if (/401|403|unauthori|forbidden|jwt|token|invalid url|enotfound|fetch failed/i.test(msg)) {
        throw probeErr;
      }
      // Otherwise tables do not exist yet on a fresh database; proceed to create schema.
    }

    await db.batch(
      [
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
      ],
      'write',
    );

    const existingAdmin = await one('SELECT id FROM admins WHERE id=1');
    if (!existingAdmin) {
      const production = process.env.NODE_ENV === 'production' || Boolean(process.env.VERCEL);
      const initialPass = cleanEnv('ADMIN_INITIAL_PASSWORD');
      if (
        production &&
        (!initialPass || initialPass.length < 12 || initialPass.toLowerCase() === 'password')
      ) {
        throw configError(
          'Set ADMIN_INITIAL_PASSWORD (at least 12 characters, not "password") in Vercel Environment Variables and redeploy.',
        );
      }
      await run(
        'INSERT OR IGNORE INTO admins(id,username,password_hash,created_at) VALUES(1,?,?,?)',
        [
          cleanEnv('ADMIN_USERNAME') || 'alexeir',
          passwordHash(initialPass || 'password'),
          Date.now(),
        ],
      );
    }
  } catch (err) {
    if (err?.status) throw err;
    console.error('db_init_failed', err?.message || err);
    throw configError(
      'Database connection failed. Verify TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in Vercel Environment Variables and redeploy.',
    );
  }
}

export async function audit(action) {
  await run('INSERT INTO audit(id,action,created_at) VALUES(?,?,?)', [token(), action, Date.now()]);
}
```

## Local entry point — `server/index.js`

```js title="server/index.js"
import app from './app.js';
import { init } from './db.js';
import { worker } from './notifications.js';
await init();
const port = Number(process.env.PORT || 3000);
app.listen(port, '0.0.0.0', () =>
  console.log(`Rojas website and admin ready on port ${port}. Admin: /admin/`),
);
// Local/long-running hosting only. Vercel uses the authenticated scheduled endpoint.
const timer = setInterval(
  () => worker().catch((e) => console.error('worker_failed', e.message)),
  30000,
);
timer.unref();
worker().catch((e) => console.error('worker_failed', e.message));
```

## Notifications, outbox and scheduler — `server/notifications.js`

```js title="server/notifications.js"
import webpush from 'web-push';
import { run, one, token, atomic, cleanEnv } from './db.js';

export const pushConfigured = () =>
  !!(cleanEnv('VAPID_PUBLIC_KEY') && cleanEnv('VAPID_PRIVATE_KEY'));
export async function preferences() {
  return JSON.parse((await one("SELECT value FROM settings WHERE key='preferences'")).value);
}
// Called inside the same write transaction as the business event. No network I/O here.
export async function queueEvent(
  tx,
  {
    key,
    enquiryId = null,
    title,
    body = 'Open Rojas Admin to view the details.',
    kind = 'new',
    notify = true,
  },
) {
  const id = token(),
    now = Date.now(),
    url = enquiryId ? `/admin/?enquiry=${encodeURIComponent(enquiryId)}` : '/admin/';
  const res = await tx.execute({
    sql: 'INSERT OR IGNORE INTO notifications(id,event_key,enquiry_id,title,body,url,kind,created_at) VALUES(?,?,?,?,?,?,?,?)',
    args: [id, key, enquiryId, title, body, url, kind, now],
  });
  if (!res.rowsAffected || !notify) return;
  const devices = (await tx.execute('SELECT * FROM subscriptions WHERE enabled=1')).rows;
  for (const d of devices)
    await tx.execute({
      sql: 'INSERT OR IGNORE INTO jobs(id,event_key,enquiry_id,subscription_id,payload,available_at,created_at) VALUES(?,?,?,?,?,?,?)',
      args: [
        token(),
        `${key}:${d.id}`,
        enquiryId,
        d.id,
        JSON.stringify({ id, title, body, url, tag: key }),
        now,
        now,
      ],
    });
}
export async function dispatch(limit = 40) {
  if (!pushConfigured()) return { configured: false, sent: 0 };
  const fallbackHost =
    cleanEnv('VERCEL_PROJECT_PRODUCTION_URL') || cleanEnv('VERCEL_URL') || 'alexeirojas.vercel.app';
  const defaultOrigin =
    (cleanEnv('APP_ORIGIN').split(',')[0] || '').trim() ||
    `https://${fallbackHost.replace(/^https?:\/\//, '')}`;
  webpush.setVapidDetails(
    cleanEnv('VAPID_SUBJECT') || `${defaultOrigin.replace(/\/+$/, '')}/admin/`,
    cleanEnv('VAPID_PUBLIC_KEY'),
    cleanEnv('VAPID_PRIVATE_KEY'),
  );
  let sent = 0,
    failed = 0;
  const started = Date.now();
  const jobs = (
    await run(
      "SELECT id FROM jobs WHERE (state='pending' AND available_at<=?) OR (state='processing' AND locked_until<?) ORDER BY created_at LIMIT ?",
      [Date.now(), Date.now(), limit],
    )
  ).rows;
  for (const ref of jobs) {
    if (Date.now() - started > 45000) break;
    const now = Date.now(),
      claimed = await run(
        "UPDATE jobs SET state='processing',locked_until=?,attempts=attempts+1 WHERE id=? AND ((state='pending' AND available_at<=?) OR (state='processing' AND locked_until<?))",
        [now + 90000, ref.id, now, now],
      );
    if (!claimed.rowsAffected) continue;
    const j = await one('SELECT * FROM jobs WHERE id=?', [ref.id]);
    const device = await one('SELECT * FROM subscriptions WHERE id=? AND enabled=1', [
      j.subscription_id,
    ]);
    if (!device) {
      await run("UPDATE jobs SET state='cancelled',locked_until=NULL WHERE id=?", [j.id]);
      continue;
    }
    try {
      await webpush.sendNotification(
        JSON.parse(device.payload),
        JSON.stringify(JSON.parse(j.payload)),
        { TTL: 86400, urgency: 'high', timeout: 10000 },
      );
      await run(
        "UPDATE jobs SET state='sent',completed_at=?,locked_until=NULL,last_error=NULL WHERE id=?",
        [Date.now(), j.id],
      );
      await run('UPDATE subscriptions SET last_success=?,last_error=NULL WHERE id=?', [
        Date.now(),
        device.id,
      ]);
      sent++;
    } catch (e) {
      const expired = [404, 410].includes(e.statusCode),
        error = expired
          ? 'Subscription expired'
          : `Push service error ${e.statusCode || 'network'}`;
      if (expired)
        await run('UPDATE subscriptions SET enabled=0,last_error=? WHERE id=?', [error, device.id]);
      const state = expired ? 'cancelled' : j.attempts >= 8 ? 'failed' : 'pending';
      await run(
        'UPDATE jobs SET state=?,available_at=?,locked_until=NULL,last_error=? WHERE id=?',
        [state, Date.now() + Math.min(3600000, 30000 * 2 ** j.attempts), error, j.id],
      );
      failed++;
    }
  }
  await run(
    "INSERT INTO settings(key,value) VALUES('workerLastRun',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    [String(Date.now())],
  );
  return { configured: true, sent, failed };
}
export async function schedule() {
  const prefs = await preferences(),
    now = Date.now();
  await atomic(async (tx) => {
    const due = (
      await tx.execute({
        sql: "SELECT id,follow_up FROM enquiries WHERE follow_up<=? AND (reminder_for IS NULL OR reminder_for!=follow_up) AND archived=0 AND status!='closed' LIMIT 100",
        args: [now],
      })
    ).rows;
    for (const e of due) {
      await queueEvent(tx, {
        key: `follow:${e.id}:${e.follow_up}`,
        enquiryId: e.id,
        title: 'Follow-up due',
        kind: 'followup',
        notify: prefs.followUps,
      });
      await tx.execute({
        sql: 'UPDATE enquiries SET reminder_for=? WHERE id=?',
        args: [e.follow_up, e.id],
      });
    }
    const clock = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', {
        timeZone: prefs.timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hourCycle: 'h23',
      })
        .formatToParts(new Date())
        .map((x) => [x.type, x.value]),
    );
    if (prefs.dailySummary && Number(clock.hour) >= prefs.summaryHour) {
      const n = (
        await tx.execute(
          "SELECT count(*) AS n FROM enquiries WHERE archived=0 AND status!='closed'",
        )
      ).rows[0].n;
      if (n)
        await queueEvent(tx, {
          key: `summary:${clock.year}-${clock.month}-${clock.day}`,
          title: 'Your daily inbox summary',
          body: 'Open Rojas Admin to review your outstanding enquiries.',
          kind: 'summary',
        });
    }
  });
  await run('DELETE FROM sessions WHERE expires_at<?', [now]);
  await run('DELETE FROM rate_limits WHERE expires_at<?', [now]);
  // Keep operational metadata bounded; never delete enquiry records automatically.
  await run("DELETE FROM jobs WHERE state IN ('sent','cancelled') AND created_at<?", [
    now - 30 * 86400000,
  ]);
}
export async function worker() {
  await schedule();
  return dispatch();
}
```

## Operational scripts

```js title="scripts/setup.js"
import fs from 'node:fs';
import { randomBytes } from 'node:crypto';
import webpush from 'web-push';
if (fs.existsSync('.env')) {
  console.log('.env already exists; not overwritten.');
  process.exit(0);
}
const keys = webpush.generateVAPIDKeys();
fs.mkdirSync('data', { recursive: true });
fs.writeFileSync(
  '.env',
  `# LOCAL DEVELOPMENT ONLY. Never commit this file.\nPORT=3000\nADMIN_USERNAME=alexeir\nADMIN_INITIAL_PASSWORD=password\nENCRYPTION_KEY=${randomBytes(32).toString('hex')}\nCRON_SECRET=${randomBytes(32).toString('hex')}\nVAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}\nVAPID_SUBJECT=https://example.invalid/admin/\n`,
  { mode: 0o600 },
);
console.log(
  'Local configuration generated. Run npm run dev. Local login: alexeir / password. See DEPLOYMENT.md before deploying.',
);
```

```js title="scripts/generate-secrets.js"
import { randomBytes, createECDH } from 'node:crypto';

const ecdh = createECDH('prime256v1');
ecdh.generateKeys();

console.log(
  [
    '# Paste these into Vercel -> Settings -> Environment Variables (never commit them):',
    `ENCRYPTION_KEY=${randomBytes(32).toString('hex')}`,
    `CRON_SECRET=${randomBytes(32).toString('hex')}`,
    `VAPID_PUBLIC_KEY=${ecdh.getPublicKey(null, 'uncompressed').toString('base64url')}`,
    `VAPID_PRIVATE_KEY=${ecdh.getPrivateKey().toString('base64url')}`,
  ].join('\n'),
);
```

```js title="scripts/seed-demo.js"
import 'dotenv/config';
if (
  process.env.NODE_ENV === 'production' ||
  /^libsql:|^https:/.test(process.env.TURSO_DATABASE_URL || '')
)
  throw new Error('Demo seeding is local-only.');
const base = process.env.DEMO_ORIGIN || 'http://localhost:3000';
const examples = [
  {
    submissionId: '8cbb5fe5-246b-4b18-af3e-1ef36e099001',
    type: 'speaking',
    fields: {
      name: 'Amelia Clarke (example)',
      email: 'amelia@example.com',
      org: 'Example Academy',
      event: 'Example: Football & our future',
      date: '2027-02-18',
      place: 'London',
      format: 'Panel',
      size: '180 students',
      topic: 'Sustainability in sport',
      budget: '£500–£1,000',
      msg: 'SAMPLE ENQUIRY — not a real request. We would love to invite you to speak with our sixth form about football, professional standards and making a positive impact.',
    },
  },
  {
    submissionId: '8cbb5fe5-246b-4b18-af3e-1ef36e099002',
    type: 'mentoring',
    fields: {
      name: 'Daniel Morgan (example)',
      email: 'daniel@example.com',
      session: 'Introductory conversation (15–20 min)',
      date: '2027-01-12',
      time: 'Evening',
      who: 'My child (I am their parent or guardian)',
      goal: 'SAMPLE ENQUIRY — not a real request. My son is a young goalkeeper working towards academy trials. We would value a conversation about confidence, setbacks and building good training habits.',
      ok: 'on',
    },
  },
  {
    submissionId: '8cbb5fe5-246b-4b18-af3e-1ef36e099003',
    type: 'contact',
    fields: {
      name: 'Sofia Bennett (example)',
      email: 'sofia@example.com',
      cat: 'Media or podcast',
      msg: 'SAMPLE ENQUIRY — not a real request. Would you be open to joining our football podcast to discuss your journey from academy football to Portugal, and your work beyond the pitch?',
    },
  },
];
for (const data of examples) {
  const r = await fetch(base + '/api/enquiries', {
    method: 'POST',
    headers: { Origin: base, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!r.ok) throw new Error(await r.text());
  console.log('Created or already present:', data.type);
}
console.log('Three clearly labelled fictional examples added. No production database was seeded.');
```

```js title="scripts/backup.js"
import fs from 'node:fs';
import { init, db } from '../server/db.js';
await init();
const tables = [
  'admins',
  'enquiries',
  'activity',
  'notifications',
  'subscriptions',
  'jobs',
  'settings',
  'audit',
];
const tx = await db.transaction('read');
try {
  const out = { format: 'rojas-backup-v1', createdAt: new Date().toISOString(), tables: {} };
  for (const name of tables) out.tables[name] = (await tx.execute(`SELECT * FROM ${name}`)).rows;
  await tx.commit();
  const file =
    process.argv[2] || `data/backup-${new Date().toISOString().replaceAll(':', '-')}.json`;
  fs.writeFileSync(file, JSON.stringify(out, null, 2), { mode: 0o600 });
  console.log(
    `Backup written to ${file}. This contains private data and security hashes. Encrypt it before storing elsewhere. Preserve ENCRYPTION_KEY separately.`,
  );
} finally {
  tx.close();
  db.close();
}
```

```js title="scripts/restore.js"
import fs from 'node:fs';
import { init, db, atomic, SCHEMA_VERSION } from '../server/db.js';
const file = process.argv[2];
if (!file || process.env.CONFIRM_RESTORE !== 'ERASE_AND_RESTORE') {
  console.error(
    'Usage: CONFIRM_RESTORE=ERASE_AND_RESTORE node scripts/restore.js backup.json\nThis replaces the connected database. Stop traffic first and restore into a NEW database when testing.',
  );
  process.exit(1);
}
const backup = JSON.parse(fs.readFileSync(file, 'utf8'));
if (backup.format !== 'rojas-backup-v1') throw new Error('Unknown backup format.');
await init();
const tables = [
  'admins',
  'enquiries',
  'activity',
  'notifications',
  'subscriptions',
  'jobs',
  'settings',
  'audit',
];
await atomic(async (tx) => {
  for (const name of [...tables].reverse()) await tx.execute(`DELETE FROM ${name}`);
  for (const name of tables) {
    for (const row of backup.tables[name] || []) {
      const columns = Object.keys(row);
      if (!columns.every((k) => /^[a-z_]+$/.test(k))) throw new Error('Invalid backup columns');
      await tx.execute({
        sql: `INSERT INTO ${name}(${columns.join(',')}) VALUES(${columns.map(() => '?').join(',')})`,
        args: columns.map((k) => row[k]),
      });
    }
  }
  await tx.execute('DELETE FROM sessions');
  await tx.execute('DELETE FROM rate_limits');
  // Do not send old pending notifications when restoring a historic backup.
  await tx.execute(
    "UPDATE jobs SET state='cancelled',locked_until=NULL WHERE state IN ('pending','processing')",
  );
  await tx.execute('UPDATE subscriptions SET enabled=0');
  await tx.execute({
    sql: "INSERT INTO settings(key,value) VALUES('schema_version',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    args: [SCHEMA_VERSION],
  });
});
db.close();
console.log(
  'Restored. Sessions revoked and historical push jobs cancelled. Sign in and re-enable notifications. ENCRYPTION_KEY must match the backup’s original key.',
);
```

```js title="scripts/reset-access.js"
import { init, db, atomic, passwordHash } from '../server/db.js';
const password = process.env.NEW_ADMIN_PASSWORD;
if (!password || password.length < 14 || password.toLowerCase().includes('password')) {
  console.error(
    'Set NEW_ADMIN_PASSWORD to a unique passphrase of at least 14 characters. This command requires trusted server/database credentials.',
  );
  process.exit(1);
}
await init();
await atomic(async (tx) => {
  await tx.execute({
    sql: 'UPDATE admins SET password_hash=? WHERE id=1',
    args: [passwordHash(password)],
  });
  if (process.env.RESET_MFA === 'CONFIRM')
    await tx.execute(
      "UPDATE admins SET mfa_secret=NULL,mfa_pending=NULL,recovery_hashes='[]',mfa_step=-1 WHERE id=1",
    );
  await tx.execute('DELETE FROM sessions');
  await tx.execute('UPDATE subscriptions SET enabled=0');
});
db.close();
console.log(
  'Access reset. All sessions and push devices revoked. Sign in again and reconnect notifications.',
);
```

## Automated tests — `tests/system.test.js`

23 integration tests: API, security, PWA client assets and backup/restore.

```js title="tests/system.test.js"
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import webpush from 'web-push';
import * as OTPAuth from 'otpauth';

fs.mkdirSync('data', { recursive: true });
const testFile = `data/test-${randomUUID()}.db`;
process.env.TURSO_DATABASE_URL = `file:${testFile}`;
process.env.NODE_ENV = 'test';
process.env.ADMIN_INITIAL_PASSWORD = 'password';
process.env.ADMIN_USERNAME = 'alexeir';
process.env.CRON_SECRET = 'automated-test-secret';
const keys = webpush.generateVAPIDKeys();
process.env.VAPID_PUBLIC_KEY = keys.publicKey;
process.env.VAPID_PRIVATE_KEY = keys.privateKey;
const { default: app } = await import('../server/app.js');
const { db, one, run, allowedOrigins, cleanEnv, configIssues } = await import('../server/db.js');
const { worker, dispatch } = await import('../server/notifications.js');
let server, base, cookie, csrf, id, submissionId, secret, recovery, spareRecovery, thirdRecovery;
const fakeSends = [];
webpush.sendNotification = async (subscription, payload) => {
  fakeSends.push(JSON.parse(payload));
  return { statusCode: 201 };
};
async function request(
  route,
  { method = 'GET', body, auth = true, origin = true, headers = {} } = {},
) {
  const response = await fetch(base + route, {
    method,
    headers: {
      ...(origin ? { Origin: base } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(auth && cookie ? { Cookie: cookie, 'X-CSRF-Token': csrf || '' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, headers: response.headers, data: await response.json() };
}
async function login(password = 'password', code) {
  const r = await request('/api/auth/login', {
    method: 'POST',
    auth: false,
    body: { username: 'alexeir', password, ...(code ? { code } : {}) },
  });
  if (r.headers.get('set-cookie')) {
    cookie = r.headers.get('set-cookie').split(';')[0];
    csrf = (await request('/api/auth/me')).data.csrf;
  }
  return r;
}
const contact = () => ({
  submissionId: randomUUID(),
  type: 'contact',
  fields: {
    name: 'Test Person',
    email: 'test@example.com',
    cat: 'General',
    msg: 'A test enquiry.',
  },
});
before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  await new Promise((resolve) => server.close(resolve));
  db.close();
  for (const suffix of ['', '-wal', '-shm']) fs.rmSync(testFile + suffix, { force: true });
});

test('private API rejects unauthenticated access', async () => {
  assert.equal((await request('/api/admin/enquiries', { auth: false })).status, 401);
  assert.equal((await request('/api/admin/export', { auth: false })).status, 401);
});
test('login checks password and creates HttpOnly cookie', async () => {
  assert.equal((await login('wrong')).status, 401);
  const r = await login();
  assert.equal(r.status, 200);
  assert.match(r.headers.get('set-cookie'), /HttpOnly/);
  assert.match(r.headers.get('set-cookie'), /SameSite=Strict/);
  assert.equal((await request('/api/auth/me')).data.username, 'alexeir');
});
test('mutations reject forged origins and missing CSRF', async () => {
  assert.equal(
    (
      await request('/api/auth/revoke-others', {
        method: 'POST',
        body: {},
        headers: { Origin: 'https://evil.example' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/api/auth/revoke-others', {
        method: 'POST',
        body: {},
        headers: { 'X-CSRF-Token': '' },
      })
    ).status,
    403,
  );
  assert.equal(
    (
      await request('/api/enquiries', {
        method: 'POST',
        auth: false,
        origin: false,
        body: contact(),
      })
    ).status,
    403,
  );
});
test('all public form types persist with stable IDs', async () => {
  const data = contact();
  submissionId = data.submissionId;
  const r = await request('/api/enquiries', { method: 'POST', auth: false, body: data });
  assert.equal(r.status, 201);
  id = r.data.id;
  const speaking = {
    submissionId: randomUUID(),
    type: 'speaking',
    fields: {
      name: 'Event Team',
      email: 'event@example.com',
      org: 'Test School',
      event: 'Test event',
      date: '2027-05-01',
      place: 'London',
      format: 'Workshop',
      size: '100',
      topic: 'Football',
    },
  };
  const mentoring = {
    submissionId: randomUUID(),
    type: 'mentoring',
    fields: {
      name: 'Test Parent',
      email: 'parent@example.com',
      session: 'Introductory conversation (15–20 min)',
      date: '2027-01-01',
      time: 'Morning',
      who: 'My child (I am their parent or guardian)',
      goal: 'Confidence',
      ok: 'on',
    },
  };
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: speaking })).status,
    201,
  );
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: mentoring })).status,
    201,
  );
  assert.equal((await request('/api/admin/enquiries')).data.items.length, 3);
});
test('retrying a submission is idempotent; changing it is a conflict', async () => {
  const data = { ...contact(), submissionId };
  const r = await request('/api/enquiries', { method: 'POST', auth: false, body: data });
  assert.equal(r.data.id, id);
  assert.equal((await request('/api/admin/enquiries')).data.items.length, 3);
  data.fields.msg = 'Changed';
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    409,
  );
});
test('simultaneous duplicate submissions save only one record', async () => {
  const data = contact();
  const both = await Promise.all([
    request('/api/enquiries', { method: 'POST', auth: false, body: data }),
    request('/api/enquiries', { method: 'POST', auth: false, body: data }),
  ]);
  assert.equal(both[0].status, 201);
  assert.equal(both[1].status, 201);
  assert.equal(both[0].data.id, both[1].data.id);
  await request('/api/admin/enquiries/' + both[0].data.id, {
    method: 'DELETE',
    body: { confirmation: 'DELETE' },
  });
});
test('server validates email, enums, date, limits and honeypot', async () => {
  let data = contact();
  data.fields.email = 'not-an-email';
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    400,
  );
  data = contact();
  data.fields.cat = 'malicious';
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    400,
  );
  data = contact();
  data.fields.date = '2027-02-31';
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    400,
  );
  data = contact();
  data.fields.msg = 'a'.repeat(10001);
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    400,
  );
  data = contact();
  data.fields.website = 'https://bot.example';
  assert.equal(
    (await request('/api/enquiries', { method: 'POST', auth: false, body: data })).status,
    200,
  );
  assert.equal((await request('/api/admin/enquiries')).data.items.length, 3);
});
test('search and category filters operate server-side', async () => {
  assert.equal((await request('/api/admin/enquiries?category=Speaking')).data.items.length, 1);
  assert.equal((await request('/api/admin/enquiries?category=Other')).data.items.length, 1);
  assert.equal((await request('/api/admin/enquiries?q=parent%40example.com')).data.items.length, 1);
});
test('status, unread, notes and optimistic conflict detection', async () => {
  const e = (await request('/api/admin/enquiries/' + id)).data;
  assert.equal(
    (
      await request('/api/admin/enquiries/' + id, {
        method: 'PATCH',
        body: { version: e.version, status: 'in_progress', unread: false },
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await request('/api/admin/enquiries/' + id, {
        method: 'PATCH',
        body: { version: e.version, status: 'booked' },
      })
    ).status,
    409,
  );
  assert.equal(
    (
      await request('/api/admin/enquiries/' + id + '/notes', {
        method: 'POST',
        body: { body: 'Private test note' },
      })
    ).status,
    200,
  );
  const fresh = (await request('/api/admin/enquiries/' + id)).data;
  assert.equal(fresh.status, 'in_progress');
  assert.equal(fresh.unread, false);
  assert.ok(fresh.activity.some((a) => a.body === 'Private test note'));
});
test('push subscription validation prevents arbitrary endpoint requests', async () => {
  const subscription = {
    endpoint: 'https://127.0.0.1/internal',
    keys: { p256dh: 'a'.repeat(80), auth: 'a'.repeat(24) },
  };
  assert.equal(
    (
      await request('/api/admin/push/subscribe', {
        method: 'POST',
        body: { subscription, label: 'Test' },
      })
    ).status,
    400,
  );
  subscription.endpoint = 'https://web.push.apple.com/test';
  assert.equal(
    (
      await request('/api/admin/push/subscribe', {
        method: 'POST',
        body: { subscription, label: 'Test iPhone' },
      })
    ).status,
    200,
  );
});
test('follow-up reminder and durable outbox are deduplicated', async () => {
  const e = (await request('/api/admin/enquiries/' + id)).data;
  await request('/api/admin/enquiries/' + id, {
    method: 'PATCH',
    body: { version: e.version, followUp: Date.now() - 1000 },
  });
  await worker();
  await worker();
  assert.equal((await run("SELECT * FROM notifications WHERE kind='followup'")).rows.length, 1);
  assert.equal((await run("SELECT * FROM jobs WHERE event_key LIKE 'follow:%'")).rows.length, 1);
  assert.ok(fakeSends.some((n) => n.title === 'Follow-up due'));
  assert.ok(fakeSends.every((n) => !JSON.stringify(n).includes('test@example.com')));
});
test('push failures retry without losing the enquiry; expiry disables device', async () => {
  webpush.sendNotification = async () => {
    throw Object.assign(new Error('temporary'), { statusCode: 503 });
  };
  await request('/api/admin/push/test', { method: 'POST', body: {} });
  await new Promise((r) => setTimeout(r, 50));
  const j = await one("SELECT * FROM jobs WHERE state='pending' ORDER BY created_at DESC LIMIT 1");
  assert.ok(j);
  assert.ok(j.attempts >= 1);
  assert.equal((await request('/api/admin/enquiries/' + id)).status, 200);
  await run('UPDATE jobs SET available_at=0 WHERE id=?', [j.id]);
  webpush.sendNotification = async () => {
    throw Object.assign(new Error('expired'), { statusCode: 410 });
  };
  await dispatch();
  assert.equal((await one('SELECT state FROM jobs WHERE id=?', [j.id])).state, 'cancelled');
  assert.equal((await one('SELECT enabled FROM subscriptions LIMIT 1')).enabled, 0);
});
test('notification reads and settings round-trip', async () => {
  await request('/api/admin/notifications/read', { method: 'POST', body: {} });
  assert.ok((await request('/api/admin/notifications')).data.every((n) => n.read_at));
  const pref = {
    newEnquiries: true,
    followUps: true,
    dailySummary: true,
    summaryHour: 7,
    timezone: 'Europe/Lisbon',
  };
  assert.equal((await request('/api/admin/settings', { method: 'PATCH', body: pref })).status, 200);
  assert.deepEqual((await request('/api/admin/settings')).data.preferences, pref);
  assert.equal(
    (
      await request('/api/admin/settings', {
        method: 'PATCH',
        body: { ...pref, timezone: 'Invalid/Zone' },
      })
    ).status,
    400,
  );
});
test('exports include enquiries and notes; deletion erases related records', async () => {
  const exportData = (await request('/api/admin/export')).data;
  assert.equal(exportData.enquiries.length, 3);
  assert.ok(exportData.activity.length);
  assert.equal(
    (
      await request('/api/admin/enquiries/' + id, {
        method: 'DELETE',
        body: { confirmation: 'DELETE' },
      })
    ).status,
    200,
  );
  assert.equal((await request('/api/admin/enquiries/' + id)).status, 404);
  assert.equal((await run('SELECT * FROM activity WHERE enquiry_id=?', [id])).rows.length, 0);
});
test('cron requires secret and updates worker heartbeat', async () => {
  assert.equal((await request('/api/cron', { auth: false })).status, 401);
  assert.equal(
    (
      await request('/api/cron', {
        auth: false,
        headers: { Authorization: 'Bearer automated-test-secret' },
      })
    ).status,
    200,
  );
  assert.ok((await request('/api/admin/settings')).data.workerLastRun);
});
test('password change revokes other sessions and validates strength', async () => {
  const previous = cookie;
  await login();
  assert.equal(
    (
      await request('/api/auth/password', {
        method: 'POST',
        body: { currentPassword: 'password', newPassword: 'short' },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await request('/api/auth/password', {
        method: 'POST',
        body: { currentPassword: 'password', newPassword: 'a-unique-strong-test-passphrase' },
      })
    ).status,
    200,
  );
  assert.equal(
    (await request('/api/auth/me', { auth: false, headers: { Cookie: previous } })).status,
    401,
  );
});
test('authenticator setup, challenge, replay defence and recovery codes', async () => {
  const setup = await request('/api/auth/mfa/setup', {
    method: 'POST',
    body: { password: 'a-unique-strong-test-passphrase' },
  });
  assert.equal(setup.status, 200);
  secret = setup.data.secret;
  const totp = new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(secret) });
  const confirm = await request('/api/auth/mfa/confirm', {
    method: 'POST',
    body: { code: totp.generate() },
  });
  assert.equal(confirm.status, 200);
  recovery = confirm.data.recoveryCodes[0];
  spareRecovery = confirm.data.recoveryCodes[1];
  thirdRecovery = confirm.data.recoveryCodes[2];
  assert.equal(confirm.data.recoveryCodes.length, 8);
  assert.equal((await login('a-unique-strong-test-passphrase')).data.mfaRequired, true);
  const first = await login('a-unique-strong-test-passphrase', totp.generate());
  assert.equal(first.status, 200);
  assert.equal((await login('a-unique-strong-test-passphrase', totp.generate())).status, 401);
  assert.equal((await login('a-unique-strong-test-passphrase', recovery)).status, 200);
  assert.equal((await login('a-unique-strong-test-passphrase', recovery)).status, 401);
});
test('session expiry, logout and private response caching', async () => {
  const me = await request('/api/auth/me');
  assert.match(me.headers.get('cache-control'), /no-store/);
  await run('UPDATE sessions SET expires_at=0');
  assert.equal((await request('/api/admin/enquiries')).status, 401);
  await login('a-unique-strong-test-passphrase', spareRecovery);
  assert.equal((await request('/api/auth/logout', { method: 'POST', body: {} })).status, 200);
  assert.equal((await request('/api/admin/enquiries')).status, 401);
});
test('backup restores into a fresh database with safe session and push reset', async () => {
  const { execFileSync } = await import('node:child_process');
  const { createClient } = await import('@libsql/client');
  const backup = testFile + '.json',
    restoreFile = testFile + '.restored';
  try {
    execFileSync(process.execPath, ['scripts/backup.js', backup], { env: process.env });
    execFileSync(process.execPath, ['scripts/restore.js', backup], {
      env: {
        ...process.env,
        TURSO_DATABASE_URL: 'file:' + restoreFile,
        CONFIRM_RESTORE: 'ERASE_AND_RESTORE',
      },
    });
    const restored = createClient({ url: 'file:' + restoreFile });
    assert.equal((await restored.execute('SELECT count(*) n FROM enquiries')).rows[0].n, 2);
    assert.equal((await restored.execute('SELECT count(*) n FROM sessions')).rows[0].n, 0);
    assert.equal(
      (await restored.execute('SELECT count(*) n FROM subscriptions WHERE enabled=1')).rows[0].n,
      0,
    );
    restored.close();
  } finally {
    for (const f of [backup, restoreFile, restoreFile + '-wal', restoreFile + '-shm'])
      fs.rmSync(f, { force: true });
  }
});

test('login and public-form rate limits reject excessive requests', async () => {
  await run('DELETE FROM rate_limits');
  let last;
  for (let i = 0; i < 11; i++)
    last = await request('/api/auth/login', {
      method: 'POST',
      auth: false,
      body: { username: 'alexeir', password: 'wrong' },
    });
  assert.equal(last.status, 429);
  for (let i = 0; i < 21; i++) {
    const data = contact();
    data.fields.website = 'bot';
    last = await request('/api/enquiries', { method: 'POST', auth: false, body: data });
  }
  assert.equal(last.status, 429);
});

test('owner can manually add mentoring clients directly in the PWA', async () => {
  await run('DELETE FROM rate_limits');
  assert.equal((await login('a-unique-strong-test-passphrase', thirdRecovery)).status, 200);
  const due = Date.now() + 86400000;
  const created = await request('/api/admin/enquiries', {
    method: 'POST',
    body: {
      category: 'Mentoring',
      name: 'Mateo Silva',
      phone: '+44 7700 900123',
      organisation: 'U16 Goalkeepers',
      status: 'booked',
      followUp: due,
      message: 'Working on distribution and pre-trial confidence.',
    },
  });
  assert.equal(created.status, 201);
  const detail = (await request('/api/admin/enquiries/' + created.data.id)).data;
  assert.equal(detail.category, 'Mentoring');
  assert.equal(detail.status, 'booked');
  assert.equal(detail.unread, false);
  assert.equal(detail.email, '');
  assert.equal(detail.fields.phone, '+44 7700 900123');
  assert.ok(detail.activity.some((a) => a.body.includes('Added manually')));
});

test('origin configuration, env sanitisation, and Vercel health diagnostics prevent cold-start crashes', async () => {
  const saved = {
    APP_ORIGIN: process.env.APP_ORIGIN,
    VERCEL: process.env.VERCEL,
    TURSO_DATABASE_URL: process.env.TURSO_DATABASE_URL,
    TURSO_AUTH_TOKEN: process.env.TURSO_AUTH_TOKEN,
    ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
  };
  try {
    delete process.env.APP_ORIGIN;
    assert.deepEqual(allowedOrigins(), []);
    process.env.APP_ORIGIN = 'APP_ORIGIN="https://alexeirojas.com/, https://www.alexeirojas.com "';
    assert.deepEqual(allowedOrigins(), ['https://alexeirojas.com', 'https://www.alexeirojas.com']);

    process.env.ENCRYPTION_KEY =
      'ENCRYPTION_KEY="0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"';
    assert.equal(
      cleanEnv('ENCRYPTION_KEY'),
      '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
    );

    process.env.VERCEL = '1';
    delete process.env.TURSO_DATABASE_URL;
    delete process.env.TURSO_AUTH_TOKEN;
    delete process.env.APP_ORIGIN;
    const issues = configIssues();
    assert.ok(issues.some((i) => i.includes('TURSO_DATABASE_URL')));
    assert.ok(issues.some((i) => i.includes('TURSO_AUTH_TOKEN')));

    const health = await fetch(base + '/api/health');
    assert.equal(health.status, 503);
    const body = await health.json();
    assert.equal(body.ok, false);
    assert.ok(Array.isArray(body.issues) && body.issues.length >= 2);
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
  const healthy = await fetch(base + '/api/health');
  assert.equal(healthy.status, 200);
  assert.equal((await healthy.json()).ok, true);
});

test('public HTML is lightweight, pre-rendered and serves immutable optimized media', async () => {
  const home = await fetch(base + '/');
  assert.equal(home.status, 200);
  const html = await home.text();
  assert.ok(
    html.length < 65000,
    `Expected lightweight HTML (<65KB), received ${html.length} bytes`,
  );
  assert.ok(html.includes('Alexéi Rojas Fedorushchenko'));
  assert.ok(!html.includes('data:image/'));
  const hero = await fetch(base + '/assets/media/hero.webp');
  assert.equal(hero.status, 200);
  assert.match(hero.headers.get('cache-control') || '', /immutable/);
});
```

There are also optional Playwright scripts (`tests/browser_check.py`,
`tests/phone_flows.py`, `tests/webkit_smoke.py`) that open a running local server,
sign in with the local password, exercise the phone layouts, assert there is no
horizontal overflow at 320/390/768/1024/1440 px and submit a real public form. They
are not part of this pack's code blocks because they require a browser runtime, but
their assertions are the acceptance bar for a redesign (§1.12 step 4).

## Package manifest — `package.json`


## Optional browser test scripts (verbatim)

`tests/browser_check.py` — Chromium, desktop and phone viewports, no horizontal
overflow, one real public form submission:

```python title="tests/browser_check.py"
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,time,uuid
root=(Path(__file__).resolve().parents[1]/'artifacts');root.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1440,'height':1000},device_scale_factor=1)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle')
 page.screenshot(path=str(root/'login-desktop.png'))
 page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search')
 page.screenshot(path=str(root/'inbox-desktop.png'))
 page.click('[data-nav=settings]');page.wait_for_selector('#summary-hour');page.screenshot(path=str(root/'settings-desktop.png'),full_page=True)
 for size in [(320,568),(390,844),(768,1024),(1024,768),(1440,1000)]:
  page.set_viewport_size({'width':size[0],'height':size[1]})
  for view in ['inbox','followups','settings']:
   page.locator(f'[data-nav={view}]').first.click(force=True) if size[0]>800 else page.locator(f'.bottom-nav [data-nav={view}]').click()
   page.wait_for_timeout(150)
   scroll=page.evaluate('document.documentElement.scrollWidth')
   if scroll>size[0]:errors.append(f'Overflow {view} {size}: {scroll}')
   if size[0]==390:page.screenshot(path=str(root/f'{view}-phone.png'),full_page=(view=='settings'))
 page.goto('http://localhost:3000/#contact',wait_until='networkidle');page.wait_for_selector('#contact-name')
 page.fill('#contact-name','Website integration test');page.fill('#contact-email','test@example.com');page.select_option('#contact-cat','General');page.fill('#contact-msg','This is a browser integration test.');page.click('form button[type=submit]');page.wait_for_selector('.ok')
 print(json.dumps({'errors':errors,'public_form':'saved successfully'},indent=2))
 b.close()
```

`tests/phone_flows.py` — phone-sized interaction flows in the admin app:

```python title="tests/phone_flows.py"
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,datetime
root=(Path(__file__).resolve().parents[1]/'artifacts');root.mkdir(exist_ok=True)
report={'flows':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch()
 context=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1,is_mobile=True,has_touch=True)
 page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle');page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search')
 page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note');page.screenshot(path=str(root/'detail-phone.png'),full_page=True)
 page.fill('#note','Unsaved draft should survive a status change.');page.select_option('#status','in_progress');page.wait_for_timeout(200);assert page.input_value('#note')=='Unsaved draft should survive a status change.';report['flows'].append('unsaved note survives status changes')
 page.fill('#note','Browser smoke test: private note saved from a phone-sized screen.');page.click('#note-form button');page.wait_for_selector('.activity-item.note');report['flows'].append('private note persisted')
 page.select_option('#status','in_progress');page.wait_for_timeout(200)
 page.click('[data-action=followup]');page.fill('#follow-date',(datetime.datetime.now()+datetime.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M'));page.click('#followup-form button');page.wait_for_selector('#modal',state='hidden');report['flows'].append('status and follow-up saved')
 page.click('[data-action=mark-unread]');page.wait_for_selector('#search');page.wait_for_timeout(200)
 assert page.locator('.enquiry-card.unread').count()>0;report['flows'].append('mark-unread stays unread after leaving detail')
 for width,height in [(320,568),(390,844),(768,1024),(1024,768),(1440,1000)]:
  page.set_viewport_size({'width':width,'height':height});page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note')
  assert page.evaluate('document.documentElement.scrollWidth')<=width,f'detail overflow at {width}'
  page.locator('.back-link[data-nav=inbox]').click();page.wait_for_selector('#search')
 report['flows'].append('detail responsive at 5 viewport sizes')
 page.set_viewport_size({'width':390,'height':844})
 page.locator('.bottom-nav [data-nav=settings]').click();page.wait_for_selector('#summary-hour')
 page.click('[data-action=change-password]');page.wait_for_selector('#new-password');assert page.get_attribute('#new-password','minlength')=='14';page.click('[data-action=close-modal]')
 page.click('[data-action=sessions]');page.wait_for_selector('[data-action=revoke-others]');page.click('[data-action=close-modal]');report['flows'].append('password and session controls available on phone')
 page.click('[data-action=notifications]');page.wait_for_selector('[data-action=read-notifications]');page.click('[data-action=read-notifications]');page.wait_for_timeout(100);page.click('[data-action=close-modal]');report['flows'].append('in-app notifications readable')
 page.evaluate('navigator.serviceWorker.ready')
 cached=page.evaluate('''async()=>{const result=[];for(const k of await caches.keys()){const c=await caches.open(k);for(const req of await c.keys())result.push(new URL(req.url).pathname);}return result;}''')
 assert not any(x.startswith('/api') for x in cached);report['flows'].append('offline cache excludes private APIs')
 context.set_offline(True);page.wait_for_timeout(100);assert 'offline' in page.locator('#connection-banner').inner_text().lower();report['flows'].append('offline state is labelled')
 context.set_offline(False)
 page.click('.settings-grid [data-action=logout]');page.wait_for_selector('#password');assert page.locator('#note').count()==0;report['flows'].append('logout clears private interface')
 page.screenshot(path=str(root/'login-phone.png'))
 b.close()
(root/'phone-flow-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
```

`tests/webkit_smoke.py` — WebKit iPhone-13 emulation smoke test:

```python title="tests/webkit_smoke.py"
"""Optional WebKit smoke test. Start the local dev server first; not a physical-device push test."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]/'artifacts';root.mkdir(exist_ok=True)
report={'engine':'WebKit','physical_iPhone':False,'errors':[],'checks':[]}
with sync_playwright() as p:
 browser=p.webkit.launch()
 context=browser.new_context(**p.devices['iPhone 13'])
 page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.goto('http://localhost:3000/admin/',wait_until='networkidle')
 page.fill('#password','password');page.click('button[type=submit]');page.wait_for_selector('#search');report['checks'].append('sign in')
 assert page.evaluate('document.documentElement.scrollWidth')<=390;report['checks'].append('phone inbox width')
 if page.locator('[data-enquiry]').count():
  page.locator('[data-enquiry]').first.click();page.wait_for_selector('#note')
  assert page.evaluate('document.documentElement.scrollWidth')<=390;report['checks'].append('enquiry detail')
 page.locator('.bottom-nav [data-nav=settings]').click();page.wait_for_selector('#summary-hour');report['checks'].append('settings and installation instructions')
 page.screenshot(path=str(root/'webkit-iphone-settings.png'),full_page=True)
 page.goto('http://localhost:3000/#mentoring',wait_until='networkidle');page.wait_for_selector('#mentoring-name');report['checks'].append('public mentoring form loads')
 browser.close()
(root/'webkit-report.json').write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
assert not report['errors']
```

## Dependency lockfile — `package-lock.json`

The exact dependency tree (63 KB) is committed in the repository and is what `npm ci`
installs. It is recorded here rather than reproduced because it is generated, not
hand-edited. Its `packages` root block is:

```json title="package-lock.json (root package)"
{
  "name": "alexei-rojas",
  "version": "1.0.0",
  "dependencies": {
    "@libsql/client": "^0.15.15",
    "@vercel/functions": "^2.0.0",
    "cookie": "^1.0.2",
    "dotenv": "^16.5.0",
    "express": "^5.1.0",
    "helmet": "^8.1.0",
    "otpauth": "^9.4.1",
    "qrcode": "^1.5.4",
    "web-push": "^3.6.7",
    "zod": "^4.6.7"
  },
  "engines": {
    "node": ">=20"
  }
}
```


```json title="package.json"
{
  "name": "alexei-rojas",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "description": "Alexéi Rojas — public website and private mobile CRM / PWA",
  "scripts": {
    "dev": "node server/index.js",
    "start": "NODE_ENV=production node server/index.js",
    "setup": "node scripts/setup.js",
    "generate-secrets": "node scripts/generate-secrets.js",
    "seed:demo": "node scripts/seed-demo.js",
    "check": "node --check api/index.js && node --check server/app.js && node --check server/db.js && node --check server/notifications.js && node --check public/admin/app.js",
    "test": "node --test tests/*.test.js",
    "backup": "node scripts/backup.js",
    "restore": "node scripts/restore.js",
    "reset-access": "node scripts/reset-access.js"
  },
  "engines": {
    "node": ">=20"
  },
  "dependencies": {
    "@libsql/client": "^0.15.15",
    "@vercel/functions": "^2.0.0",
    "cookie": "^1.0.2",
    "dotenv": "^16.5.0",
    "express": "^5.1.0",
    "helmet": "^8.1.0",
    "otpauth": "^9.4.1",
    "qrcode": "^1.5.4",
    "web-push": "^3.6.7",
    "zod": "^4.6.7"
  }
}
```


---

<a id="59"></a>
# §5.9 — Media and font inventory

Every non-code asset in the site. Paths are relative to `public/`, so
`/assets/media/ha.webp` is served from `public/assets/media/ha.webp`. The site
optimises these with `max-age=31536000, immutable`, so a replacement image must be
given a **new filename** (or the cache must be purged) to be seen by returning
visitors.

| File | Pixels | Size | Dominant colour | Description / alt text | Used by |
|---|---|---|---|---|---|
| `hero-alexei.svg` | 4814 × 3748 | 568 B | Wordmark art | — (decorative, aria-hidden) | Hero `name-art`; preloaded |
| `hero-cutout.webp` | 1000 × 1060 | — | Cut-out portrait | — (decorative, aria-hidden) | Hero `hero-cutout`; preloaded |
| `rojas-mask.svg` | viewBox 0 2108 4814 1640 | 2.5 KB | Mask art | — (CSS mask) | `mask` of the `.rojas` video box |
| `rojas-poster.webp` | 1152 × 392 | 30 KB | Pitch green | — (video poster) | Hero video poster + CSS background |
| `rojas.mp4` | — | 2.7 MB | Pitch green | — (decorative video) | Hero video (Safari/others fallback) |
| `rojas.webm` | — | 2.3 MB | Pitch green | — (decorative video) | Hero video (preferred source) |
| `hero.webp` | 1536 × 2048 | 76 KB | Green, dark | Portrait of me in a green goalkeeper shirt, lit from above in a dark tunnel | Declared in `IM.hero` (not referenced by current templates) |
| `grass.jpg` | 724 × 1085 | 200 KB | Grass green | Corner of a goalpost and its shadow across the grass | Declared in `IM.grass` + CSS token `--gr`; preloaded |
| `hi.jpg` | 724 × 905 | 196 KB | Grass green | Corner of a goalpost and its shadow across the grass | Page hero portrait for Impact (`PI.impact`) |
| `og-cover.jpg` | 1200 × 630 | 101 KB | Warm | — (social card) | Open Graph / Twitter image |
| `favicon.png` | 64 × 64 | 4.7 KB | Red | — (icon) | Browser tab icon |
| `intro.webp` | 760 × 950 | 25 KB | Warm | Close portrait of me speaking on a panel | Home "About me" image |
| `ha.webp` | 760 × 950 | 41 KB | Grey rooftop | Me on a London rooftop with the Shard behind | About page hero portrait (`PI.about`) |
| `ab.webp` | 760 × 950 | 53 KB | Green pitch | Crouching on the pitch in an Arsenal goalkeeper kit | About "Why I became a goalkeeper" image |
| `hc.webp` | 760 × 950 | 46 KB | Dark pitch | The back of my Penafiel goalkeeper shirt, number 12, as I applaud the stands | Career page hero portrait (`PI.career`) |
| `hh.webp` | 760 × 950 | 65 KB | Warm | Receiving my bronze medal at the FIFA U20 World Cup in Chile | Honours page hero portrait (`PI.honours`) + media gallery |
| `hs.webp` | 760 × 950 | 48 KB | Cool stage | Speaking on a panel at the LSE Festival | Speaking page hero portrait (`PI.speaking`) + media gallery |
| `hm.webp` | 760 × 950 | 108 KB | Sky | Me mid-volley on a training pitch under a clear sky | Mentoring page hero portrait (`PI.mentoring`) + media gallery |
| `hmed.webp` | 760 × 950 | 22 KB | Warm | Speaking on a panel in a navy suit | Media page hero portrait (`PI.media`) |
| `hct.webp` | 760 × 950 | 76 KB | Gold | Me lined up in my Penafiel goalkeeper kit before a match | Contact page hero portrait (`PI.contact`) |
| `band.webp` | 760 × 950 | 50 KB | Grass | Walking across the pitch in my Penafiel kit with my gloves in my hand | Home career band image + media gallery |
| `cm.webp` | 800 × 600 | 60 KB | Sky | Me mid-volley on a training pitch under a clear sky | Home service card — Mentoring |
| `cs.webp` | 800 × 600 | 33 KB | Cool stage | Speaking on a panel at the LSE Festival | Home service card — Speaking |
| `cmed.webp` | 800 × 600 | 24 KB | Warm stage | In conversation with an interviewer on stage | Home service card — Media and partnerships |
| `t15.webp` | 800 × 600 | 34 KB | Warm | Signing for Arsenal as a teenager beneath the club crest | Career timeline — Arsenal Academy |
| `t10.webp` | 800 × 600 | 96 KB | Stadium | Applauding supporters at the Emirates Stadium in an Arsenal training bib | Career timeline — Arsenal first-team environment |
| `tm.webp` | 800 × 600 | 54 KB | Warm | Receiving my bronze medal at the FIFA U20 World Cup in Chile | Career timeline — South American U20 / U20 World Cup |
| `tp.webp` | 800 × 599 | 62 KB | Dark pitch | Playing the ball out from my goal area in my Penafiel kit | Career timeline — FC Penafiel |
| `g13.webp` | 760 × 950 | 76 KB | Floodlight | Stretching to tip a shot away at full length under floodlights | Media gallery |
| `g11.webp` | 760 × 950 | 114 KB | Night pitch | Walking out in Arsenal’s yellow goalkeeper kit | Media gallery |
| `g10.webp` | 760 × 950 | 146 KB | Stadium | Applauding supporters at the Emirates Stadium | Media gallery |
| `icon-180.png` | 180 × 180 | 2.1 KB | Red/paper | — (icon) | Apple touch icon |
| `icon-192.png` | 192 × 192 | 2.3 KB | Red/paper | — (icon) | PWA manifest icon |
| `icon-512.png` | 512 × 512 | 6.2 KB | Red/paper | — (icon) | PWA manifest icon (maskable) |
| `display.ttf` | — | 69 KB | — | Big Shoulders Display ExtraBold (weight 800) | Admin display font |
| `body.ttf` | — | 57 KB | — | Hanken Grotesk Regular (weight 400) | Admin body font |
| `body-semibold.ttf` | — | 57 KB | — | Hanken Grotesk SemiBold (weight 600) | Admin body font |
| `body-bold.ttf` | — | 57 KB | — | Hanken Grotesk Bold (weight 700) | Admin body font |
| `number.ttf` | — | 2.1 KB | — | Teko SemiBold (weight 600), digits only | Admin shirt-number face |

## Image maps in the public script (file 04)

| Map | Keys → files |
|---|---|
| `IM` | `ab, band, cm, cmed, cs, g10, g11, g13, grass, ha, hc, hct, hero, hh, hi, hm, hmed, hs, intro, t10, t15, tm, tp` |
| `PI` (page hero portrait) | `about→ha, career→hc, honours→hh, speaking→hs, mentoring→hm, impact→hi, media→hmed, contact→hct` |
| `TP` (timeline photo) | `Arsenal Academy→t15, Arsenal's first-team environment→t10, South American U20 Championship and FIFA U20 World Cup→tm, FC Penafiel→tp` |
| Gallery order | `g13, hh, hm, band, g11, g10, hs, intro` |

## Fonts and licensing

| Face | Where | Licence |
|---|---|---|
| Big Shoulders Display | Google Fonts (`/`), `/admin/assets/display.ttf` | SIL Open Font License — `public/admin/assets/licenses/bigshouldersdisplay-OFL.txt` |
| Hanken Grotesk | Google Fonts (`/`), `/admin/assets/body*.ttf` | SIL Open Font License — `public/admin/assets/licenses/hankengrotesk-OFL.txt` |
| Teko SemiBold ("Shirt Number") | embedded base64 in the public CSS, `/admin/assets/number.ttf` | SIL Open Font License — `public/admin/assets/licenses/teko-OFL.txt` |

All three are OFL, so they may be self-hosted, embedded and modified. If you choose
different typefaces for the redesign, they must be freely distributable and, for the
admin app, self-hostable (the CSP forbids external font hosts).


---

<a id="510"></a>
# §5.10 — Deployment, headers and environment

Hosting: **Vercel**, region `lhr1` (London), static output from `public/`, one
serverless function for `/api/*`, one daily cron at 08:00 UTC. Database: **Turso**
(libSQL) in London. Deploy steps, custom-domain notes and the iPhone install flow are
documented in the repository's `DEPLOYMENT.md` and `LAUNCH-CHECKLIST.md` (summarised
below).

## `vercel.json` — the complete configuration

Rewrite rules (`/api/*` → the function, `/admin` and `/admin/` → the shell), cache
headers (`/assets/**` and `/admin/assets/**` immutable for a year; `/admin/index.html`,
`app.js`, `style.css`, `manifest.webmanifest` `no-cache`; `sw.js` `no-store` with
`Service-Worker-Allowed: /admin/`; `/api/**` `no-store`), the admin Content-Security-
Policy and `X-Frame-Options: DENY` / `Referrer-Policy: no-referrer`, the global
`X-Content-Type-Options: nosniff` and `strict-origin-when-cross-origin`, and the cron
entry.

```json title="vercel.json"
{
  "version": 2,
  "buildCommand": "node --check api/index.js && node --check server/app.js && node --check server/db.js && node --check public/admin/app.js",
  "outputDirectory": "public",
  "regions": ["lhr1"],
  "functions": {
    "api/index.js": {
      "maxDuration": 30
    }
  },
  "rewrites": [
    {
      "source": "/api/(.*)",
      "destination": "/api"
    },
    {
      "source": "/admin",
      "destination": "/admin/index.html"
    },
    {
      "source": "/admin/",
      "destination": "/admin/index.html"
    }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    },
    {
      "source": "/admin/assets/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "public, max-age=31536000, immutable"
        }
      ]
    },
    {
      "source": "/admin/(.*)",
      "headers": [
        {
          "key": "Content-Security-Policy",
          "value": "default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data:; connect-src 'self' https://*.push.apple.com https://fcm.googleapis.com https://updates.push.services.mozilla.com; worker-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"
        },
        {
          "key": "X-Frame-Options",
          "value": "DENY"
        },
        {
          "key": "Referrer-Policy",
          "value": "no-referrer"
        }
      ]
    },
    {
      "source": "/admin/(index\\.html|app\\.js|style\\.css|manifest\\.webmanifest)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "no-cache"
        }
      ]
    },
    {
      "source": "/admin/sw.js",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "no-cache, no-store, must-revalidate"
        },
        {
          "key": "Service-Worker-Allowed",
          "value": "/admin/"
        }
      ]
    },
    {
      "source": "/api/(.*)",
      "headers": [
        {
          "key": "Cache-Control",
          "value": "no-store"
        }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        {
          "key": "X-Content-Type-Options",
          "value": "nosniff"
        },
        {
          "key": "Referrer-Policy",
          "value": "strict-origin-when-cross-origin"
        }
      ]
    }
  ],
  "crons": [
    {
      "path": "/api/cron",
      "schedule": "0 8 * * *"
    }
  ]
}
```

## Environment variables — `.env.example`

These are the documented variables. None of them may ever be committed with real
values.

```bash
# Runtime
NODE_ENV=development          # Vercel sets production automatically
PORT=3000

# Database (Turso / libSQL). Blank locally → file:data/rojas.db
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=

# Canonical origin(s), comma separated, no trailing slash.
# Optional on first Vercel deploy (falls back to https://$VERCEL_PROJECT_PRODUCTION_URL).
APP_ORIGIN=

# Owner account — seeds a brand-new database only. Min 14 chars in production.
ADMIN_USERNAME=alexeir
ADMIN_INITIAL_PASSWORD=

# Secrets — generate with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=               # must be 64 hex chars
CRON_SECRET=                  # at least 16 chars

# Web Push (VAPID) — generate once with: npx web-push generate-vapid-keys --json
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=

# Set "true" once an external minutely/5-minute scheduler hits /api/cron
SCHEDULED_WORKER=false
```

`/api/health` returns `503` with a list of missing/invalid variables in production,
which is the quickest way to diagnose a bad deploy.

## Local development

```bash
npm ci
npm run setup     # writes a gitignored .env, VAPID keys and data/ folder
npm run dev       # http://localhost:3000/ and /admin/   (login alexeir / password)
npm run seed:demo # optional, fictional sample enquiries
npm run check     # syntax check every server and client file
npm test          # 23 integration tests
```

## Deploy in short

1. Create a Turso database in `lhr` and copy its URL and token.
2. Generate `ENCRYPTION_KEY`, `CRON_SECRET` and a stable VAPID key pair.
3. Import the repo in Vercel (root `.`, framework "Other"), add the variables above.
4. Deploy, then check `/api/health` returns `{"ok":true}`.
5. Later, attach the custom domain, set `APP_ORIGIN` and `VAPID_SUBJECT`, redeploy.
6. Install `/admin/` on the iPhone via Safari → Add to Home Screen (iOS 16.4+), then
   enable notifications and 2-step verification.

## Security posture (for context — do not weaken it)

Helmet with a permissive CSP for the public site (inline styles and script are
required by design) and a strict `default-src 'self'` CSP for `/admin/*`; same-origin
`Origin` checks and CSRF tokens on mutations; database-backed rate limits on login,
submissions and security actions; scrypt password hashing; `HttpOnly`, `SameSite`
`__Host-` cookies; session revocation; TOTP with replay protection and one-time
recovery codes; AES-256-GCM encryption of TOTP secrets; push endpoints restricted to
real browser push services (SSRF guard); no caching of any API response; private
routes disallowed in `robots.txt`.

## Repository files that are documentation, not code

`README.md` (architecture overview), `DEPLOYMENT.md` (Vercel + Turso + domain +
iPhone), `LAUNCH-CHECKLIST.md` (pre-launch verification), `requirements-test.txt`
(Python/Playwright for the optional browser scripts). They are not reproduced here
because they are not part of the rendered website, but they are kept current in the
repository and describe the same system.

---

<a id="511"></a>
# §5.11 — Repository documentation and licences (verbatim)

The four documents below live in the repository root and are kept in sync with the
system. They are the operational context for anyone working on the project; they are
not rendered on the website. They are included verbatim so that this pack stands
alone.

## `README.md`

````text title="README.md"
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
- **Syntax & backend integration suite (23 tests):** `npm run check && npm test`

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
│   ├── system.test.js        23 automated API, security, PWA client & backup tests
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
````

- **Public website:** `http://localhost:3000/`
- **Private mobile CRM / PWA:** `http://localhost:3000/admin/`
- **Local dev login:** username `alexeir`, password `password` *(blocked in production)*
- **Seed fictional sample enquiries (while dev server runs):** `npm run seed:demo`
- **Syntax & backend integration suite (23 tests):** `npm run check && npm test`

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
│   ├── system.test.js        23 automated API, security, PWA client & backup tests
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
```

## `DEPLOYMENT.md`

````text title="DEPLOYMENT.md"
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
````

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
```

## `LAUNCH-CHECKLIST.md`

```text title="LAUNCH-CHECKLIST.md"
# Launch checklist and verification record

## Completed in this build

- [x] Public forms connected to a real persistent database through the included API.
- [x] Manual client & enquiry creation (`+ Add client`) inside the Admin PWA for off-site mentoring clients (WhatsApp, Instagram, in-person).
- [x] Public website HTML shrunk from 3.9 MB inline base64 to ~15 KB gzipped pre-rendered HTML with immutable Edge-cached WebP/JPEG photography.
- [x] Private owner login, secure password hashing, expiring server-side sessions and protected private APIs.
- [x] Origin/CSRF protection and database-backed login/submission rate limits.
- [x] Search, filters, pagination, enquiry details, status/outcome, unread state, notes, history, follow-ups, archive and deletion.
- [x] Transactional enquiry/event/outbox creation and idempotent submission handling, including concurrent duplicate submissions.
- [x] In-app notification history, device subscriptions, generic private push payloads, test-send workflow and delivery-job review.
- [x] Scheduled reminder/daily summary logic, retries/backoff, expired-device handling and worker heartbeat.
- [x] Optional authenticator setup, replay defence, recovery codes, password changes and device revocation.
- [x] PWA manifest, service worker, self-hosted fonts/icons, iPhone install instructions and safe shell-only offline caching.
- [x] Phone-sized interaction tests: note, status, follow-up, mark unread, account/session controls, notification history, offline state and logout.
- [x] Responsive browser checks at 320, 390, 768, 1024 and 1440 pixels for main views and enquiry details; no horizontal overflow found.
- [x] Backend integration suite: **23 tests passed** at handoff.
- [x] Portable backup restored successfully into a fresh local database by an automated test.
- [x] `npm audit --omit=dev`: **0 reported vulnerabilities** at handoff.

Tests exercise actual API/database behaviour. Automated push-delivery tests use a deterministic fake transport to simulate provider acceptance, temporary errors and expired subscriptions. They do **not** prove real iPhone delivery. Browser tests include Chromium phone-sized/touch contexts and a WebKit iPhone-13 emulation smoke test (login, inbox, detail, settings and public form loading). Neither is a physical iPhone push test.

## Must be completed by the production operator

### Hosting and security
- [ ] Provision separate staging and production databases with suitable processing terms/region.
- [ ] Deploy to a permanent HTTPS origin and set every required server environment variable.
- [ ] Use a unique strong production password; never publish the local starter password.
- [ ] Enable owner two-step verification and securely save recovery codes.
- [ ] Verify canonical-domain redirects, private API 401 responses, production cookie flags and admin CSP headers.
- [ ] Review application/provider access and perform an independent security review appropriate to the risk.

### Scheduling and operations
- [ ] Enable a true minutely scheduler; verify repeated authenticated executions from the provider, not just the manual button.
- [ ] Confirm the worker heartbeat advances while no browser is open.
- [ ] Test retry recovery after an interrupted worker invocation.
- [ ] Configure external health/heartbeat monitoring and provider billing alerts.
- [ ] Configure automated managed backups and carry out a managed-provider restore drill.
- [ ] Adopt a retention/deletion policy and update visitor privacy disclosures.

### Physical iPhone acceptance
- [ ] Install from Safari’s Share menu on Alexéi’s actual iPhone.
- [ ] Sign in from the Home Screen app; enable notifications from an explicit tap.
- [ ] Confirm a visible test notification with the phone locked and app closed.
- [ ] Submit each public form from a different device and confirm receipt in the CRM.
- [ ] Tap an enquiry push and verify it opens that enquiry.
- [ ] Repeat when signed out; ensure login returns to the original enquiry.
- [ ] Verify follow-up reminder, daily summary, unread badge and notification denial guidance.
- [ ] Test Focus settings, connection loss, reinstallation and a service-worker update.
- [ ] Verify lost-phone revocation disables its session and notification device.
- [ ] Have Alexéi complete a full enquiry workflow himself without assistance.

### Deliberately not configured
- Email alerts, email recovery, sending/receiving threaded mail within the app.
- Independent SMS/other fallback for push failures.
- Calendar-provider integration, payments, multi-user administration or native App Store distribution.

Replies currently open the phone’s email client. Follow-up scheduling and CRM management are internal to the app. Cloud deployment, external monitoring/backup provisioning and actual iPhone push verification are required operational steps—not things this local build pretends to have completed.
```

## `.gitignore`

```text title=".gitignore"
# Dependencies
node_modules/

# Local environment secrets (keep .env.example committed)
.env
.env.*
!.env.example

# Local SQLite database & backups
data/

# Test screenshots, reports & temporary artifacts
artifacts/
*.log

# Vercel local CLI state
.vercel/

# OS metadata
.DS_Store
Thumbs.db
```

## `.env.example`

```text title=".env.example"
# -----------------------------------------------------------------------------
# Alexéi Rojas — Public Website & Private Mobile CRM / PWA
# Copy to `.env` for local development (or run `npm run setup` to auto-generate)
# On Vercel, set these in Project Settings -> Environment Variables.
# -----------------------------------------------------------------------------

# Runtime ("development" locally; Vercel sets "production" automatically)
NODE_ENV=development
PORT=3000

# Database (Turso / libSQL)
# Leave blank locally to use persistent `file:data/rojas.db` automatically.
# In production on Vercel, create a free London (`lhr`) database on Turso:
#   turso db create alexei-rojas --location lhr
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=

# Canonical origin(s), comma-separated if needed, WITHOUT trailing slash.
# Optional on initial Vercel deploy (falls back to https://$VERCEL_PROJECT_PRODUCTION_URL).
# When you attach your custom domain later, set e.g.:
#   APP_ORIGIN=https://alexeirojas.com,https://www.alexeirojas.com
APP_ORIGIN=

# Private Owner Account (seeds a brand-new database only; min 14 chars in production)
ADMIN_USERNAME=alexeir
ADMIN_INITIAL_PASSWORD=replace-with-a-unique-14+-char-passphrase

# Security & Cron Secrets
# Generate each with: node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
ENCRYPTION_KEY=
CRON_SECRET=

# Web Push (VAPID) — generate once and keep stable across deploys:
#   npx web-push generate-vapid-keys --json
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=https://alexeirojas.com/admin/

# Optional: set "true" once an external minutely/5-min scheduler hits /api/cron
SCHEDULED_WORKER=false
```

## `requirements-test.txt`

```text title="requirements-test.txt"
# Optional browser QA only; not needed to run or deploy the Node app.
playwright>=1.50,<2
```

## Font licences

All three typefaces are SIL Open Font License 1.1. The licence files ship inside
`public/admin/assets/licenses/`.

```text title="public/admin/assets/licenses/bigshouldersdisplay-OFL.txt"
Copyright 2019 The Big Shoulders Project Authors (https://github.com/xotypeco/big_shoulders)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

```text title="public/admin/assets/licenses/hankengrotesk-OFL.txt"
Copyright 2021 The Hanken Grotesk Project Authors (https://github.com/marcologous/hanken-grotesk)


This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

```text title="public/admin/assets/licenses/teko-OFL.txt"
Copyright 2023 The Teko Project Authors (https://www.github.com/googlefonts/teko)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
```

