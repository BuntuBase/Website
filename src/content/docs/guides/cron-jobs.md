---
title: "Cron Jobs"
description: "Run SQL, call an Edge Function or send an HTTP request on a schedule, with a run history, a Run now button and limits that keep one job from hurting the rest."
---

A cron job runs something for you on a schedule: a SQL statement, an [Edge Function](/docs/guides/edge-functions/), or an HTTP request. Clear out old rows every night, send a digest every weekday morning, ping a service every five minutes.

Open **Cron Jobs** in the sidebar, under Edge Functions. The page lists the jobs with their schedule, when each runs next and how the last run went. A job has an on/off switch and a **Run now** button, and its page shows the next runs and the **history** of past runs: status, duration and the error or answer.

## What a job does

| Type | What runs |
|---|---|
| **SQL** | One or more statements, as the project's `service_role`, in one transaction. The history shows `Completed. 3 rows affected.` for a single statement, or the database error. |
| **Edge Function** | A call to one of the project's functions, with the method, path, headers and body you set. It counts as done on a `2xx` answer; the history keeps the start of the answer. |
| **HTTP request** | A request to a public address. It counts as done on a `2xx` answer. Redirects are not followed, and addresses that resolve to a private network are refused, like every outgoing call of the platform. |

Requests carry `X-BuntuBase-Cron-Job` (the job's name), so the receiver knows who is calling. HTTP requests also carry `X-BuntuBase-Project`.

## The schedule

A schedule is a cron expression with five fields, in **UTC**: minute, hour, day of month, month and day of week.

| Schedule | Means |
|---|---|
| `*/5 * * * *` | every 5 minutes |
| `0 * * * *` | every hour, on the hour |
| `0 3 * * *` | every day at 03:00 UTC |
| `30 6 * * 1-5` | weekdays at 06:30 UTC |
| `0 8 1 * *` | the first of each month at 08:00 UTC |

The create form previews the next runs as you type, in UTC and in your own time zone. The scheduler looks once a minute, so a job never runs more often than that, and a schedule that would run closer together than the server allows (`CRON_MIN_INTERVAL`) is refused.

## Create a job

Press **Create job**. Give it a name (letters, digits, `.`, `_` and `-`), pick a schedule, choose what it does and set a timeout. A job can also be made in other ways, and they all end up as the same row, so they show up everywhere:

```sql
-- in the SQL editor or a migration, like pg_cron
select cron.schedule('nightly-cleanup', '0 3 * * *', $$ delete from sessions where expires_at < now() $$);
select cron.schedule_function('daily-digest', '30 6 * * 1-5', 'send-digest', '{"audience": "all"}');
select cron.schedule_http('ping', '*/5 * * * *', 'https://example.com/up', 'GET');
select cron.unschedule('ping');
```

Scheduling a name that exists replaces that job and turns it on. `cron.schedule`, `schedule_function` and `schedule_http` also take a timeout in seconds as their last argument.

- **Command line.** `buntubase make:cron nightly-cleanup --schedule "0 3 * * *" --sql "..."` writes the migration (see [Cron Jobs in the CLI](/docs/cli/cron/)).
- **SDK.** `bb.admin.cron.create({ ... })` with a Private key (see the [Admin](/docs/sdk/overview/#admin) section).
- **API.** `POST /v1/project/cron` (see the [Cron Jobs API](/docs/api/cron/)).
- **MCP.** The `list_cron_jobs`, `create_cron_job`, `update_cron_job`, `delete_cron_job`, `run_cron_job` and `get_cron_runs` tools, in the Cron Jobs group of the [MCP page](/docs/guides/mcp/). The ones that change something stay off while MCP is read only.

Jobs live in the project's own database, in the `cron` schema (`cron.job` and `cron.job_run_details`, the names pg_cron uses). That means they are in your [backups](/docs/guides/backups/), in point in time recovery, and in anything you copy with `pg_dump`. Only the `service_role` can read or change them. The `cron` schema is hidden from the table editor.

## Safeguards

- **No overlap.** A job never runs twice at the same time, on any scheduler process. If a run is still going when the next one is due, the next one is recorded as **Skipped**, and **Run now** answers `409`.
- **Timeout.** Every run has one (60 seconds by default, at most `CRON_MAX_TIMEOUT`, 600 by default). A SQL job is stopped with `statement_timeout`; the others when the time is up. The history says **Timed out**.
- **Limits per project.** At most `CRON_MAX_JOBS` jobs (50), `CRON_PROJECT_CONCURRENT` runs at once (4) per scheduler process, and `CRON_MAX_CONCURRENT` runs at once in all (16). The newest `CRON_RUN_HISTORY` runs of each job are kept (100).
- **Survives a restart.** If the scheduler stops in the middle of a run, the run is marked **Failed** with a message that says so, and the job runs again on its next turn. Nothing is resumed.
- **Off switch.** `CRON_ENABLED=false` keeps every job but starts none.

## Things to know

- **Times are UTC.** The page shows run times in your own time zone, the schedule is always UTC.
- **The `scheduler` service must run.** In the compose stack it does. In a [bare metal](/docs/self-hosting/bare-metal/) install run `buntubase schedule:work`. Each minute it starts a process that stays until the runs it started have finished.
- **Restoring into a new project pauses the jobs** that came with the backup. A copy must not send the same emails as the original; turn the ones you want back on.
- **A function job needs the functions runner** from the scheduler's side too. The compose files already connect the `scheduler` service to it.
- **Jobs that write secrets.** A job's headers and body are saved in the database, and migrations are committed, so keep tokens out of them. Call an Edge Function instead, and keep the token in its [secrets](/docs/guides/edge-functions/#secrets).
