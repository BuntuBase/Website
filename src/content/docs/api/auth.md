---
title: "Project auth API"
description: "Sign up, sign in, refresh, recover and confirm end users, plus captcha, OAuth, passkeys and the admin users API."
short: "Project auth"
---

These routes are for the people who use **your app**. They need the project's `apikey` header; routes marked "user" also need `Authorization: Bearer <end user access token>`. For the concepts behind them, see the [authentication guide](/docs/guides/authentication/).

## Email and password

Signup/login/refresh are throttled at 30/min per client IP. Routes marked
"user" also need `Authorization: Bearer <end-user access_token>`.

| Method | Path | Auth | Result |
|---|---|---|---|
| POST | `/project/auth/signup` | key | `{email, password, data?}` → `201` Session. `403` if the project disabled signup, `409` email taken |
| POST | `/project/auth/login` | key | `{email, password}` → `200` Session. `401` bad credentials, `403` banned |
| POST | `/project/auth/refresh` | key | `{refresh_token}` → `200` new Session. Reuse revokes the family |
| POST | `/project/auth/logout` | user | `204`. `?scope=global` ends every session of the user |
| POST | `/project/auth/recover` | key | `{email, redirect_to?}` → `204` always. Emails a password reset code to that user, if there is one |
| POST | `/project/auth/reset` | key | `{token, password}` → `204`. `400` bad/expired/used token. Sets the password, ends every session, and counts as confirming the address |
| POST | `/project/auth/resend` | key | `{email, redirect_to?}` → `204` always. Emails a new confirmation code to an unconfirmed user |
| POST | `/project/auth/confirm` | key | `{token}` → `204`. `400` bad/expired/used token |
| GET | `/project/auth/user` | user | the user |
| PATCH | `/project/auth/user` | user | `{email?, password?, data?}`; `data` replaces `user_metadata`; a new password ends other sessions |

Session: `{access_token, token_type: "bearer", expires_in, expires_at, refresh_token, user}`.

**Email templates and SMTP.** Under Authentication > Emails the dashboard edits
each email's subject and HTML (variables `{{ .ConfirmationURL }}`, `{{ .Token }}`,
`{{ .Email }}`, `{{ .NewEmail }}`, `{{ .SiteURL }}`, `{{ .ProjectName }}`,
`{{ .Provider }}`; `{{ if .Name }}…{{ end }}` shows a block only when the
variable has a value), turns on the security notifications (password changed,
email changed, sign-in method linked; off by default) and sets a custom SMTP
server for the project. With custom SMTP on, the project's auth emails use that
server and sender; otherwise the platform's `MAIL_MAILER`. The password is
encrypted at rest.

