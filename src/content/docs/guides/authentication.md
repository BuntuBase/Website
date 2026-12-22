---
title: "Authentication"
description: "How your app's users sign up and sign in: methods, sessions, email, policies, and where each is configured in the dashboard."
---

Authentication in BuntuBase is about **end users**: the people who use the app you build. Each project has its own users, sign in methods and policies, all under **Authentication** in the dashboard. Dashboard accounts are separate; see [Organizations](/docs/guides/organizations/).

## Sign in methods

| Method | Default | Configure under |
|---|---|---|
| Email and password | On | Sign In / Providers |
| Magic link and email code | Off | Sign In / Providers, the Email sheet |
| Anonymous sign in | Off | Sign In / Providers |
| Social providers and custom OAuth 2.0 or OpenID Connect issuers | Off | Sign In / Providers, see [social sign in](/docs/guides/social-login/) |
| Passkeys (WebAuthn) | Off | Passkeys, see [multi-factor and passkeys](/docs/guides/mfa-passkeys/) |
| Third-party auth: accept tokens from another identity service through its JWKS | Off | Sign In / Providers, the Third-party tab |

Multi-factor with TOTP or a webhook is configured under **Multi-Factor**. See [multi-factor and passkeys](/docs/guides/mfa-passkeys/).

## Sessions and tokens

A successful sign in returns a session: an access token, a rotating refresh token and the user.

- The access token is a JWT signed with the project's own key, never a key shared between projects, so it is useless on other projects and on the platform API. It carries `sub` (the user id), `iss: "buntubase"`, `aud: "authenticated"`, `role`, `ref`, `email`, `sid` (the session) and `iat`/`exp`. Sessions that went through multi-factor also carry `aal` and `amr`.
- A refresh token works once. Refreshing returns a new pair. Reusing a spent token revokes the whole token family, which catches stolen tokens. The SDK refreshes before expiry and shares one refresh between concurrent calls.
- Under **JWT Signing Keys** you can create a new key, rotate to it, and revoke the old one without signing anyone out until you choose to. Keys can be ES256 (with a public JWKS at `/v1/projects/{ref}/auth/.well-known/jwks.json`) or HS256. API keys are not JWTs, so rotating signing keys does not affect them.
- **Sessions** settings cover lifetime and single-session rules. **Rate Limits** cover sign in, verification and email volume per project.

You can read the claims in policies: `auth.jwt()->>'aal'` tells you whether the session went through a second factor.

## Email confirmation and recovery

Password reset and email confirmation use one-time codes: 32 random bytes in hex, of which only the SHA-256 is stored. A reset code lasts one hour, a confirmation code 24 hours, and a user gets at most one email of a kind per minute.

Turn on `require_email_confirmation` (Authentication settings) to make signup send a confirmation and withhold the session until the address is confirmed. Without it, mail is only sent on request: password recovery, or a resent confirmation.

The email carries the code and, when allowed, a link to your app: `<redirect>?token=<code>&type=recovery`. Your app then calls the reset or confirm route with the code, because those routes need the API key and a link cannot send one.

### Allowed redirect URLs

A `redirect_to` must start with the project's **Site URL** or match one of the **Redirect URLs**, which may hold wildcards: `*` matches within one host label or path segment, and `**` matches anything. `https://*.app.example.com` allows `https://pr-1.app.example.com`. The last two host labels stay literal, and the Site URL takes no wildcards. Anything else is a `400`. Set both under **Authentication > URL Configuration**.

### Email templates and SMTP

Under **Authentication > Emails** you edit each email's subject and HTML. Templates support these variables: `{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .Email }}`, `{{ .NewEmail }}`, `{{ .SiteURL }}`, `{{ .ProjectName }}` and `{{ .Provider }}`. `{{ if .Name }}...{{ end }}` shows a block only when the variable has a value. You can also turn on security notifications (password changed, email changed, sign in method linked; off by default) and give the project its own SMTP server. Without one, the project's emails use the platform's `MAIL_MAILER`. See [configuration](/docs/self-hosting/configuration/#email-smtp).

## Attack protection

Under **Attack Protection** a project can require a captcha, hCaptcha or Cloudflare Turnstile, on signup, login, recover and resend. The client sends the widget token as `captcha_token`. A missing or rejected token is a `400`.

Failed guesses are limited as well: a wrong email code is allowed five times an hour per user before every outstanding token for that user dies.

## Managing users

**Authentication > Users** lists users, lets you invite one by email, create one, ban or delete one, and see their identities, factors and sessions. The same operations exist in the [admin users API](/docs/api/auth/#admin-users) and in `bb.admin` in the SDK, with a Private key.

## Anonymous users

With anonymous sign in on, `signInAnonymously()` creates a user with no email and a token that has `is_anonymous` set. Policies can treat those users differently. A guest becomes permanent by setting an email and password, or by linking a provider. Anonymous sign ins have their own rate limit, 30 per hour per IP by default.

## Customizing the flow

[Auth hooks](/docs/guides/auth-hooks/) let a Postgres function or an HTTP endpoint add claims to access tokens, veto sign ups, deliver emails your own way, and judge password and MFA attempts.
