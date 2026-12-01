# Production deployment — Vercel + Turso

## 0. Deployment status

The application is implemented and locally tested. No cloud account has been connected or provisioned by this build. These steps must be completed using your own accounts. **Do not collect real enquiries in the development preview.**

Architecture: Vercel static public site + private PWA + Node API; managed Turso/libSQL database; standards-based VAPID Web Push; durable database outbox; authenticated minutely scheduler. This keeps the public website and admin on one origin and avoids a dependency on the original HTML’s runtime-specific backend.

Turso was chosen because the same transactional SQL engine works locally and on serverless hosting. There is no automatic data migration from the previous runtime service; any historical enquiries there need to be exported and explicitly imported after mapping.

## 1. Create a managed database

Create a production Turso database in an appropriate region (preferably UK/EU for this project), and obtain:

- `TURSO_DATABASE_URL` — `libsql://...`
- `TURSO_AUTH_TOKEN` — database access token

Do not expose the token to client code. Use provider-side encryption, access controls and the backup/PITR capability appropriate to your plan. Verify the provider’s processing terms, region, retention and restore capabilities before collecting personal data.

The API creates its schema and one owner account on the first successful database connection. Provision a separate database for staging; do not point previews, local tests and production at the same database.

## 2. Generate production-only secrets

Run locally, and paste the results directly into Vercel’s server environment variables. Do not put secrets in Git or `public/`.

```sh
# Run twice: once for ENCRYPTION_KEY and once for CRON_SECRET.
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# One stable pair per production app; preserve across deployments.
npx web-push generate-vapid-keys --json
```

Generate a separate strong owner passphrase using a password manager. The production application refuses the starter password, passphrases shorter than 14 characters and initial passwords containing the word “password”.

## 3. Configure Vercel

Import this project folder as a new Vercel project:

- Framework preset: **Other**
- Node.js: **20 or newer**
- Install command: `npm ci`
- Build/output settings: use `vercel.json` (output `public`)
- Function: `api/index.js`

Set these variables in the **Production** environment:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` (Vercel normally sets this) |
| `ADMIN_USERNAME` | `alexeir` |
| `ADMIN_INITIAL_PASSWORD` | Your unique strong initial passphrase |
| `APP_ORIGIN` | Canonical `https://your-domain.example`, **without trailing slash** |
| `TURSO_DATABASE_URL` | Production remote libSQL URL |
| `TURSO_AUTH_TOKEN` | Private database token |
| `ENCRYPTION_KEY` | 64 hexadecimal characters from the generator |
| `CRON_SECRET` | At least 32 characters; random generated secret |
| `VAPID_PUBLIC_KEY` | Generated public key |
| `VAPID_PRIVATE_KEY` | Generated private key |
| `VAPID_SUBJECT` | Your own `https://your-domain.example/admin/` URL; no email required |
| `SCHEDULED_WORKER` | Initially `false`; set `true` after enabling and verifying the scheduler |

`ADMIN_INITIAL_PASSWORD` seeds a NEW database only. Changing that environment variable does not overwrite an existing password. Use the authenticated password screen or trusted recovery script instead.

`ENCRYPTION_KEY` protects authenticator secrets in the database. Keep it in a backed-up secrets manager. Losing it prevents existing authenticator secrets from being read. Do not rotate it without a migration plan.

Keep VAPID keys stable. Replacing them requires devices to unsubscribe and subscribe again. A new domain is also a new web-push/install identity; set the final domain before onboarding the phone.

Use staging variables/database for Preview environments. `APP_ORIGIN` must match the exact host where you sign in; canonical-domain enforcement intentionally blocks mutations from unrelated preview hosts. Production cookies are `__Host-` prefixed, Secure, HttpOnly and SameSite=Strict.

## 4. Enable reliable scheduling

`vercel.json` includes `* * * * *` for `/api/cron` and a 60-second function duration. This configuration targets Vercel plans supporting minutely cron jobs. Vercel passes `Authorization: Bearer <CRON_SECRET>` to protected cron invocations when configured with that variable.

**Vercel Hobby’s legacy cron jobs run at most daily and will reject this schedule.** Do not silently downgrade to a daily schedule: it would make reminders and retry recovery unsuitable. The current Vercel documentation describes Pro/Enterprise minutely schedules and a migration from legacy cron jobs to Schedules:

https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing

Options:

1. Use a Vercel plan supporting the included minutely schedule; or
2. Remove the `crons` array from `vercel.json` and use a trusted external minutely scheduler making `GET https://your-domain.example/api/cron` with `Authorization: Bearer YOUR_CRON_SECRET`; or
3. Deploy on a persistent Node host with durable storage/managed database; `server/index.js` runs the worker every 30 seconds. Do not run the persistent server file as a Vercel background daemon.

Do not put the cron secret in a query string. Ensure the scheduler can reach the canonical production endpoint and is not blocked by deployment protection. Keep provider-side execution logs and a separate external uptime/heartbeat monitor. Set `SCHEDULED_WORKER=true` only after verifying actual repeated successful runs.

