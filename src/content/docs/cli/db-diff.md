---
title: "Changes made in the dashboard"
description: "Turn tables, columns and policies you made in the dashboard or SQL editor into a migration with db diff."
---

Tables, columns and policies made in the dashboard or the SQL editor leave no
migration behind. `db diff [name]` turns them into one.

```sh
npx buntubase db diff add_notes --print   # show the SQL and the down script, change nothing
npx buntubase db diff add_notes           # write both files, record the migration, move the baseline
npx buntubase migrations up               # on the other projects (staging, production)
```

The project keeps a *baseline*: a picture of the `public` schema taken the last
time a migration ran. `db diff` compares the live schema with it and writes the
SQL for the difference (and the down script, the other way round). Because the
changes are already on this project, it records the migration as applied
without running it and moves the baseline to what it just compared. Every
migration applied afterwards, from the CLI, the dashboard or MCP, moves the
baseline by what that migration changed, so a change made by hand before it is
still found by the next `db diff`.

- First use on a project with no migrations compares with an empty database,
  so the file creates the whole schema. On a project that already has
  migrations, run `db baseline` once to say "the schema as it is now is what my
  migrations make", or `db diff --from-empty` for one big migration.
- Policies for `anon` and `authenticated` name roles that carry the project
  reference (`bb_<ref>_authenticated`). The file builds the names from
  `current_database()`, so it runs on any project.
- Covered: extensions, enums (new values), tables, columns (type, default, not
  null, identity, generated), constraints, indexes, policies, triggers,
  functions and views of `public`, with table and column comments. Not
  covered: grants and privileges, standalone sequences, publications,
  other schemas. A rename shows up as a drop and an add and the file says so;
  change it to `ALTER ... RENAME` by hand. Read the file before you commit it.
