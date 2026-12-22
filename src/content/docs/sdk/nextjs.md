---
title: "Next.js"
description: "Use BuntuBase with the Next.js App Router: a server client, a browser client and middleware that refreshes the session."
---

Next.js 15 or newer (cookies() is async). Three files: a server client for Server Components, Route Handlers and Server Actions, a browser client for Client Components, and middleware that refreshes the session. Next.js 16 calls the middleware file proxy.ts.

```sh title=".env.local"
NEXT_PUBLIC_BUNTUBASE_URL=https://api.example.com
NEXT_PUBLIC_BUNTUBASE_KEY=YOUR_ANON_KEY
```

```ts title="lib/buntubase/server.ts"
import { createServerClient } from '@buntubase/sdk/ssr'
import { cookies } from 'next/headers'

// For Server Components, Route Handlers and Server Actions. Make one per request.
export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(process.env.NEXT_PUBLIC_BUNTUBASE_URL!, process.env.NEXT_PUBLIC_BUNTUBASE_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (cookiesToSet) => {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options)
        } catch {
          // A Server Component cannot set cookies. The middleware
          // keeps the session fresh, so this is safe to ignore.
        }
      },
    },
  })
}
```

```ts title="lib/buntubase/client.ts"
import { createBrowserClient } from '@buntubase/sdk/ssr'

// For Client Components. It reads the same cookie the server does.
export function createClient() {
  return createBrowserClient(process.env.NEXT_PUBLIC_BUNTUBASE_URL!, process.env.NEXT_PUBLIC_BUNTUBASE_KEY!)
}
```

```ts title="middleware.ts"
import { createServerClient } from '@buntubase/sdk/ssr'
import { NextResponse, type NextRequest } from 'next/server'

// Next.js 16 calls this file proxy.ts and the function proxy. The body is the same.
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const bb = createServerClient(process.env.NEXT_PUBLIC_BUNTUBASE_URL!, process.env.NEXT_PUBLIC_BUNTUBASE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet, headers) => {
        // Server Components read the request, the browser gets the response.
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value)
        response = NextResponse.next({ request })
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options)
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value)
      },
    },
  })

  // Refreshes a token that is about to expire. getUser() asks BuntuBase,
  // so a cookie someone made up is not a user.
  const { data: user } = await bb.auth.getUser()

  if (!user && !request.nextUrl.pathname.startsWith('/login') && !request.nextUrl.pathname.startsWith('/auth')) {
    const redirect = NextResponse.redirect(new URL('/login', request.url))
    // Keep the cookies the session change above wrote.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie)
    return redirect
  }

  return response
}

export const config = {
  // Everything but static files.
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
```

```ts title="app/private/page.tsx"
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/buntubase/server'

export default async function PrivatePage() {
  const bb = await createClient()

  const { data: user } = await bb.auth.getUser()
  if (!user) redirect('/login')

  // Row level security sees this user.
  const { data: todos } = await bb.from('todos').select('id,title').order('id')

  return (
    <ul>
      {todos?.map((todo) => (
        <li key={String(todo.id)}>{String(todo.title)}</li>
      ))}
    </ul>
  )
}
```

```ts title="app/login/actions.ts"
'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/buntubase/server'

export async function login(formData: FormData) {
  const bb = await createClient()

  const { error } = await bb.auth.signInWithPassword({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect('/login?error=' + encodeURIComponent(error.message))

  redirect('/private') // the session cookie is already on the response
}

export async function logout() {
  const bb = await createClient()
  await bb.auth.signOut()
  redirect('/login')
}
```

```ts title="A Client Component"
'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/buntubase/client'

export function SignInButton() {
  const router = useRouter()

  async function signIn(email: string, password: string) {
    const bb = createClient()
    const { error } = await bb.auth.signInWithPassword({ email, password })
    if (!error) router.refresh() // Server Components read the new cookie
  }

  async function signInWithGithub() {
    const bb = createClient()
    const { data } = await bb.auth.signInWithOAuth('github', { redirectTo: location.origin + '/auth/callback' })
    if (data) location.href = data.url
  }

  return (
    <>
      <button onClick={() => signIn('ann@example.com', 'secret')}>Sign in</button>
      <button onClick={signInWithGithub}>Sign in with GitHub</button>
    </>
  )
}
```

```ts title="app/auth/callback/route.ts"
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/buntubase/server'

// Allow this URL under Authentication > URL Configuration, and use it as
// redirectTo for signInWithOAuth and signInWithOtp.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl
  const token = searchParams.get('token')
  const type = searchParams.get('type')

  if (token) {
    const bb = await createClient()
    const { error } =
      type === 'magiclink' ? await bb.auth.verifyOtp({ type: 'magiclink', token }) : await bb.auth.exchangeOAuthToken(token)
    if (!error) return NextResponse.redirect(new URL('/private', origin))
  }
  return NextResponse.redirect(new URL('/login?error=auth', origin))
}
```
