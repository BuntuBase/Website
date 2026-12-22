---
title: "REST, SQL and migrations"
description: "The REST API over your tables, RPC, the schema and SQL routes, migrations and schema snapshots."
short: "REST and SQL"
---

## Database REST

Reads and writes tables (and views) in the project database's `public` schema.
Each request runs in one transaction as a Postgres role picked from the key:

| Key | Bearer token | Role | `request.jwt.claims` |
|---|---|---|---|
| `service_role` | ignored | `bb_<ref>_service` | `{"role":"service_role"}` |
| `anon` | valid end-user access token | `bb_<ref>_authenticated` | the token's claims |
| `anon` | none | `bb_<ref>_anon` | `{"role":"anon"}` |

A bearer token that doesn't verify, belongs to another project, or to a
deleted/banned user is `401` (never a silent `anon`). Row level security
policies apply; `auth.uid()`, `auth.role()` and `auth.jwt()` read the claims.

| Method | Path | Body | Result |
|---|---|---|---|
| GET | `/project/rest/{table}` | | `200` array of rows |
| POST | `/project/rest/{table}` | object or array of objects | `201` inserted rows |
| PATCH | `/project/rest/{table}` | object of new values | `200` updated rows |
| DELETE | `/project/rest/{table}` | | `200` deleted rows |

`Prefer: count=exact` on a GET adds `Content-Range: <first>-<last>/<total>`
(`*/<total>` for an empty page), where total ignores `limit` and `offset`. It
costs a second `count(*)`. Only GET supports it.

`Prefer: return=minimal` makes writes return `204` with no body. PATCH and
DELETE need at least one filter, else `400`. An insert of several rows uses the
union of their keys; a key missing from one row is `NULL` there, not the column
default, so send the same keys in every row.

Query parameters:

- `select=id,title` — columns (default all).
- `order=created_at.desc,id.asc` — `asc|desc`, optional `.nullsfirst|.nullslast`.
- `limit=20&offset=40` — `limit` is capped at `DATA_PLANE_MAX_ROWS`, which is
  also the default.
- any other `column=op.value` is a filter; filters are ANDed.
- `or=(a.eq.1,b.gt.2)` and `and=(...)` group conditions; groups nest
  (`or=(a.eq.1,and(b.gt.2,c.is.null))`) and `not.or=` / `not.and=` negate
  them. A group is ANDed with the other filters. Inside a group an `in` list
  keeps its parentheses: `or=(id.in.(1,2),title.eq.x)`.
- `select=title,authors(name)` embeds related rows through foreign keys, up to
  3 levels (`authors(name,books(title))`). Use the **table name**; a foreign
  key on this table gives one object, a foreign key on the related table
  gives an array. `alias:authors(...)` renames the key; `authors!constraint(...)`
  picks a foreign key when there are several (otherwise `400` lists them).
  `select=*,authors(name)` keeps every column. Related rows are read as the
  same role, so RLS applies to them. Not supported: filtering or ordering
  by an embedded column, many-to-many through a join table by name, spreading
  (`...rel`), `!inner`.

| Operator | Example | SQL |
|---|---|---|
| `eq`, `neq` | `status=eq.open` | `=`, `<>` |
| `gt`, `gte`, `lt`, `lte` | `price=gte.10` | `>`, `>=`, `<`, `<=` |
| `like`, `ilike` | `title=ilike.*milk*` | `*` is `%` |
| `is` | `done=is.null` | `null`, `true`, `false`, `unknown` |
| `in` | `id=in.(1,2,3)` / `tag=in.(a,"b,c")` | `IN (...)` |
| `not.` prefix | `status=not.eq.done` | `NOT (...)` |

Values are always bound and cast to the column's type; identifiers must match
`[A-Za-z_][A-Za-z0-9_]*` (max 63) and are quoted. Statements stop after
`DATA_PLANE_STATEMENT_TIMEOUT` seconds.

## RPC

`POST /project/rpc/{function}` calls a function in the `public` schema. The
JSON body's keys are the argument names (an empty body means no arguments):

```json
{ "a": 1, "b": 2 }
```

The call runs as the caller's role in the same kind of transaction as REST, so
`EXECUTE` privileges and RLS apply (functions are `SECURITY INVOKER` unless you
declare otherwise). Arguments never enter the SQL text: they're read out of the
body and cast to the declared types (`json`/`jsonb` stay JSON, arrays take JSON
arrays). Overloads are chosen by argument names: every key must be an argument
and every argument without a default must be present, else `400`; several
matches are `400` too. Result: a scalar → the JSON value, `SETOF`/table → a
JSON array, `void` → `204`. An unknown function (or one outside `public`) is
`404`. Only functions (`prokind = 'f'`), not procedures or aggregates; OUT
parameters and positional arguments are not supported. `GET /rpc/...` is not
supported.

