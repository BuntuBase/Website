---
title: "Server-side rendering"
description: "Keep the session in cookies so a server-rendered app and the browser share it. Works with Next.js, Nuxt, SvelteKit, Remix and anything that reads cookies."
short: "Overview"
---

`@buntubase/sdk/ssr` keeps the session in cookies, so a server-rendered app and the browser share it. It works with Next.js, Nuxt, SvelteKit, Remix and React Router, or anything that can read and write cookies. It needs no framework package: you tell it how your framework reads and writes cookies.

```ts
import { createServerClient, createBrowserClient, cookiesFromHeaders } from '@buntubase/sdk/ssr'
```

- `createServerClient(url, key, { cookies: { getAll, setAll } })` is made for **one request**. It reads the session from the request's cookies and calls `setAll(cookies, headers)` when it changes (sign in, sign out, token refresh). Put those cookies, and the `Cache-Control` headers, on the response.
- `createBrowserClient(url, key)` reads and writes the same cookie with `document.cookie`, and is created once per page. On a server (a Client Component rendered there) it has no cookies and so no session.
- `cookiesFromHeaders(request.headers, responseHeaders)` is a ready `cookies` adapter for anything that takes a `Request` and returns a `Response`.
- The session is one cookie, `buntubase-auth-token`, or `buntubase-auth-token.0`, `.1`, ... of about 3 KB each when it is long (a big `user_metadata`). Anything that is not a readable session counts as signed out.

**Refresh in one place.** A refresh token works once. Refresh before the page renders, so that only one request does it: middleware in Next.js, a server hook in SvelteKit, a server middleware in Nuxt, the loader in Remix. A server client with no `setAll` never refreshes (it could not save the new session). BuntuBase accepts a used refresh token again for a few seconds, so parallel requests that race do not sign anyone out.

**Ask who it is.** Anyone can send any cookie. On a server use `auth.getUser()`: it checks the token with BuntuBase and answers an error when it is forged, expired or revoked, and without a cookie it answers `401` without a request. `auth.getSession()` only returns what the cookie says; use it for the token or its expiry, never to decide who someone is.

Framework guides: [Next.js](/docs/sdk/nextjs/), [Nuxt](/docs/sdk/nuxt/), [SvelteKit](/docs/sdk/sveltekit/) and [Remix and React Router](/docs/sdk/remix/).

## Any other server

For anything that reads a Request and returns a Response, cookiesFromHeaders is all you need. Otherwise write the two functions yourself: getAll returns the request’s cookies as { name, value }, and setAll writes each { name, value, options } on the response (options.maxAge 0 removes a cookie) and, if you can, sets the headers it is given.



```ts
import { cookiesFromHeaders, createServerClient } from '@buntubase/sdk/ssr'

// Anything that gets a Request and returns a Response: Cloudflare Workers,
// Hono, Bun, Deno, Astro endpoints, Express with a small adapter.
export default {
  async fetch(request: Request): Promise<Response> {
    const headers = new Headers()
    const bb = createServerClient('https://api.example.com', 'YOUR_ANON_KEY', {
      cookies: cookiesFromHeaders(request.headers, headers), // Set-Cookie lands on `headers`
    })

    const { data: user } = await bb.auth.getUser()

    headers.set('Content-Type', 'application/json')
    return new Response(JSON.stringify({ user }), { headers })
  },
}
```

## Cookie options

The defaults are path /, SameSite=Lax, a 400 day lifetime, and not HttpOnly, so the browser client can read the cookie. The browser client adds Secure on https; on a server set secure: true yourself. Use the same cookieOptions for the server and the browser client. Two apps on one host (localhost in development) need different names.

```ts
import { createServerClient } from '@buntubase/sdk/ssr'

createServerClient('https://api.example.com', 'YOUR_ANON_KEY', {
  cookies, // as in the setup above
  cookieOptions: {
    name: 'my-app-auth', // default: buntubase-auth-token
    secure: true,        // send it over https only
    sameSite: 'lax',     // default
    domain: '.example.com', // share it with subdomains
    maxAge: 60 * 60 * 24 * 30, // seconds, default 400 days
    httpOnly: true,      // server only: the browser client can no longer read it
  },
})
```
