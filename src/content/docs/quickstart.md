---
title: "Quickstart"
description: "Install BuntuBase, create a project and make your first query with the SDK."
---

This takes you from nothing to a table, a signed-in user and a query that row level security protects. You need Docker with Compose v2 and, for the last step, Node.js 22 or newer.

## 1. Start BuntuBase

Get `docker-compose.release.yml` and `.env.docker.example` from the repository, then create your settings file:

```bash
cp .env.docker.example .env.docker
echo "APP_KEY=base64:$(openssl rand -base64 32)"
echo "PLATFORM_JWT_SECRET=$(openssl rand -hex 32)"
```

Paste those two lines into `.env.docker` and keep that file private. Then start the stack:

```bash
docker compose -f docker-compose.release.yml --env-file .env.docker up -d
curl http://localhost:8000/up
```

The second command answers `200` when the app is up. The [install guide](/docs/self-hosting/install/) covers the release image, building from source, HTTPS and what to do when something fails.

## 2. Create an account, an organization and a project

Open `http://localhost:8000/signup` and create your account. Then create an **organization** and a **project** from the dashboard.

A worker creates the project's own Postgres database, which takes a few seconds. The project page shows its progress and becomes usable when the status is active.

## 3. Create a key

Open **Integrations > API keys** and create a **Public** key. This is the key you put in client code. Copy it now: only a hash is stored, so it is shown once.

## 4. Create a table

Open the **SQL Editor** and run:

```sql
create table todos (
  id bigint generated always as identity primary key,
  owner uuid not null default auth.uid(),
  title text not null,
  done bool not null default false
);

alter table todos enable row level security;

create policy own on todos
  using (owner = auth.uid())
  with check (owner = auth.uid());
```

Row level security is on, and the policy lets each signed-in user see and change only their own rows. Without a policy, the API roles see no rows.

## 5. Query it

Install the SDK in your app:

```bash
npm install @buntubase/sdk
```

```ts
import { createClient } from '@buntubase/sdk'

const bb = createClient('http://localhost:8000', 'YOUR_PUBLIC_KEY')

await bb.auth.signUp({ email: 'ann@example.com', password: 'a-long-Passw0rd!' })
await bb.auth.signInWithPassword({ email: 'ann@example.com', password: 'a-long-Passw0rd!' })

await bb.from('todos').insert({ title: 'Buy milk' })

const { data, error } = await bb.from('todos').select('id,title').eq('done', false)
console.log(data, error)
```

Sign up as a second user and the first user's row does not appear in that user's results. That is the policy at work.

## The same thing with curl

The SDK is a thin client over HTTP. This is the sign up and query without it:

```bash
API=http://localhost:8000/v1
KEY=YOUR_PUBLIC_KEY

curl -s $API/project/auth/signup -H "apikey: $KEY" -H 'content-type: application/json' \
  -d '{"email":"ann@example.com","password":"a-long-Passw0rd!"}'

USER_TOKEN=$(curl -s $API/project/auth/login -H "apikey: $KEY" -H 'content-type: application/json' \
  -d '{"email":"ann@example.com","password":"a-long-Passw0rd!"}' | jq -r .access_token)

curl -s $API/project/rest/todos -H "apikey: $KEY" -H "authorization: Bearer $USER_TOKEN" \
  -H 'content-type: application/json' -d '{"title":"Buy milk"}'

curl -s "$API/project/rest/todos?done=eq.false&order=id.desc&limit=10" \
  -H "apikey: $KEY" -H "authorization: Bearer $USER_TOKEN"
```

## Where to go next

- Turn off public dashboard sign up once your own account exists: see [Configuration](/docs/self-hosting/configuration/).
- Add sign in methods: [Authentication](/docs/guides/authentication/).
- Keep the schema in git: [Migrations](/docs/cli/migrations/) and [generated types](/docs/cli/types/).
- Let an AI agent work with the project: [MCP](/docs/guides/mcp/).
