---
title: "Architecture"
description: "How BuntuBase is put together: the two planes, how a request is resolved, how projects are isolated from each other, and the security model."
---

BuntuBase is a modular monolith: one Rust binary, built on `laravel-rust` (Axum), plus PostgreSQL and Redis. The same binary also runs as the queue worker, the scheduler and, as a separate binary, the Edge Functions runner.

## Two planes

```text
 dashboard ─▶ /v1/platform/*   control plane: accounts, organizations, projects, keys ─▶ Postgres `buntubase`
 your app  ─▶ /v1/project/*    data plane, through the gateway                       ─▶ Postgres `bb_<ref>` (one per project)
                apikey ─▶ project context ─▶ throttle and quotas ─▶ module           ─▶ Redis: cache, rate limits, queue, pub/sub
```

The **control plane** holds accounts, platform sessions, organizations, members and roles, projects, API keys and the audit log, in the `buntubase` database. The **data plane** is everything that touches a project's own database. Every data plane request carries an `apikey`; the gateway resolves it to a project context and applies the per-project rate limit and quotas. Modules (REST, storage, realtime, functions, MCP) only ever see that context and never choose a project themselves.

## Project isolation

Creating a project stores it as `provisioning` and queues a job. The worker connects with an admin role that can create databases and roles, and creates, idempotently:

- a database `bb_<ref>`, from `template0`, owned by `bb_<ref>_service`, with `CONNECT` revoked from `PUBLIC`;
- `bb_<ref>_anon` and `bb_<ref>_authenticated`, `NOLOGIN` roles that requests run as;
- `bb_<ref>_service`, which owns the schema;
- `bb_<ref>_authenticator`, the only login role, `NOINHERIT` and a member of the other three, with a random password stored encrypted;
- an `auth` schema with `auth.jwt()`, `auth.uid()` and `auth.role()`, which read the transaction's claims.

It then logs in as the authenticator to prove the setup and marks the project `active`. After three failed tries the project is `failed` with an error, and an admin can retry. Deleting a project stops the gateway at once, and a job drops the database, the roles, the files and the rows.

A database per project gives hard isolation: separate catalogs, `pg_dump` per project, easy delete. The cost is one connection pool per active project. Because projects share a cluster, each login role has a connection limit, `CONNECT` is revoked from `PUBLIC` on every other database, and the catalog views that list other databases and roles are closed inside each project's database. A project role can still probe object ids with a few functions. For strong separation use a dedicated cluster, which is what point in time recovery gives a project.

## A database request

```text
apikey ─▶ gateway ─▶ caller (key + token → role and claims) ─▶ pool for the project, as the authenticator
                       BEGIN
                       set role bb_<ref>_<anon|authenticated|service>   (transaction local)
                       set request.jwt.claims, statement_timeout         (transaction local)
                       the built statement, with every value bound
                       COMMIT
```

All settings are transaction local, so a pooled connection never carries one request's role or claims into the next, and the authenticator has no table rights of its own. Identifiers are checked against a strict pattern, must be real columns, and are quoted. Values are bind parameters cast to the column's type. The SQL editor runs on a one-off connection outside the pool, so session changes die with it.

## Security model

- **Passwords** use bcrypt. Login hashes even for unknown emails so response time does not reveal which accounts exist.
- **Platform sessions** are a short-lived JWT plus an opaque refresh token. Only the SHA-256 of a refresh token is stored. Refresh rotates the token with a single conditional update, so two concurrent uses cannot both win, and reusing a spent token revokes the whole family.
- **End user sessions** work the same way, but the access token is signed with the project's own key and has `aud=authenticated`.
- **API keys** are `bb_pk_` and `bb_sk_` strings. Only a SHA-256 and a short prefix are stored. Resolved keys are cached in Redis and cleared at once on revoke or project deletion.
- **Project secrets** (JWT secrets, S3 credentials, two-factor secrets, function secrets) are encrypted with `APP_KEY`.
- **Tenancy**: organization access goes through membership and project access through the project's organization. Non-members get `404`; members without the role get `403`. The last owner is protected.
- **Limits**: 1 MB request bodies, throttles on auth routes, a per-user limit on platform routes, a per-project limit at the gateway.
- **Audit**: organization, member, project and key changes are logged with actor and IP.

## Where state lives

| State | Where |
|---|---|
| Accounts, organizations, projects, keys, end users, refresh tokens | `buntubase` Postgres database |
| A project's tables, storage metadata, realtime triggers, migration history | That project's `bb_<ref>` database |
| File bytes | S3-compatible storage: RustFS, or a project's own S3 |
| Backups | `pg_dump` files on disk or in S3; WAL and base backups for projects with point in time recovery |
| Cache, rate limits, queue, sessions, realtime fan-out and presence | Redis |
| Function code, versions, secrets and logs | The `buntubase` database |

## Services

A Compose install runs `app`, `worker`, `scheduler`, `functions-runner`, `postgres`, `redis` and `rustfs`, plus two one-shot containers, `migrate` and `init`. See [running and updating](/docs/self-hosting/operations/#what-runs).

The pages on each feature describe their own internals: [realtime](/docs/guides/realtime/), [functions](/docs/guides/edge-functions/#the-sandbox), [backups](/docs/guides/backups/) and [storage](/docs/guides/storage/).
