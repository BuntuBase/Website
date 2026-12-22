---
title: "Functions and secrets"
description: "Deploy Edge Functions from your repository, set their settings in config.json, and manage secrets from the command line."
---

A function is one TypeScript or JavaScript file, either
`buntubase/functions/<name>/index.ts` or `buntubase/functions/<name>.ts`.
`make:function <name>` writes one from a template (`--template hello|api|webhook|database`;
the webhook one turns `verify_jwt` off in `config.json`). The
server runs that one file, so imports of other local files are not bundled
(the CLI warns about them). `functions deploy` skips a function whose code
equals the active version, so a run in CI does not make empty versions;
`--force` deploys anyway and `--dry-run` shows the plan.

A function's settings live in `buntubase/config.json`; deploy applies them:

```json
{ "functions": { "stripe-webhook": { "verify_jwt": false } } }
```

`secrets set` takes `NAME=value` pairs or `--from-file`. Secrets are encrypted
on the server and never shown again; `--function <name>` works on one
function's own secrets instead of the project's. A value typed on the command
line stays in your shell history, so use `--from-file` for anything
sensitive.
