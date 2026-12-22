---
title: "AI agents and CI"
description: "Write instructions for AI coding agents with buntubase init, and a pipeline that keeps the folder and the project in step."
---

`init` tells AI coding agents (Claude Code, Cursor, Codex and others) how to
work with the project: which commands exist, the rule that schema changes go
through migrations (`make:migration`, then `migrate`, then `gen:types`), RLS on
every new table, which commands to leave to a person (`migrate:fresh`,
`migrate:rollback`, any `--yes`), where the project's MCP server is, and that
the `service_role` key stays out of git.

```sh
npx buntubase init           # writes AGENTS.md in the project root
npx buntubase init --print   # shows the section and writes nothing
```

The section sits between `<!-- buntubase:start -->` and `<!-- buntubase:end -->`.
Without an `AGENTS.md` the command makes one. With one, it adds the section at
the end, and on later runs it replaces only the text between the markers, so
your own notes stay. Markers that don't pair up are an error and nothing is
written. If a `CLAUDE.md` sits next to it, the line `@AGENTS.md` is added once so
Claude Code reads the same text; that is skipped when the line is there or
`CLAUDE.md` is a link to `AGENTS.md`. The section holds no key: the address and
reference come from `buntubase/config.json`, so run `link` first (and `init`
again after it) to have them in. Run `init` again after you change
`types` in `config.json`, or when you upgrade the package, to refresh the text.

## In CI

A typical pipeline. The key is a CI secret (`BUNTUBASE_SERVICE_KEY`), and `BUNTUBASE_URL` holds the address.

```sh
npx buntubase migrate:status --check   # fail when the folder and the project drifted apart
npx buntubase migrations up
npx buntubase gen types --check        # fail when database.types.ts is old
npx buntubase functions deploy
npx buntubase secrets set --from-file .env.production
```
