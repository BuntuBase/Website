---
title: "Command line"
description: "The buntubase command keeps your schema and Edge Functions in git and puts them on the server from your shell or CI."
short: "Overview"
---

The `@buntubase/sdk` package adds a `buntubase` command. It keeps a project's schema and functions in git and puts them on the server from your shell or CI. It talks to the project with a Private (`service_role`) key, so run it on your machine or in CI, never in a browser.

Install the package in your project first, so that `npx buntubase` finds the command in `node_modules/.bin`:

```bash
npm install --save-dev @buntubase/sdk
```

Outside a project, run it with `npx -p @buntubase/sdk buntubase <command>`. Without either, `npx buntubase` would look for a package named `buntubase` on npm, which is not this one.

## Link a folder to a project

```sh
npx buntubase link --url https://your-host --key "$SERVICE_ROLE_KEY"
```

`link` checks the key, writes the address and the project's reference to
`buntubase/config.json` (commit it) and the key to `buntubase/.env.local`
(a `.gitignore` next to it keeps it out of git). Without `--url` and `--key`
it asks for them. After that no command needs flags. In CI set
`BUNTUBASE_URL` and `BUNTUBASE_SERVICE_KEY` instead. The order is: flags,
environment, `.env` files in `buntubase/` and the project root, then
`config.json`. Once a folder is linked, a key that belongs to another project
is refused, so a deploy cannot land in the wrong place.

| Command | What it does |
| --- | --- |
| `link` | Link the folder to a project |
| `init` | Write a BuntuBase section in `AGENTS.md` for AI coding agents (`--print` only shows it) |
| `gen types` (or `types`) | Write the table types (see [generate types](/docs/cli/types/); `--watch`, `--check`, `--save`) |
| `migrations status` (`list`) | Local and applied migrations side by side (`--check` for CI) |
| `migrations up` | Apply the pending ones, oldest first (`--redo` for rolled back ones) |
| `migrations rollback` | Run the down script of the newest applied migration (`--step n`) |
| `migrations fresh` | Empty `public`, apply every file again (`--seed`) |
| `migrations pull` | Write migrations applied elsewhere as files |
| `make migration <name>` | A migration and its down file, from a stub |
| `make function <name>` | An Edge Function from a template |
| `make cron <name>` | A migration that schedules a [cron job](/docs/cli/cron/), and one that removes it |
| `make seed` | `buntubase/seed.sql` |
| `db seed` | Run `buntubase/seed.sql` and `buntubase/seeds/*.sql` |
| `db diff [name]` | Write a migration from changes made in the dashboard |
| `db baseline` | Take the schema as it is as covered by the migrations |
| `functions list` | The deployed functions |
| `functions deploy [name...]` | Deploy local functions (all by default) |
| `functions delete <name>` | Delete a function |
| `functions logs <name>` | Latest invocation logs |
| `cron list` | The cron jobs, with their next and last run (`cron show`, `run --wait`, `runs`, `enable`, `disable` and `delete` too) |
| `secrets list` | Names of the secrets, never the values |
| `secrets set NAME=value ...` | Set secrets (`--from-file .env` for many) |
| `secrets unset NAME ...` | Remove secrets |

Laravel's `artisan` spelling works for the ones that have a counterpart:
`migrate` (= `migrations up`), `migrate:status`, `migrate:rollback`,
`migrate:fresh`, `make:migration`, `make:function`, `make:cron`, `make:seed`, `db:seed`,
`db:diff` and `gen:types`.

`--help` after any command lists its options.
