---
title: "Edge Functions"
description: "Write TypeScript or JavaScript handlers that run on Bun, with versions, secrets and logs, and know exactly what the sandbox does and does not enforce."
---

An Edge Function is a TypeScript or JavaScript file that handles an HTTP request. Functions run on [Bun](https://bun.sh), one process per call, in a container that has no access to your database.

## Write one

A function is one file with a default export: a handler, or an object with `fetch`. It receives a standard `Request` and returns a `Response`.

```ts title="send-receipt/index.ts"
export default async (req: Request) => {
  const { order_id } = await req.json()
  const key = process.env.EMAIL_API_KEY // a secret

  // ... send the receipt ...

  return Response.json({ sent: true, order_id })
}
```

Create and edit functions in the dashboard (**Edge Functions**, with a code editor and a **Test** button), or keep them in git and deploy with the [command line](/docs/cli/functions/): `buntubase make:function send-receipt`, then `buntubase functions deploy`.

Function names match `[a-z0-9][a-z0-9_-]{0,62}`.

## Call one

```ts
await bb.functions.invoke('send-receipt', { body: { order_id: 42 } })
```

The URL is `/v1/projects/{ref}/functions/{name}`, which is the URL the dashboard shows. Any method and any sub path works: `/{name}/{path...}`. The `apikey` header is optional there; if you send it, it must belong to the project.

Run one on a schedule with [Cron Jobs](/docs/guides/cron-jobs/): the job calls the function with the method, path, headers and body you set.

## Who may call it

Each function has a `verify_jwt` setting, on by default.

- **On**: a caller with a Public key must also send a valid end user bearer token. A Private key always passes.
- **Off**: the function is public, which is what a webhook needs. Anyone who knows the URL can call it, so check the request yourself, for example with a secret.

A function can also be disabled with its switch, and then it answers `403`.

## Secrets

Add secrets per function or for the whole project, in the dashboard or with `buntubase secrets set NAME=value`. Values are encrypted, never shown again, up to 64 KiB each, and a function's own secret overrides a project secret of the same name. They appear in `process.env`, together with `BUNTUBASE_URL`, `BUNTUBASE_PROJECT_REF` and `BUNTUBASE_FUNCTION_NAME`. Names such as `PATH`, `HOME`, and those starting with `BUNTUBASE_`, `BUN_`, `LD_` or `NODE_` are refused.

No API key is injected. If your function calls the project's API, store a key as a secret, and note that with the default sandbox the function has no network at all.

## Versions and rollback

Every deploy adds a version and activates it. Activating an older version is a rollback. Each version stores its size and SHA-256, and the dashboard shows the history. `functions deploy` skips a function whose code equals the active version, so a CI run does not make empty versions.

## Logs and usage

Each invocation is logged with its status, outcome (`ok`, `error`, `timeout` or `unavailable`), duration, and capped stdout and stderr. Only the newest `FUNCTIONS_LOG_RETENTION` logs are kept. The function page charts calls and errors for 24 hours, 7 days or 30 days.

## Status codes

| Status | When |
|---|---|
| `401` | No key, or `verify_jwt` is on and there is no valid user token |
| `403` | The function is disabled |
| `404` | No such function, or nothing deployed |
| `413` | The body is over `FUNCTIONS_MAX_REQUEST_SIZE` |
| `429` | The project already runs `FUNCTIONS_MAX_CONCURRENT` calls |
| `502` | The function threw, returned no `Response`, did not compile, ran out of memory, or its body was too large |
| `503` | The runner is unreachable, busy, or cannot start its sandbox |
| `504` | The call passed `FUNCTIONS_TIMEOUT` seconds |

## The sandbox

In the Compose stack, functions run in a separate `functions-runner` container. It has no database, Redis, S3 or `APP_KEY`, sits on a private network shared only with the app, has all capabilities dropped and a read-only root, and checks at startup that its sandbox works. If the sandbox cannot start, calls fail with `503`; **nothing ever runs unisolated**.

Inside the runner every call gets:

| Concern | How it is limited |
|---|---|
| Environment | Cleared. Only `PATH`, `HOME`, `TMPDIR`, `NO_COLOR`, the three `BUNTUBASE_*` variables and your secrets. |
| Network | A new network namespace with no interfaces, not even loopback, by default (`FUNCTIONS_NETWORK=none`). |
| Processes | Its own PID namespace; a timeout kills the whole tree. |
| Time | `FUNCTIONS_TIMEOUT`, then kill. |
| Memory | `RLIMIT_AS` (address space, not resident memory). |
| Disk | `RLIMIT_FSIZE` per file, no total quota. |
| Filesystem | A mount namespace and `chroot` with read-only system directories and its own `/work`. The server's files are not there. |
| Concurrency | `FUNCTIONS_MAX_CONCURRENT` per project, across every instance. |

This is not a virtual machine. A kernel or Bun bug that escapes a user-namespace chroot would reach the host, CPU use is bounded only by the timeout, and memory is not a cgroup limit. Run the app container with Docker limits if you need a hard ceiling.

## Limits of the runtime

- One source file per function and no `npm install`. Bundle with `bun build` where you deploy from, and send the single file.
- No warm processes: every call starts Bun, which costs tens of milliseconds. This keeps isolation and secrets per call.
- Function calls count toward the project's `function_invocations_per_day` quota.

If the runner exits at start on your host, see [troubleshooting](/docs/self-hosting/troubleshooting/).
