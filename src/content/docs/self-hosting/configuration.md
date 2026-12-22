---
title: "Configuration"
description: "The settings you will want to change: APP_URL, sign up, email, Google sign in, Turnstile, limits and storage."
---

Set these in `.env.docker`, then run the same `up -d` command again to apply them. The complete list, with comments, is in `.env.example` in the repository; every variable there also works in `.env.docker`.

## The settings you will want

| Variable | What it does |
|---|---|
| `APP_URL` | The public address of the dashboard. Used in links, emails and OAuth redirects. Use `https://` behind a proxy. |
| `PLATFORM_ALLOW_SIGNUP` | Public sign up for the dashboard (default `true`). |
| `MAIL_MAILER` and `MAIL_*` | Email for password resets, invitations and project auth emails. `log` (the default) only writes emails to the log. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Optional "Continue with Google" on the dashboard login. |
| `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` | Optional Cloudflare Turnstile on login, sign up and forgot password. |
| `PROJECT_RATE_LIMIT` | Requests per minute per project (default `600`). |
| `QUOTA_*` | Default per-project limits (requests, storage, function calls). `0` means unlimited. Owners can lower them per organization. |
| `BACKUPS_SCHEDULE` | Default cron (UTC) for scheduled database backups. Each project can set its own. |
| `CRON_*` | [Cron Jobs](/docs/guides/cron-jobs/): `CRON_ENABLED` (default `true`), `CRON_MAX_JOBS` (`50` per project), `CRON_DEFAULT_TIMEOUT` (`60` seconds), `CRON_MAX_TIMEOUT` (`600`), `CRON_MIN_INTERVAL` (`60`, never lower), `CRON_MAX_CONCURRENT` (`16` runs at once per scheduler process), `CRON_PROJECT_CONCURRENT` (`4` per project) and `CRON_RUN_HISTORY` (`100` runs kept per job). |
| `OPS_ADMIN_TOKEN` | Turns on `/metrics` (Prometheus) and the `/v1/admin/*` API. Empty, or shorter than 16 characters, means both answer `403`. Use a long random value; guesses are throttled per client. |
| `SECURITY_HSTS_MAX_AGE` | Seconds for the `Strict-Transport-Security` header (default `31536000`). Browsers only honour it over HTTPS. `0` turns it off. |
| `BUNTUBASE_VERSION` | Release image tag (release compose only). |

## Email (SMTP)

```bash
MAIL_MAILER=smtp
MAIL_HOST=smtp.example.com
MAIL_PORT=587
MAIL_ENCRYPTION=starttls      # none, starttls or tls; default by port: 465 tls, 587 starttls
MAIL_USERNAME=...
MAIL_PASSWORD=...
MAIL_FROM_ADDRESS=no-reply@example.com
```

`MAIL_MAILER` also accepts `resend` (with `RESEND_API_KEY`). Send a test mail from the
running stack:

```bash
docker compose -f docker-compose.release.yml --env-file .env.docker run --rm --no-deps app mail:test you@example.com
```

Backup problems (a failed scheduled backup, point in time recovery that stops archiving, a
failed restore test) are emailed to the owners and administrators of the organization, so mail
should work before you rely on backups.

## Sign in with Google and Turnstile (optional)

Both stay off until their variables are set.

- **Google:** create a *Web application* OAuth client in Google Cloud and add
  `{APP_URL}/auth/google/callback` as an authorized redirect URI. An existing account with the
  same (Google-verified) email is signed in; otherwise an account is created when
  `PLATFORM_ALLOW_SIGNUP` is on or the email has a pending invitation. Two-factor is still asked.
- **Turnstile:** the server verifies every token, and the per-IP rate limit stays on as well.

## Storage and backups

The compose stack runs RustFS and sends project files and backups to it. Nothing to configure.
A project can connect its own S3 bucket later under **Storage > S3** in the dashboard. To use
an external S3 for everything the platform stores, set `STORAGE_DISK=s3` and the `AWS_*`
variables for your provider (see `.env.example`).
