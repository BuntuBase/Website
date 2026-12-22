---
title: "Remix and React Router"
description: "Use BuntuBase with Remix and React Router: a client per loader or action, and the headers that carry the cookies."
---

There is no middleware to refresh in, so each loader and action makes a client and returns the headers it fills: they carry the Set-Cookie lines. cookiesFromHeaders connects the two.

```sh title=".env"
BUNTUBASE_URL=https://api.example.com
BUNTUBASE_KEY=YOUR_ANON_KEY
```

```ts title="app/buntubase.server.ts"
import { cookiesFromHeaders, createServerClient } from '@buntubase/sdk/ssr'

// One per request. Return `headers` with your response: they carry the cookies.
export function createClient(request: Request) {
  const headers = new Headers()

  const bb = createServerClient(process.env.BUNTUBASE_URL!, process.env.BUNTUBASE_KEY!, {
    cookies: cookiesFromHeaders(request.headers, headers),
  })

  return { bb, headers }
}
```

```ts title="app/routes/dashboard.tsx"
import { data, redirect } from 'react-router'
import { createClient } from '~/buntubase.server'
import type { ActionFunctionArgs, LoaderFunctionArgs } from 'react-router'

export async function loader({ request }: LoaderFunctionArgs) {
  const { bb, headers } = createClient(request)

  // Refreshes a token about to expire (the new cookie is in `headers`).
  const { data: user } = await bb.auth.getUser()
  if (!user) throw redirect('/login', { headers })

  const { data: todos } = await bb.from('todos').select('id,title').order('id')
  return data({ user, todos }, { headers })
}

export async function action({ request }: ActionFunctionArgs) {
  const { bb, headers } = createClient(request)
  const form = await request.formData()

  const { error } = await bb.auth.signInWithPassword({
    email: String(form.get('email')),
    password: String(form.get('password')),
  })
  if (error) return data({ message: error.message }, { status: 400, headers })

  return redirect('/dashboard', { headers })
}
```
