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
