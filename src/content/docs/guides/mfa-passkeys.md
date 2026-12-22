---
title: "Multi-factor and passkeys"
description: "Add a second factor with an authenticator app or a webhook, and let users sign in with passkeys."
---

## Multi-factor

Turn it on under **Authentication > Multi-Factor**. A project can offer two kinds of factor:

- **TOTP**: an authenticator app. The setting can be enabled, verify only (existing factors keep working, no new ones), or disabled.
- **Webhook**: BuntuBase calls your URL with a one-time code, and you deliver it over any channel you like, such as SMS or WhatsApp. The request is a signed JSON `POST` with the header `X-BuntuBase-Signature: t=<time>,v1=<hmac_sha256 of "t.body">`. The signing secret is shown on the page, and a **Test** button sends a sample call. The factor stores a free-form `destination` that is passed to your webhook.

Users can have up to 10 factors by default. A challenge can be resent at most once a minute, five wrong codes end a challenge, and ten wrong codes in 15 minutes lock the factor for a while.

### In your app

```ts
const { data: factor } = await bb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Phone' })
// show factor.totp.qr_code (SVG) or factor.totp.uri, then:
await bb.auth.mfa.challengeAndVerify({ factorId: factor.id, code: '123456' })
```

### Enforcing it

Signing in with a password gives an `aal1` session; verifying a factor gives a new `aal2` session. BuntuBase does not force the second step by itself. Check the level in your app, or enforce it in the database with the JWT claim:

```sql
create policy sensitive on payments
  using (auth.jwt() ->> 'aal' = 'aal2');
```

The **limit AAL1** setting is a stricter switch: a user who has a verified factor but stays at `aal1` for more than 15 minutes is refused. The SDK has the complete flow, see [SDK auth](/docs/sdk/auth/#multi-factor-totp-and-webhook). Notification emails for enrolling and removing a factor are available and off by default.

## Passkeys

Passkeys are WebAuthn credentials. They are off by default; turn them on under **Authentication > Passkeys**.

- The **relying party ID** defaults to the host of the Site URL. The pages allowed to ask are the origins of the Site URL and the redirect URLs, plus any extra `origins` you list. A page must be on the RP ID or a subdomain of it.
- Passkeys require user verification (PIN, fingerprint or face) and are discoverable. Algorithms: ES256, EdDSA and RS256. A user can have up to 10.
- Each ceremony takes a one-time challenge that lasts five minutes.

```ts
await bb.auth.passkeys.register({ name: 'MacBook' }) // while signed in
await bb.auth.passkeys.signIn()                       // or { email } to narrow the choice
```

The hosted OAuth sign-in page shows "Sign in with a passkey" when passkeys are on and the server's host fits the RP ID. The passkey calls are in the SDK; the HTTP routes are in the [auth API](/docs/api/auth/#passkeys).