The app shows the worker’s last successful heartbeat, pending/failed jobs, and a warning after five minutes without a recent heartbeat. This display is not a substitute for an external monitor: if the service is down, the app cannot alert itself reliably.

New enquiries attempt dispatch immediately with Vercel `waitUntil`; the minutely scheduler handles retries, due follow-ups, daily summaries and recovery after interrupted invocations. A scheduler outage must not stop enquiry storage.

## 5. Deploy and verify the backend

1. Attach the final HTTPS domain and redirect alternate domains to it.
2. Visit `/api/health`; expect `{"ok":true}`.
3. Open `/admin/`; sign in with your production owner credentials.
4. Enable two-step verification in Settings. Save recovery codes in a separate password manager.
5. Check Settings → System health. Confirm the database is connected, push keys are configured and the worker heartbeat advances.
6. Send each public form. Verify every field, timestamp, category and notification record.
7. Verify anonymous `/api/admin/enquiries` returns 401 and no private content.
8. Verify public forms accept requests from the canonical origin, but not a different origin.
9. Check function logs for unexpected errors. Never log full form bodies, session cookies, tokens or authenticator secrets.

For every update, bump the service-worker cache version in `public/admin/sw.js` when changing shell files. The app offers an update prompt; users should finish unsaved notes before activating it. Re-run tests and deployment verification.

## 6. Onboard the actual iPhone

1. Update to a supported iOS release; Web Push requires iOS 16.4 or later.
2. Open the **production** `/admin/` URL in Safari.
3. Sign in; tap Share → Add to Home Screen. Leave “Open as Web App” on if shown.
4. Open the new Rojas Admin icon. Sign in there if needed; Safari and the installed app may use separate storage.
5. Visit Settings → Enable notifications. Accept the native prompt.
6. Tap Send test, lock the phone and verify a visible notification.
7. Tap it; confirm the correct app opens. Submit an actual test enquiry to verify a deep link to that enquiry, not just the app home page.
8. Test while the app is closed; check Focus, Lock Screen previews and notification settings.
9. Set a near-term follow-up and confirm a reminder after the scheduled worker runs.
10. Confirm the badge updates, and that denying permission gives useful guidance rather than fake success.

No code can bypass permission denial, Focus settings, lost connectivity or iOS installation steps. Provider acceptance is not a read receipt. There is **no independent email fallback** until you supply an email setup; consider whether that operational risk is acceptable before launch.

## 7. Backups and recovery

Enable managed provider backups/PITR with a written retention policy. Additionally, the scripts provide portable snapshots:

```sh
# Configure the target database secrets in your trusted shell first.
node scripts/backup.js /secure/location/rojas-backup.json

# Restore into a NEW staging database first; requires the original ENCRYPTION_KEY.
CONFIRM_RESTORE=ERASE_AND_RESTORE node scripts/restore.js /secure/location/rojas-backup.json
```

Backups include private enquiries, password hashes, push subscription material and encrypted authenticator secrets. Restrict access, encrypt files before transferring/offsite storage, and back up `ENCRYPTION_KEY` separately. Enquiry export in the app is not a full disaster-recovery backup.

Restore takes a transactional snapshot of supported tables, revokes sessions, disables push subscriptions and cancels old unsent jobs to prevent historical alerts from being resent. Reconnect notification devices afterwards. The automated test suite exercises backup/restore against a fresh local database; also perform a real managed-provider restore drill before launch.

## 8. Owner access recovery (trusted operator only)

If the password is lost, run from a trusted environment with the production database credentials and encryption key loaded:

```sh
NEW_ADMIN_PASSWORD='a-new-unique-long-passphrase' node scripts/reset-access.js
```

If BOTH the authenticator and recovery codes are lost:

```sh
NEW_ADMIN_PASSWORD='a-new-unique-long-passphrase' RESET_MFA=CONFIRM node scripts/reset-access.js
```

This revokes every session and disables push devices. Sign in, re-enable two-step verification, save fresh recovery codes and reconnect notifications. There is no public reset endpoint and no email-based recovery yet.

## 9. Ongoing operations

- Monitor `/api/health` and scheduler execution externally. Investigate failed jobs and stale heartbeats promptly.
- Set usage/billing alerts on hosting and database providers.
- Review rate limits, provider firewall logs and spam volume; add a server-validated CAPTCHA if abuse warrants it.
- Rotate database access tokens with a controlled rollout; do not casually rotate the encryption/VAPID keys.
- Review active sessions/devices after phone replacement or suspected compromise.
- Re-run `npm test` and `npm audit --omit=dev` before every release.
- Set and document data-retention/deletion rules, visitor privacy disclosures, processor agreements and handling of mentoring information about children.
- Keep iOS, dependencies and provider configurations current. Conduct an independent security review before material production use.
