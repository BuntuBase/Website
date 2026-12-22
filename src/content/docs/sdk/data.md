---
title: "Data and types"
description: "Query your tables and call functions with the typed query builder, and generate TypeScript types from your schema."
---

The query builder talks to the project's [REST API](/docs/guides/database/). Every request runs as the current user's Postgres role, so row level security decides what comes back.

```ts
const { data, count } = await bb
  .from('todos')
  .select('id,title', { count: 'exact' })
  .eq('done', false)
  .or('priority.gt.2,owner.is.null')
  .order('created_at', { ascending: false })
  .range(0, 9)

await bb.from('todos').insert({ title: 'milk' })
await bb.from('todos').update({ done: true }).eq('id', 1)
await bb.from('todos').delete().eq('id', 1)
const { data: sum } = await bb.rpc('add', { a: 1, b: 2 })
```

Filters: `eq neq gt gte lt lte like ilike is in`, `not()` before one of them,
`or(...)` and `and(...)` with the API's own syntax. `update` and `delete`
need a filter (the server answers `400` otherwise). Row level security

## Table types

Generate types from the `public` schema, then pass them to `createClient`.
`from()` then checks the table name, the columns and the insert and update
values; `rpc()` checks arguments and result. The key must be `service_role`,
so run it in your shell or CI.

```sh
npx buntubase gen types --out src/database.types.ts   # after "buntubase link", see Command line
# or: BUNTUBASE_URL=https://your-host BUNTUBASE_SERVICE_KEY=... npx buntubase types
```

```ts
import { createClient } from '@buntubase/sdk'
import type { Database } from './database.types'

const bb = createClient<Database>(url, key)
await bb.from('todos').insert({ title: 'milk' }) // checked
```

Keep it current without thinking about it:

```sh
npx buntubase gen types --out src/database.types.ts --save   # remember the file; rewrite it after migrations
npx buntubase gen types --watch                              # a second terminal: rewrite it when the schema changes
npx buntubase gen types --check                              # CI: exit 1 when the file is out of date
```

`--save` writes `"types": { "out": ..., "auto": true }` to
`buntubase/config.json`; `migrations up`, `rollback`, `fresh` and `db diff`
then rewrite the file when they are done (a failure there is a warning, the
migration still went through). Set `auto` to `false` to stop that. `--watch`
checks every 3 seconds (`--interval`) and writes only when the text changed,
so a dev server does not reload for nothing.

The file has tables (with `Relationships` for each foreign key), views,
functions and enums; enum columns are typed with their values. `--schema
public,app` adds schemas (the client reads `public`, so keep it in the list),
and `Tables<'todos'>`, `TablesInsert<'todos'>` and `Enums<'mood'>` are
shortcuts for `public`. The same file can be downloaded from Integrations >
SDKs, and the MCP tool `generate_types` returns it. Run it again after a
schema change. Without a `Database` every name is allowed.

`select()` is typed from the string and the `Relationships` of the file. A
key this table holds gives one object (`| null` when the column is
nullable), a key on the other table gives an array (one object or `null`
when that key is unique):

```ts
const { data } = await bb.from('posts').select('*, authors(name), comments(body)')
data?.[0].authors.name // string
data?.[0].comments[0].body // string
```

Aliases (`writer:authors(name)`), hints (`authors!posts_editor_fkey(name)`),
`*` next to other items and nested embeds work. An embed with no foreign
key gives an error type; a `select` string that is not a literal gives the
whole row.
