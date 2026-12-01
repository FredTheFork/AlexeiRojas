# Rojas Admin

A working public website and private, phone-first CRM for Alexéi Rojas. The public design is preserved; speaking, mentoring and contact forms now submit to the included backend instead of an environment-specific service.

## Start locally

Requires Node.js 20 or newer.

```sh
npm ci
npm run setup
npm run dev
```

- Website: `http://localhost:3000/`
- Private app: `http://localhost:3000/admin/`
- **Local testing only:** username `alexeir`, password `password`
- Optional fictional examples: while the server runs, `node scripts/seed-demo.js`
- Automated backend tests: `npm test`

Local data persists in `data/rojas.db`. It is not an in-memory mock. Keep this folder if you want local enquiries to persist. Production uses a managed remote Turso database instead; never use local SQLite inside Vercel.

## Included

- All public forms connected to the server, with validation, rate limiting, honeypot and duplicate-submission protection.
- One private owner account, server-side authentication, hashed passwords, HttpOnly sessions, CSRF/origin checks and optional authenticator-based two-step verification with recovery codes.
- Inbox, server-side search, category/status filters, pagination, unread state and activity history.
- Enquiry details, private notes, statuses, closing outcomes, archive, spam and permanent deletion.
- Follow-up scheduling, reminders and optional daily summaries.
- In-app notification history, per-device Web Push subscriptions, test notifications and device revocation.
- Transactional notification outbox, retry/backoff, failed-job review, expired-subscription handling and worker heartbeat.
- Installable PWA, iPhone-specific installation help, Home Screen icons, safe offline shell and app-update prompt.
- Signed-in device management, password changes, two-step setup and data export from the phone.
- Backup, restoration and trusted-operator recovery scripts.
- Vercel configuration and production deployment/runbook documentation.

The app updates its inbox every 20 seconds while visible, when connectivity returns, and when returning to the app. Server-side push and scheduled reminders do not depend on the app being open.

## What is intentionally not pretended

This archive is a **complete deployable implementation**, not an already-provisioned production service. Hosted database credentials, production hosting, an external scheduler, physical iPhone permissions and real-device delivery verification cannot be manufactured in code.

Before real enquiries are accepted, follow **[DEPLOYMENT.md](DEPLOYMENT.md)** and **[LAUNCH-CHECKLIST.md](LAUNCH-CHECKLIST.md)**. In particular:

1. Use a permanent HTTPS domain and a managed database.
2. Configure server-only credentials and a strong initial password.
3. Enable a minutely background schedule. The supplied Vercel cron configuration requires a plan supporting minutely jobs; Hobby needs an alternative scheduler and a configuration change.
4. Install on the actual iPhone, enable notifications, and confirm a real lock-screen test.
5. Configure backups and external health monitoring.

**Push delivery is best-effort.** “Sent” in delivery jobs means accepted by the push provider, not seen by Alexéi. Enquiries are saved before notification delivery and remain in the app even if alerts fail. There is no independent email/SMS fallback in this version because you requested app-only notifications for now.

## iPhone setup

Open `/admin/` in Safari, sign in, and visit Settings. Use Safari’s **Share → Add to Home Screen**. Keep **Open as Web App** enabled if that option appears. Open the new icon, sign in again if prompted, tap **Enable notifications**, then **Send test**. A web page cannot programmatically complete Apple’s installation flow for the user.

Safari push needs a supported iOS version (16.4+), a Home Screen web app, HTTPS and permission. Check Focus and notification settings if alerts are silent. The UI uses feature detection and gives guidance when a capability is unavailable.

## Replying

**Reply by email** opens the phone’s email app with the contact and subject filled in. It does not mark the enquiry as replied to automatically. **Mark contacted** is explicit. Sending mail and receiving threaded replies inside the CRM, and automatic email alerts, are not configured; no email account has been supplied.

## Project layout

```
public/index.html         Existing public website, with forms connected to the API
public/admin/             Mobile CRM, service worker, manifest, self-hosted assets
server/app.js             Authenticated Express API and local/static server routing
server/db.js              Schema, managed/local libSQL client, security primitives
server/notifications.js   Transactional outbox, scheduling and push worker
api/index.js              Vercel function entry point
scripts/                  Setup, backup, restore, recovery and optional local examples
tests/                    API integration tests and browser test scripts
vercel.json               Routing, secure admin headers and minutely cron configuration
```

## Data and privacy

The offline cache contains only application shell files, fonts and icons—not API responses, enquiry messages, notes or credentials. Private APIs use `Cache-Control: no-store`. Data already displayed in memory may remain visible if connectivity drops; the app explicitly labels that state. Logging out or session expiry clears private UI state. Configure an iPhone passcode, Face ID and sensible notification previews.

Exports/backups contain personal information. Follow the retention policy you adopt, encrypt backups, and safeguard the separate `ENCRYPTION_KEY`. There is deliberately no automatic deletion of enquiry records without an explicit retention decision.

No dependency audit findings were present at handoff (`npm audit --omit=dev`); continue updating dependencies and re-running the audit. Automated tests do not replace independent security review or real iPhone push tests.

## Preview notes

The live preview uses the local persistent database and starter credentials, with clearly labelled fictional examples. Do not enter sensitive real data into a shared development preview. Open the preview in a new tab if your browser restricts embedded sign-in. Local HTTPS previews use partitioned demo cookies where supported; production uses Secure, HttpOnly, SameSite=Strict host-only cookies.

The original standalone HTML is still separate in the workspace. The connected system lives in this project and cannot be deployed by uploading that old HTML alone.

## Optional browser QA

With the local server running and the starter test password unchanged:

```sh
python -m pip install -r requirements-test.txt
python -m playwright install --with-deps chromium webkit
node scripts/seed-demo.js
python tests/browser_check.py
python tests/phone_flows.py
python tests/webkit_smoke.py
```

These are **local test-workspace scripts**. They submit fictional enquiries and exercise status/notes/follow-ups; do not run them against a production database. Screenshots/reports are written to `artifacts/`. Repeated runs can intentionally hit the login/submission rate limits; wait for their windows to expire or use a fresh local test database. `npm test` uses its own isolated temporary database, not your running preview data.
