---
title: "Cron jobs"
description: "Schedule jobs from a migration with make:cron, and list, run, switch off and read the history of cron jobs from your shell or CI."
---

[Cron Jobs](/docs/guides/cron-jobs/) run SQL, an Edge Function or an HTTP request on a schedule. They live in the project's database, so the way to keep them in git is a migration: `make:cron` writes one.

## Schedule a job

```sh
npx buntubase make:cron nightly-cleanup --schedule "0 3 * * *" --sql "delete from sessions where expires_at < now()"
npx buntubase make:cron daily-digest --schedule "30 6 * * 1-5" --function send-digest --body '{"audience":"all"}'
npx buntubase make:cron ping --schedule "*/5 * * * *" --url https://example.com/up --method GET --timeout 10
npx buntubase migrate
```

Each command writes `<version>_schedule_<name>.sql` in `buntubase/migrations`, which calls `cron.schedule`, `cron.schedule_function` or `cron.schedule_http`, and a `.down.sql` that calls `cron.unschedule`. Without `--sql`, `--function` or `--url` the file has SQL to fill in.

| Option | |
|---|---|
| `--schedule <cron>` | Five fields in UTC, at most once a minute. Default `0 3 * * *`. |
| `--sql <sql>` | The statement, run as the service role. |
| `--function <name>` | Call an Edge Function, `--path <path>` after its name. |
| `--url <url>` | Send an HTTP request to a public address. |
| `--method <m>` | `GET`, `POST`, `PUT`, `PATCH` or `DELETE`. Default `POST`. |
| `--headers <json>` | Headers of the request, a JSON object. |
| `--body <text>` | The body: JSON for a function, any text for a request. |
| `--timeout <s>` | Seconds a run may take. |
| `--no-down` | Don't write the down file. |

Running the migration again replaces the job and turns it on. A migration is committed, so keep tokens out of `--headers`: call an Edge Function and keep the token in its secrets.

## Look at jobs and runs

```sh
npx buntubase cron list                        # every job, its next run and its last
npx buntubase cron show nightly-cleanup        # what it does, and its next runs
npx buntubase cron run nightly-cleanup --wait  # start it now, and wait for how it went
npx buntubase cron runs --status failed        # the history of all jobs
npx buntubase cron runs nightly-cleanup --limit 5
npx buntubase cron disable ping                # off; the job and its history stay
npx buntubase cron enable ping
npx buntubase cron delete ping --yes
```

`run --wait` exits with `1` when the run failed or timed out, so it works as a check in CI. `list`, `show` and `runs` take `--json`. `show` prints the names of a job's headers, never their values. `delete` asks first unless you pass `--yes`.

The artisan spelling works: `make:cron <name>`.
