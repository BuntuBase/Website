---
title: "Generate types"
description: "Write TypeScript types from your schema, keep them current with --watch and --save, and fail CI when they are old."
short: "Generate types"
---

`gen types` (or `types`) writes a TypeScript file describing the `public` schema of your project: tables with their `Relationships`, views, functions and enums. Pass it to `createClient<Database>()` and the [SDK](/docs/sdk/data/) checks table names, columns, insert and update values, RPC arguments and the shape of embedded selects.

```sh
npx buntubase gen types --out src/database.types.ts
```

The command needs a Private (`service_role`) key, so run it in your shell or CI after `buntubase link`. Without a linked folder:

```sh
BUNTUBASE_URL=https://base.example.com BUNTUBASE_SERVICE_KEY=... npx buntubase types
```

## Keep it current

```sh
npx buntubase gen types --out src/database.types.ts --save   # remember the file; rewrite it after migrations
npx buntubase gen types --watch                              # a second terminal: rewrite it when the schema changes
npx buntubase gen types --check                              # CI: exit 1 when the file is out of date
```

`--save` writes `"types": { "out": ..., "auto": true }` to `buntubase/config.json`. `migrations up`, `rollback`, `fresh` and `db diff` then rewrite the file when they are done (a failure there is a warning; the migration still went through). Set `auto` to `false` to stop that.

`--watch` checks every 3 seconds (`--interval` changes it) and writes only when the text changed, so a dev server does not reload for nothing.

## Other schemas and helpers

`--schema public,app` adds schemas. The client reads `public`, so keep it in the list. Types for other schemas exist for your own use.

The file also exports `Tables<'todos'>`, `TablesInsert<'todos'>` and `Enums<'mood'>` as shortcuts for the `public` schema.

The same file can be downloaded from **Integrations > SDKs** in the dashboard, and the MCP tool `generate_types` returns it to an agent. Run the command again after a schema change.