**Email.** Codes are one-time, 32 random bytes in hex, and only their SHA-256
is stored; a reset code lasts `PROJECT_RECOVERY_TTL` (1 h), a confirmation
code `PROJECT_CONFIRM_TTL` (24 h), and the same user gets at most one email of
a kind per `PROJECT_AUTH_MAIL_INTERVAL` (60 s). Mail goes through the
framework's `MAIL_MAILER`; the default `log` only writes it to the log. The
email carries the code and, if the project allows it, a link
`<redirect>?token=<code>&type=recovery|signup` to the app, which then calls
`/reset` or `/confirm` with the code (those routes need the API key, so the
link can't hit them directly). A `redirect_to` must start with
`settings.auth.site_url` or one of `settings.auth.redirect_urls` (checked at
a path/query boundary; `redirect_urls` entries (up to 100) may hold wildcards:
`*` matches within one host label or path segment, `**` anything, so
`https://*.app.example.com` allows `https://pr-1.app.example.com`; the last two
host labels stay literal, and `site_url` takes none), else `400`; omitted, `site_url` is used, and with
neither configured the email has only the code. A failed send is logged and
the request still answers `204`, so the answer never says whether an
address has an account (timing may still differ).

With `settings.auth.require_email_confirmation = true`, signup sends a
confirmation and answers `201 {user, confirmation_sent: true}` with **no
session**, and login and refresh are `403` until the address is confirmed.
Changing the address in `PATCH /auth/user` clears the confirmation and mails a
new code to the new address. Without that setting, mail is only sent on
request (`recover`, `resend`).

Project settings that affect auth are set by an org admin with
`PATCH /platform/projects/{ref}`:
`{"settings": {"auth": {"disable_signup": false, "require_email_confirmation": true, "site_url": "https://app.example.com", "redirect_urls": ["https://app.example.com/cb"]}}}`.
Only the keys sent change and `null` removes one; unknown keys or bad values
are `422`.

The access token is HS256, signed with the project's own secret:
`{sub: user id, iss: "buntubase", aud: "authenticated", role, ref, email, sid, iat, exp}`.

## Captcha

When a project turns on Captcha (dashboard: Authentication > Attack Protection, hCaptcha or Cloudflare Turnstile), `POST /auth/signup`, `/auth/login`, `/auth/recover` and `/auth/resend` need the widget token as `captcha_token` (or `gotrue_meta_security.captcha_token`, the GoTrue spelling). A missing or rejected token answers `400`. The OAuth sign-in page shows the widget and sends the token for you.

## OAuth and OpenID Connect sign in

Any OAuth 2.0 authorization-code provider (Google, GitHub, an OIDC issuer).
Providers are set per project by the `service_role`; PKCE `S256` is always used.
Register `{APP_URL}/v1/auth/callback` as the redirect URI at the provider.

| Method | Path | Body / result |
|---|---|---|
| PUT | `/admin/oauth/{provider}` (service role) | `{client_id, client_secret, authorize_url, token_url, userinfo_url, scopes?, enabled?}`. Creates or updates; an update sends only what changes. The secret is encrypted and never returned. URLs must be `https` and not `localhost`, a private/loopback/link-local IP, or a bare/`.internal`/`.local` host (`422`). Name: `[a-z][a-z0-9_-]{0,31}` |
| GET | `/admin/oauth` (service role) | Providers, without secrets |
| DELETE | `/admin/oauth/{provider}` (service role) | `204` |
| GET | `/auth/oauth` | `{providers: [names]}` that are enabled |
| POST | `/auth/oauth/{provider}/start` | `{redirect_to}` (must be an allowed redirect URL) -> `{url}`. Send the person there. State lives 10 min (`PROJECT_OAUTH_STATE_TTL`) |
| GET | `/v1/auth/callback?code&state` | **No apikey.** Provider returns here. `302` to `redirect_to?token=...&type=oauth`, or `?error=...&type=oauth` |
| POST | `/auth/oauth/exchange` | `{token}` -> a session, like login. The token is one-time, 120 s (`PROJECT_OAUTH_CODE_TTL`) |

Error codes in the redirect: `access_denied`, `provider_error`, `missing_code`,
`provider_disabled`, `token_exchange_failed`, `userinfo_failed`, `no_email`,
`email_unverified`, `signup_disabled`, `banned`, `server_error`.

Who the person is: the provider's `sub` (or `id`) from the userinfo endpoint.
A known identity signs in to its user. Otherwise an existing user with the same
email is linked only if the provider says `email_verified: true`; a new user is
created (random password, `email_confirmed_at` set when verified). Projects with
`require_email_confirmation` refuse unverified provider emails.

Limits, honestly: the userinfo endpoint is trusted over TLS and ID tokens are
not parsed or verified. The URL checks catch literal private addresses and
obvious internal names only; a public hostname that *resolves* to a private IP
is not blocked, so only trusted people should hold the service role key.
Redirects are not followed on provider calls.

## Passkeys

Off by default; turn them on in Authentication > Passkeys (`settings.passkeys`: `enabled`, `rp_id`, `rp_name`, `origins`). The relying party ID defaults to the host of the Site URL, and the pages allowed to ask are the origins of the Site URL and redirect URLs plus `origins`. A page must be on `rp_id` or a subdomain of it. Passkeys need user verification (PIN, fingerprint or face) and are discoverable. Algorithms: ES256, EdDSA, RS256. A user has up to 10. Each ceremony takes a one-time challenge that lasts 5 minutes.

Options come back as `{challenge_id, options}`; `options` is the JSON for `navigator.credentials.create/get` with base64url strings. Send the browser's result back as `credential`: `{id, response: {clientDataJSON, attestationObject, transports?}}` to register, `{id, response: {clientDataJSON, authenticatorData, signature}}` to sign in, all base64url.

| Method | Path | Body / result |
|---|---|---|
| POST | `/auth/passkeys/register/options` (user) | -> `{challenge_id, options}` for `create()` |
| POST | `/auth/passkeys/register/verify` (user) | `{challenge_id, credential, name?}` -> `201` passkey. `422` for a wrong origin, RP ID or missing verification |
| POST | `/auth/passkeys/login/options` | `{email?}` -> `{challenge_id, options}` for `get()`. Without an email the browser offers its own passkeys |
| POST | `/auth/passkeys/login/verify` | `{challenge_id, credential}` -> a session, like login. `401` for an unknown passkey, bad signature, wrong origin or a counter that went backwards |
| GET | `/auth/passkeys` (user) | The user's passkeys: `id, name, transports, backed_up, created_at, last_used_at` |
| PATCH | `/auth/passkeys/{id}` (user) | `{name}` |
| DELETE | `/auth/passkeys/{id}` (user) | `204` |
| GET | `/admin/users/{id}/passkeys` (service role) | The same list for any user |
| DELETE | `/admin/users/{id}/passkeys/{passkey}` (service role) | `204` |

The OAuth sign-in page shows "Sign in with a passkey" when passkeys are on and this server's host fits the RP ID.

## Admin users

Needs the `service_role` key, else `403`.

| Method | Path | Body / result |
|---|---|---|
| GET | `/project/admin/users` | paginated (50, `?page=`) |
| POST | `/project/admin/users` | `{email, password, user_metadata?, app_metadata?, email_confirm?}` → `201` |
| GET | `/project/admin/users/{id}` | user or `404` |
| PATCH | `/project/admin/users/{id}` | `{email?, password?, user_metadata?, app_metadata?, email_confirm?, banned_until?}`; banning or a new password ends all sessions |
| DELETE | `/project/admin/users/{id}` | `204` |
