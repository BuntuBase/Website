---
title: "Functions API"
description: "Manage Edge Functions, and invoke them over HTTP."
---

TypeScript/JavaScript handlers run on Bun, one process per call. Management
paths sit under `/v1/project` and need the `service_role` key (else `403`).

## Management (`service_role` key only)

| Method | Path | Body / result |
|---|---|---|
| GET | `/functions` | `[function]`, by name |
| POST | `/functions` | `{name, source, verify_jwt?}` → `201` `{...function, version}`; creates the function on first deploy, always adds and activates a new version. Source over `FUNCTIONS_MAX_SOURCE_SIZE` is `413` |
| GET | `/functions/{name}` | function, or `404` |
| PATCH | `/functions/{name}` | `{verify_jwt?, enabled?}`; a disabled function answers `403` when invoked, its versions stay |
| DELETE | `/functions/{name}` | `204`; versions, secrets and logs go too |
| GET | `/functions/{name}/versions` | `[version]`, newest first, no source |
| GET | `/functions/{name}/versions/{n}` | version plus `source` and `active` |
| POST | `/functions/{name}/versions/{n}/activate` | function; this is a rollback |
| GET | `/functions/{name}/logs?limit=` | newest invocation logs (default 50, at most `FUNCTIONS_LOG_RETENTION`) |
| GET | `/functions/{name}/usage?range=24h\|7d\|30d` | `{unit, buckets: [{at, ok, bad}], totals: {calls, errors, duration_ms, max_ms}}`; hourly buckets for 24h, daily for 7d/30d (UTC), zero-filled |
| GET | `/functions/{name}/secrets` | `[{id, name, created_at, updated_at}]` |
| PUT | `/functions/{name}/secrets/{secret}` | `{value}` → secret (name only) |
| DELETE | `/functions/{name}/secrets/{secret}` | `204` |
| GET | `/secrets` | the project's shared secrets, names only |
| PUT | `/secrets/{secret}` | `{value}` |
| DELETE | `/secrets/{secret}` | `204` |

A function is `{id, name, verify_jwt, enabled, active_version, latest_version,
created_at, updated_at}`; names are `[a-z0-9][a-z0-9_-]{0,62}`. `verify_jwt`
defaults to `true`. A version is `{id, version, size, sha256, created_at,
updated_at}`. A log is `{id, version, method, path, status, outcome
(ok|error|timeout|unavailable), duration_ms, stdout, stderr, error,
created_at}`; stdout and stderr keep `FUNCTIONS_MAX_LOG_SIZE` bytes each.

Secret names are `[A-Za-z_][A-Za-z0-9_]*`; `PATH`, `HOME`, `TMPDIR`, `PWD`,
`SHELL`, `USER`, `NO_COLOR` and names starting with `BUNTUBASE_`, `BUN_`,
`LD_` or `NODE_` are `400`. Values are at most 64 KiB, encrypted at rest and
never returned. A function secret overrides a project secret of the same name.

## Invoke

`ANY /v1/projects/{ref}/functions/{name}` and `.../{name}/{path...}` name the
project in the path; this is the URL the dashboard shows. The `apikey` header
is optional there: when sent it must belong to `{ref}` (else `403`); without
it the caller is anonymous, so a function with `verify_jwt` off is public
(webhooks work) and one with it on needs `Authorization: Bearer <user token>`.
An unknown `{ref}` is `404`.

`ANY /v1/functions/{name}` and `ANY /v1/functions/{name}/{path...}` still
work, with the `apikey` header deciding the project (always required). The method, query, headers (minus hop-by-hop, `host`,
`content-length`) and body reach the function as a `Request` whose URL is
the public one. Its `Response` status, headers (several `set-cookie`
included) and body come back as they are.

```ts
export default async (req: Request) => Response.json({ hi: new URL(req.url).pathname });
// or: export default { fetch(req: Request) { ... } }
```

`process.env` holds the secrets plus `BUNTUBASE_URL`,
`BUNTUBASE_PROJECT_REF` and `BUNTUBASE_FUNCTION_NAME`.

| Status | When |
|---|---|
| `401` | no key; or `verify_jwt` with an `anon` key and no valid end-user `Authorization: Bearer` token |
| `403` | the function is disabled |
| `404` | no such function, or nothing deployed |
| `413` | body over `FUNCTIONS_MAX_REQUEST_SIZE` |
| `429` | the project already runs `FUNCTIONS_MAX_CONCURRENT` calls |
| `502` | the function threw, didn't return a `Response`, didn't compile, ran out of memory, or its body passed `FUNCTIONS_MAX_RESPONSE_SIZE`; `message` says which |
| `503` | the runner is unreachable or busy, or its sandbox can't start (Bun, `prlimit` or `unshare` missing, namespaces refused); nothing runs unisolated |
| `504` | past `FUNCTIONS_TIMEOUT` seconds |

See [the sandbox](/docs/guides/edge-functions/#the-sandbox) for what it does and does not enforce.