Database errors map by SQLSTATE: `42501` (permission / RLS check) → `403`,
`42P01` → `404`, `23505`/`23503` → `409`, `57014` (timeout) → `504`, `P0001`
(`RAISE EXCEPTION`) and other `22xxx`/`23xxx`/`42xxx` → `400`. An unknown table
is `404`, a bad filter or unknown column `400`.

## Schema and SQL

Both need the `service_role` key, else `403`.

| Method | Path | Body / result |
|---|---|---|
| GET | `/project/schema` | `{schema: "public", tables: [{name, kind, rls_enabled, columns: [{name, type, nullable, default, primary_key}], policies: [{name, command, permissive, roles, using, with_check}]}]}` |
| POST | `/project/sql` | `{query}` → `{columns, row_count, rows}` |

`/sql` runs as `bb_<ref>_service` on a fresh connection in one transaction; an
error rolls it all back and maps like the REST errors. A single statement
returns its rows (values without a JSON form become strings or `null`). A
script of several statements runs unprepared and returns `rows: []` plus
`rows_affected`.

## Migrations

Needs the `service_role` key, else `403`.

The history in the project's `buntubase_meta.migrations`, shared with the
dashboard (Database > Migrations) and the MCP `apply_migration` tool. The
`buntubase migrations` and `buntubase db` commands use these.

| Method | Path | Body / result |
|---|---|---|
| GET | `/project/migrations` | `{migrations: [{version, name, statements, applied_at, source, applied_by, down_statements, backup_id, rolled_back_at}]}`, oldest first |
| POST | `/project/migrations` | `{name, query, version?, down?, backup?, record_only?}` → `{ok, name, version, backup}` |
| POST | `/project/migrations/{version}/rollback` | `{down?}` or no body → `{ok, version}` |

`name` is snake_case (lowercase letters, digits and `_`, starting with a
letter, up to 64). The script runs as one transaction together with the row
that records it, so a failure changes nothing. `version` is 14 to 17 digits;
without one the server's clock makes a 17-digit one. A version that is already
recorded is `409`. `down` is SQL that undoes the migration (the dashboard can
run it). `backup: true` takes a `before_migration` backup first (default
`false`). `source` is `api` for these calls. A script is at most 1 MB and the
project's statement timeout applies, as in the dashboard.

A version that was rolled back can be applied again: the new row replaces the
old one. `record_only: true` writes the history row and runs nothing, for a
change that is already in the database (`buntubase db diff` uses it; it cannot
be combined with `backup`). `rollback` runs the stored down script in one
transaction and marks the migration rolled back; only the newest migration
that is still applied can be rolled back (`409` otherwise, `404` for an
unknown version). `down` in the body is used only when the migration has no
stored down script; without either it is `409`.

## Schema snapshot and reset

Needs the `service_role` key, else `403`.

What `buntubase db diff` and `buntubase migrations fresh` stand on.

| Method | Path | Body / result |
|---|---|---|
| GET | `/project/schema/snapshot` | `{snapshot}`: the `public` schema as one flat object, `"<kind>:public.<name>": {...}`, for kinds `extension`, `type`, `table`, `column`, `constraint`, `index`, `policy`, `trigger`, `function`, `view` |
| GET | `/project/schema/baseline` | `{snapshot, taken_at}`, both `null` until a baseline is set |
| PUT | `/project/schema/baseline` | `{snapshot?}` or no body (the live schema) → `{ok, objects}` |
| POST | `/project/db/reset` | `{backup?}` → `{ok, backup}` |

The baseline is the snapshot the migrations account for, kept in
`buntubase_meta.schema_baseline`. While one exists, every migration applied or
rolled back (CLI, dashboard or MCP) moves it by exactly what that migration
changed: the snapshot before and after are compared key by key and only the
keys that differ are copied, so changes made by hand stay visible to the next
diff. Fields that start with `_` only order things. `/db/reset` drops what is in
`public` (tables, views, functions, types, except what an extension owns),
deletes the migration history and sets the baseline to the empty schema;
`backup: true` takes a `before_reset` backup first. Users, storage, secrets and
grants stay.
