---
title: "Social and OAuth sign in"
description: "Let users sign in with Google, GitHub and other providers, accept tokens from another identity service, or make your project an OAuth server."
---

There are three directions for OAuth in BuntuBase, and they are separate settings:

- **Sign in with a provider**: your users sign in with Google, GitHub, or any OAuth 2.0 or OpenID Connect issuer.
- **Third-party auth**: your app already has users in another identity service, and BuntuBase accepts that service's tokens.
- **BuntuBase as the identity provider**: other apps sign people in with your project as the issuer.

## Sign in with a provider

Presets exist for Apple, Azure, Bitbucket, Discord, Facebook, Figma, GitHub, GitLab, Google, Kakao, KeyCloak, LinkedIn, Notion, Slack, Spotify, Twitch, X and Zoom. Any other OAuth 2.0 authorization-code provider or OpenID Connect issuer works as a custom provider. PKCE `S256` is always used.

### Set a provider up

1. At the provider, create an OAuth application and register `{APP_URL}/v1/auth/callback` as its redirect URI, where `APP_URL` is your instance's address.
2. In the dashboard open **Authentication > Sign In / Providers**, pick the provider, and enter its client ID and secret. The secret is encrypted and never returned.
3. Under **Authentication > URL Configuration**, allow the address your app redirects back to.

A custom provider also needs the authorize, token and userinfo URLs, and optionally scopes. They must be `https` and not point at `localhost`, a private, loopback or link-local address, or a bare, `.internal` or `.local` host.

### The flow in your app

```ts
const { data } = await bb.auth.signInWithOAuth('github', {
  redirectTo: 'https://app.example.com/auth/callback',
})
if (data) location.href = data.url // send the person to the provider
```

The provider returns to BuntuBase, which redirects to your `redirectTo` with a one-time `token` and `type=oauth`. The token lasts 120 seconds. Your callback page exchanges it for a session:

```ts
await bb.auth.exchangeOAuthToken(token)
```

When something goes wrong the redirect carries `?error=<code>&type=oauth`. The codes are `access_denied`, `provider_error`, `missing_code`, `provider_disabled`, `token_exchange_failed`, `userinfo_failed`, `no_email`, `email_unverified`, `signup_disabled`, `banned` and `server_error`.

### Who the person is

The identity is the provider's `sub` (or `id`) from its userinfo endpoint. A known identity signs in to its user. Otherwise an existing user with the same email is linked only if the provider says `email_verified: true`, and a new user is created if there is none. Projects that require email confirmation refuse unverified provider emails.

Signed-in users can link more providers with `linkIdentity` and remove them with `unlinkIdentity`. The only way to sign in cannot be removed.

> **Careful**
>
> BuntuBase trusts the provider's userinfo endpoint over TLS and does not parse or verify ID tokens on this path. The URL checks catch literal private addresses and obvious internal names, but a public hostname that resolves to a private IP is not blocked, so only trusted people should hold the Private key. Redirects are not followed on provider calls.

## Third-party auth

If your users live in Firebase Auth, Clerk, WorkOS, Auth0, Amazon Cognito or any OpenID Connect issuer, add the issuer under **Authentication > Sign In / Providers**, on the **Third-party** tab. BuntuBase reads the issuer's JWKS and accepts its tokens in the REST API, storage, realtime, functions and the MCP server, running the request as the `authenticated` role with the token's claims. You can set an expected audience.

## BuntuBase as an identity provider

Each project can be an OAuth 2.0 and OpenID Connect authorization server. It is **off until you turn it on** under **Authentication > OAuth Server**. Then register apps under **Authentication > OAuth Apps**: each gets a client ID and a secret that is shown once. A public client has no secret and must use PKCE.

| What | Where |
|---|---|
| Issuer | `{origin}/v1/projects/{ref}/oauth` |
| Authorize page | `/oauth/{ref}/authorize`, branded with the project's name and logo |
| Token, revoke, userinfo | `/v1/projects/{ref}/oauth/token`, `/revoke`, `/userinfo` |
| Discovery | `/.well-known/oauth-authorization-server` and `openid-configuration` under the issuer |
| Keys | `/v1/projects/{ref}/oauth/jwks` |
| Dynamic client registration | `/v1/projects/{ref}/oauth/register`, off by default, switched on the OAuth Server page |

PKCE is always `S256`. The scopes `openid`, `email` and `profile` are informative. ID tokens are signed with ES256 using a key of the project. Access tokens are the same end user JWTs the project issues otherwise, so RLS and the REST API work with them.

The same tokens work as the Bearer credential for the project's [MCP server](/docs/guides/mcp/), which lets MCP clients that support OAuth connect without an API key in a config file.
