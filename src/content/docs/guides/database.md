---
title: "Database and REST API"
description: "Each project has its own Postgres database. Read and write it over REST, call functions, and let row level security decide who sees what."
---

Every project gets its own Postgres database, named `bb_<ref>`. You work with it in three ways: the dashboard (Table Editor, SQL Editor and the Database pages), the REST API that your app calls, and plain SQL through the migrations workflow.

## Row level security decides access

A request runs as a Postgres role picked from the API key, inside one transaction, with the caller's claims set for that transaction only:

| Key | Bearer token | Postgres role | `auth.role()` |
|---|---|---|---|
| Private (`service_role`) | ignored | `bb_<ref>_service` | `service_role` |
| Public (`anon`) | a valid end user token | `bb_<ref>_authenticated` | `authenticated` |
| Public (`anon`) | none | `bb_<ref>_anon` | `anon` |

Policies read the caller with `auth.uid()`, `auth.role()` and `auth.jwt()`. A token that does not verify, or belongs to another project or to a deleted or banned user, is a `401`. It never falls back to `anon`.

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

With row level security on and no policy, the API roles see no rows. The Table Editor shows an RLS badge for each table, and the `get_advisors` MCP tool flags tables without it.

> **Note**
>
> End users live in the control plane, not in your project's database, so a foreign key cannot point at them. Store `auth.uid()` in a `uuid` column, as in `owner` above.

## Read and write rows

Only the `public` schema is exposed. Tables and views there appear as `/v1/project/rest/{table}`.

```bash
# insert (an object or an array of objects)
curl -s $API/project/rest/todos -H "apikey: $KEY" -H "authorization: Bearer $USER_TOKEN" \
  -H 'content-type: application/json' -d '{"title":"Buy milk"}'

# read, filter, order, page
curl -s "$API/project/rest/todos?select=id,title&done=eq.false&order=id.desc&limit=10" \
  -H "apikey: $KEY" -H "authorization: Bearer $USER_TOKEN"

# update and delete need at least one filter
curl -s -X PATCH "$API/project/rest/todos?id=eq.1" ... -d '{"done":true}'
curl -s -X DELETE "$API/project/rest/todos?id=eq.1" ...
```

Writes return the affected rows. Send `Prefer: return=minimal` for `204` with no body, and `Prefer: count=exact` on a read to get the total in a `Content-Range` header.

### Filters

Any query parameter that is not `select`, `order`, `limit` or `offset` is a filter written `column=operator.value`. Filters are ANDed.

| Operator | Example | Meaning |
|---|---|---|
| `eq`, `neq` | `status=eq.open` | equals, not equals |
| `gt`, `gte`, `lt`, `lte` | `price=gte.10` | comparisons |
| `like`, `ilike` | `title=ilike.*milk*` | pattern match, `*` is `%` |
| `is` | `done=is.null` | `null`, `true`, `false`, `unknown` |
| `in` | `id=in.(1,2,3)` | one of a list |
| `not.` | `status=not.eq.done` | negates the next operator |

Group conditions with `or=(a.eq.1,b.gt.2)` and `and=(...)`; groups nest. Values are always bound as parameters and cast to the column's type.

### Embed related rows

`select` follows foreign keys, up to three levels deep:

```bash
curl -s "$API/project/rest/books?select=title,authors(name)" ...
```

A foreign key on this table gives one object, and a foreign key on the related table gives an array. Alias with `writer:authors(name)` and pick a constraint with `authors!books_editor_fkey(name)`. Related rows are read as the same role, so RLS applies to them. The [REST reference](/docs/api/rest/#database-rest) lists what is not supported, such as filtering by an embedded column.

## Call a function

`POST /v1/project/rpc/{function}` calls a function in `public`. The body's keys are the argument names. The call runs as the caller's role, so `EXECUTE` privileges and RLS apply.

```bash
curl -s $API/project/rpc/add -H "apikey: $KEY" -H 'content-type: application/json' -d '{"a":1,"b":2}'
```

A scalar result comes back as the JSON value, a set as an array, and `void` as `204`.

## Run SQL

The SQL Editor in the dashboard keeps tabs, saved, shared and favorite queries, and a result grid you can export. From code, a Private key can post to `/v1/project/sql`. Prefer [migrations](/docs/cli/migrations/) for anything that changes the schema, so the change is a file in git.

## The Database pages

Under **Database** the dashboard shows the schema visualizer, tables, functions, triggers, enumerated types, extensions, indexes, policies, roles and migrations. PostGIS is installed but not enabled anywhere; turn it on under **Database > Extensions**.

## Limits and errors

`limit` is capped at `DATA_PLANE_MAX_ROWS`, which is also the default. Statements stop after `DATA_PLANE_STATEMENT_TIMEOUT` seconds. Database errors map to HTTP by SQLSTATE: `42501` (permission or RLS) is `403`, an unknown table is `404`, a unique or foreign key violation is `409`, a timeout is `504`, and `RAISE EXCEPTION` and most other data errors are `400`.

Each project's database has its own connection pool, with `DATA_PLANE_POOL_SIZE` connections, opened on first use.
