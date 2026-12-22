---
title: "Auth"
description: "Sign up and sign in your app's users from the SDK: passwords, magic links, anonymous sessions, multi-factor, passkeys and social providers."
---

`bb.auth` manages your app's users. These are the people who sign in to the app you build; they are separate from the accounts of people who use the BuntuBase dashboard. For what each method needs on the server side, see the [authentication guide](/docs/guides/authentication/).

## Sign up and sign in

```ts
await bb.auth.signUp({ email, password })
await bb.auth.signInWithPassword({ email, password })
const { data: user } = await bb.auth.getUser()
bb.auth.onAuthStateChange((event, session) => {})
await bb.auth.signOut({ scope: 'global' })
```

`signOut({ scope: 'global' })` ends every session of the user, not just this one. Also available: `updateUser`, `resetPasswordForEmail`, `resetPassword`, `resendConfirmation` and `confirmEmail`.

## Sessions

By default the session lives in memory and is gone on reload. To keep it, pass a `sessionStorage`:

```ts
import { createClient, webStorage } from '@buntubase/sdk'

const bb = createClient(url, key, { sessionStorage: webStorage(localStorage) })
```

An app that renders on a server keeps the session in cookies instead; see [server-side rendering](/docs/sdk/ssr/).

The client refreshes the access token 60 seconds before it expires. A refresh token works once, so concurrent calls share a single refresh.


## Social sign in

Pick a provider that is enabled for the project, send the person to the URL, and exchange the token you get back.

```ts
const { data: providers } = await bb.auth.listOAuthProviders()

const { data } = await bb.auth.signInWithOAuth('github', { redirectTo: location.origin + '/auth/callback' })
if (data) location.href = data.url

// On the callback page, with the `token` from the redirect:
await bb.auth.exchangeOAuthToken(token)
```

The `redirectTo` address must be allowed under **Authentication > URL Configuration**. See [social and OAuth sign in](/docs/guides/social-login/) for the flow.

## Anonymous sessions and linking

```ts
await bb.auth.signInAnonymously()                           // the project turns this on first

// Later, make the guest permanent:
await bb.auth.updateUser({ email: 'ann@example.com' })      // then set a password
await bb.auth.linkIdentity('github', { redirectTo })        // or link a provider

const { data: identities } = await bb.auth.getUserIdentities()
await bb.auth.unlinkIdentity(identities[0].id)              // never the only way to sign in
```

## Magic link and email code

```ts
await bb.auth.signInWithOtp({ email, redirectTo: 'https://app.example.com/welcome' })
// The email carries a link and a code. With the code:
await bb.auth.verifyOtp({ type: 'email', email, token: '123456' })
// With the `token` from the link:
await bb.auth.verifyOtp({ type: 'magiclink', token })
```

The project turns this on under Sign In / Providers.

## Multi-factor (TOTP and webhook)

```ts
const { data: factor } = await bb.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Phone' })
// show factor.totp.qr_code (SVG) or factor.totp.uri, then:
await bb.auth.mfa.challengeAndVerify({ factorId: factor.id, code: '123456' })

// Later, after password sign in (aal1):
const { data: level } = await bb.auth.mfa.getAuthenticatorAssuranceLevel()
if (level.current_level === 'aal1' && level.next_level === 'aal2') {
  const { data: factors } = await bb.auth.mfa.listFactors()
  const { data: challenge } = await bb.auth.mfa.challenge(factors[0].id)
  await bb.auth.mfa.verify({ factorId: factors[0].id, challengeId: challenge.id, code })
}
await bb.auth.mfa.unenroll(factorId)
```

`verify` returns a new `aal2` session and the client keeps it. Sign in does
not ask for the second step by itself: check the level (or use RLS on
`auth.jwt()->>'aal'`). A `webhook` factor takes `phone` (any destination
your webhook understands) and sends its code on `challenge`.

## Passkeys (browser only)

```ts
await bb.auth.passkeys.signIn()                  // or { email } to narrow the choice
await bb.auth.passkeys.register({ name: 'MacBook' }) // signed in
await bb.auth.passkeys.list()
await bb.auth.passkeys.rename(id, 'Work laptop')
await bb.auth.passkeys.delete(id)
```

The project enables passkeys and sets the RP ID and origins. Without
WebAuthn in the runtime these calls answer an error instead of throwing.
