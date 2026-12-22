---
title: "JavaScript SDK"
description: "@buntubase/sdk is a TypeScript client for a BuntuBase project: auth, typed queries, storage, functions and realtime. ESM, no runtime dependencies."
short: "Overview"
---

`@buntubase/sdk` is the TypeScript client for a BuntuBase project. It is ESM, has no runtime dependencies, and uses `fetch` (and `WebSocket` for realtime), so it runs in browsers and in Node 22 or newer. The package ships its own type declarations.

## Install

```bash
npm install @buntubase/sdk
```

## Create a client

You need your instance's address and an API key. In the dashboard, open **Integrations > API keys** and create a **Public** key (role `anon`) for client code. The address is the `APP_URL` you installed with.

```ts
import { createClient } from '@buntubase/sdk'

const bb = createClient('https://base.example.com', ANON_KEY)
```

The dashboard shows the same snippets for your project under **Integrations > SDKs**, with the address filled in.

## Results and errors

Every call answers `{ data, error }` and never throws for an HTTP error. `error` is a `BuntuBaseError` with `status` (`0` when the request never got an answer) and the server's `body`.

```ts
const { data, error } = await bb.from('todos').select('id,title')
if (error) {
  console.error(error.status, error.message)
  return
}
```

## Which key to use

| Key | Where | What it can do |
|---|---|---|
| Public (`anon`) | Browsers, mobile apps, anywhere a user can read it | Acts as the signed-in user, or as a visitor. Row level security decides what it sees. |
| Private (`service_role`) | Your server, CI, scripts | Skips row level security. Needed for `bb.admin`, bucket management and the [command line](/docs/cli/overview/). |

Never ship a Private key in a browser bundle or a mobile app.

## What is in the client

- [`bb.auth`](/docs/sdk/auth/): sign up, sign in, sessions, magic links, multi-factor, passkeys and social providers.
- [`bb.from()` and `bb.rpc()`](/docs/sdk/data/): the query builder over your tables and functions, and generated types.
- [`bb.storage`](/docs/sdk/storage/): uploads, downloads, signed URLs, image transforms and resumable uploads.
- [`bb.functions`](/docs/sdk/functions/): invoke an Edge Function.
- [`bb.realtime`](/docs/sdk/realtime/): channels with broadcast, presence and database changes.
- [`@buntubase/sdk/ssr`](/docs/sdk/ssr/): keeps the session in cookies for server-rendered apps.

## Admin

`bb.admin` covers users (and their factors and passkeys), OAuth providers, the schema, SQL, the tables on the realtime change feed, and [cron jobs](/docs/guides/cron-jobs/). It needs the Private key, which bypasses row level security. Use it on a server only.

```ts
const admin = createClient('https://base.example.com', SERVICE_ROLE_KEY).admin

await admin.createUser({ email: 'ann@example.com', password: 'a-long-Passw0rd!', email_confirm: true })
await admin.inviteUserByEmail('bo@example.com', { redirectTo: 'https://app.example.com/welcome' })
await admin.addRealtimeTable('todos')

// Jobs on a schedule (five fields, UTC, at most once a minute)
await admin.cron.create({ name: 'nightly-cleanup', schedule: '0 3 * * *', sql: 'delete from sessions where expires_at < now()' })
await admin.cron.create({ name: 'daily-digest', schedule: '30 6 * * 1-5', function: 'send-digest', body: { audience: 'all' } })
await admin.cron.run('nightly-cleanup')
await admin.cron.runs({ job: 'nightly-cleanup', status: 'failed' })
await admin.cron.setActive('daily-digest', false)
```

## Development

The source is TypeScript in `sdks/js` of the BuntuBase repository. `npm test` type-checks and runs the unit tests against a mocked `fetch`; a smoke script runs the whole client against a real server.

The client reads the `public` schema only. The passkey calls are checked in the server's own tests, not in a browser run.
