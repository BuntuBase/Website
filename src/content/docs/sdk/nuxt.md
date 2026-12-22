---
title: "Nuxt"
description: "Use BuntuBase with Nuxt 3 and 4: a server helper, a session middleware and a browser plugin."
---

Nuxt 3 and 4 (Nitro with h3). A server helper makes the client for an event; a server middleware refreshes the session and puts the user on the event; API routes use the helper. useFetch forwards the visitor’s cookies when it calls your API during server rendering.

```sh title=".env"
NUXT_PUBLIC_BUNTUBASE_URL=https://api.example.com
NUXT_PUBLIC_BUNTUBASE_KEY=YOUR_ANON_KEY
```

```ts title="nuxt.config.ts"
export default defineNuxtConfig({
  runtimeConfig: { public: { buntubaseUrl: '', buntubaseKey: '' } }, // filled from .env
})
```

```ts title="server/utils/buntubase.ts"
import { createServerClient } from '@buntubase/sdk/ssr'
import { parseCookies, setCookie, setResponseHeader, type H3Event } from 'h3'

// Auto-imported in server/. Make one per request.
export function serverClient(event: H3Event) {
  const config = useRuntimeConfig(event)

  return createServerClient(config.public.buntubaseUrl as string, config.public.buntubaseKey as string, {
    cookies: {
      getAll: () => Object.entries(parseCookies(event)).map(([name, value]) => ({ name, value })),
      setAll: (cookiesToSet, headers) => {
        for (const { name, value, options } of cookiesToSet) setCookie(event, name, value, options)
        for (const [name, value] of Object.entries(headers)) setResponseHeader(event, name, value)
      },
    },
  })
}
```

```ts title="server/middleware/session.ts"
// Runs before every request: refreshes a token about to expire and
// puts the user on the event for the routes below.
export default defineEventHandler(async (event) => {
  if (event.path.startsWith('/_nuxt') || event.path.startsWith('/__nuxt')) return

  const { data: user } = await serverClient(event).auth.getUser()
  event.context.user = user
})
```

```ts title="server/api/todos.get.ts"
export default defineEventHandler(async (event) => {
  if (!event.context.user) throw createError({ statusCode: 401, statusMessage: 'Sign in first' })

  // Row level security sees this user.
  const { data, error } = await serverClient(event).from('todos').select('id,title').order('id')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  return data
})
```

```ts title="plugins/buntubase.client.ts"
import { createBrowserClient } from '@buntubase/sdk/ssr'

// $bb in the browser, with the session the server put in the cookie.
export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  return { provide: { bb: createBrowserClient(config.public.buntubaseUrl as string, config.public.buntubaseKey as string) } }
})
```
