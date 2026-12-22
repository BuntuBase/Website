---
title: "Migrations"
description: "Write schema changes as SQL files, apply them in order, roll back, start over in development and seed data."
---

Schema changes are SQL files in your repository, applied by the command line and recorded in the project's own database. The same history is shared with the dashboard (**Database > Migrations**) and the MCP `apply_migration` tool, so a change made in any of them shows up in the others. To go the other way and turn dashboard changes into files, see [db diff](/docs/cli/db-diff/).

A migration is a SQL file named `<14 digits>_<name>.sql`, such as
`20261216103000_create_notes.sql`. `migrations new create_notes` makes an
empty one with the current time as its version. `migrations up` sends each
pending file in version order; the server runs it as one transaction and
records it under that version, so a failing file changes nothing and stops
the run. The history is the same one the dashboard (Database > Migrations)
and the MCP `apply_migration` tool write to.

- `migrations up --dry-run` shows what would run.
- A file older than the newest applied migration is refused, because the
  order matters; rename it with a newer version, or pass `--include-all`.
- A file you edit after it was applied shows as `modified`. The server keeps
  what it ran: write a new migration instead.
- `<version>_<name>.down.sql` next to a migration is stored as its down
  script, so the dashboard can roll the latest migration back.
- `--backup` takes a backup before each migration (kind `before_migration`).
- Migrations applied from the dashboard or by an agent show as `remote only`;
  `migrations pull` writes them as files so the folder matches the project.
- `make:migration create_notes_table` writes the file and its `.down.sql` from
  a stub chosen by the name (`create_<table>_table`, `add_<column>_to_<table>_table`,
  `drop_<column>_from_<table>_table`; or `--create <table>` / `--table <table>`).
  The create stub turns row level security on. A down file that holds only
  comments is not a down script and is not sent.
- `migrate:rollback` runs the down script of the newest applied migration
  (`--step 3` for three; `--dry-run`; `--yes` without a terminal). The script
  the server holds wins, a `.down.sql` file next to the migration fills in when
  there is none, and with neither the command stops before it changes anything.
  Only the newest applied migration can go, so the order stays sound.
- `up` skips a migration that was rolled back, because someone meant it.
  `up --redo` applies it again with the file as it is now: edit, roll back,
  apply, repeat.
- `migrate:status --check` exits 1 when a migration is pending, modified or has
  no file, so CI can tell that the folder and the project drifted apart.

## Start over

`migrate:fresh` is for development: it takes a backup (`--no-backup` skips it),
drops every table, view, function and type of the `public` schema with their
data, forgets the migration history and applies every file again; `--seed`
runs the seed files after. Users, storage, secrets and function code stay. It
asks you to type the project reference, or needs `--yes` when there is no
terminal. It refuses when the project has applied migrations that have no file
here (it would drop what they made); `migrations pull` first, or `--force`.

## Seed data

`db seed` runs `buntubase/seed.sql`, then every `buntubase/seeds/*.sql` by
name, each as one transaction (`--file` runs one file). A seed is not recorded,
so write it to be run twice: `insert ... on conflict do nothing`.
