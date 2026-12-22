---
title: "SvelteKit"
description: "Use BuntuBase with SvelteKit: a handle hook that makes a client per request and refreshes the session."
---

The hook makes a client for every request and keeps it on event.locals, so load functions and form actions share it. Refreshing there, before any load function runs, keeps the refresh token from being used twice.

```sh title=".env"
PUBLIC_BUNTUBASE_URL=https://api.example.com
PUBLIC_BUNTUBASE_KEY=YOUR_ANON_KEY
```

```ts title="src/hooks.server.ts"
import { PUBLIC_BUNTUBASE_KEY, PUBLIC_BUNTUBASE_URL } from '$env/static/public'
import { createServerClient } from '@buntubase/sdk/ssr'
import type { Handle } from '@sveltejs/kit/hooks' // SvelteKit 2: from '@sveltejs/kit'

export const handle: Handle = async ({ event, resolve }) => {
  event.locals.bb = createServerClient(PUBLIC_BUNTUBASE_URL, PUBLIC_BUNTUBASE_KEY, {
    cookies: {
      getAll: () => event.cookies.getAll(),
      setAll: (cookiesToSet) => {
        // SvelteKit 2 wants a path on every cookie.
        for (const { name, value, options } of cookiesToSet) event.cookies.set(name, value, { path: '/', ...options })
      },
    },
  })

  // Refreshes a token about to expire, and asks BuntuBase who it is, so a made up cookie is no user.
  // Do it here, before any load function runs: a refresh token works once.
  const { data: user } = await event.locals.bb.auth.getUser()
  event.locals.user = user

  return resolve(event)
}
```

```ts title="src/app.d.ts"
import type { BuntuBaseClient, User } from '@buntubase/sdk'

declare global {
  namespace App {
    interface Locals {
      bb: BuntuBaseClient
      user: User | null
    }
  }
}

export {}
```

```ts title="src/routes/+layout.server.ts"
import type { LayoutServerLoad } from './$types'

// What the browser may know about the user.
export const load: LayoutServerLoad = async ({ locals }) => {
  return { user: locals.user }
}
```

```ts title="src/routes/login/+page.server.ts"
import { fail, redirect } from '@sveltejs/kit'
import type { Actions } from './$types'

export const actions: Actions = {
  default: async ({ request, locals }) => {
    const form = await request.formData()
    const { error } = await locals.bb.auth.signInWithPassword({
      email: String(form.get('email')),
      password: String(form.get('password')),
    })
    if (error) return fail(400, { message: error.message })

    redirect(303, '/') // the session cookie is already on the response
  },
}
```

```ts title="src/lib/buntubase.ts"
import { PUBLIC_BUNTUBASE_KEY, PUBLIC_BUNTUBASE_URL } from '$env/static/public'
import { createBrowserClient } from '@buntubase/sdk/ssr'

// For code that runs in the browser: realtime, storage uploads, sign out.
export const bb = createBrowserClient(PUBLIC_BUNTUBASE_URL, PUBLIC_BUNTUBASE_KEY)
```
