---
title: "Cron Jobs API"
description: "Create, change, run and read the history of scheduled jobs over HTTP."
---

Jobs that run SQL, an Edge Function or an HTTP request on a schedule. Paths sit under `/v1/project` and need the `service_role` key (else `403`).

## Endpoints

| Method | Path | Body / result |
|---|---|---|
| GET | `/cron` | `{jobs: [job], limits}`, by name |
| POST | `/cron` | a job input → `201` job. A name that exists is `409`; an invalid job is `422` |
| GET | `/cron/{name}` | job with `upcoming` (the next five runs), or `404` |
| PATCH | `/cron/{name}` | any of the input fields. `name` renames the job. `{"active": false}` turns it off |
| DELETE | `/cron/{name}` | `204`; the history goes too |
| POST | `/cron/{name}/run` | `{run_id, status: "running"}`; `409` while the job is running |
| GET | `/cron/_runs?job=&status=&limit=&before=` | `{runs: [run]}`, newest first. `before` is a run id, for the next page |
| POST | `/cron/_preview` | `{schedule}` → `{valid, next: [unix seconds]}` or `{valid: false, error}` |

## A job

```json
{
  "id": 3,
  "name": "daily-digest",
  "schedule": "30 6 * * 1-5",
  "type": "function",
  "function": "send-digest",
  "method": "POST",
  "path": "daily",
  "headers": {},
  "body": "{\"audience\":\"all\"}",
  "active": true,
  "timeout_seconds": 60,
  "next_run": 1798007400,
  "last_run": { "id": 41, "status": "succeeded", "trigger": "schedule", "started_at": 1797921000, "duration_ms": 152, "message": "HTTP 200 · {\"ok\":true}" },
  "running": false,
  "created_at": 1797934925,
  "updated_at": 1797934925
}
```

`type` is `sql` (with `sql`), `function` (with `function`, `method`, `path`, `headers`, `body`) or `http` (with `url`, `method`, `headers`, `body`). Times are Unix seconds. `next_run` is `null` for a job that is off.

An input has `name` and `schedule` and says what it does with exactly one of `sql`, `function` or `url` (`type` is inferred; a field that doesn't belong to the type is `422`). The rest is optional: `method` (default `POST`), `path`, `headers` (an object, at most 20), `body` (text, or any JSON, which is sent as JSON; at most 64 KB), `timeout_seconds` and `active` (default `true`).

- Names are `[A-Za-z0-9][A-Za-z0-9._-]{0,62}`.
- A schedule has five fields, in UTC, and may not fire more often than `CRON_MIN_INTERVAL` (never under a minute).
- `timeout_seconds` is 1 to `CRON_MAX_TIMEOUT` (default 600); without it `CRON_DEFAULT_TIMEOUT` (60).
- A function must exist. A URL must start with `http://` or `https://` and may not point to a private address.
- A project has at most `CRON_MAX_JOBS` jobs (50).

## A run

```json
{ "id": 41, "job_id": 3, "job": "daily-digest", "trigger": "schedule", "status": "failed",
  "message": "HTTP 500 · boom", "started_at": 1797921000, "finished_at": 1797921001, "duration_ms": 152 }
```

`trigger` is `schedule` or `manual`. `status` is `running`, `succeeded`, `failed`, `timeout` or `skipped` (the previous run was still going). `message` is the database error, the start of the answer, or why it failed. The newest `CRON_RUN_HISTORY` runs of a job are kept.

## In SQL

The same jobs are rows of `cron.job`, which only the `service_role` can use:

```sql
select cron.schedule('nightly', '0 3 * * *', $$ delete from sessions where expires_at < now() $$);   -- optional 4th argument: timeout in seconds
select cron.schedule_function('digest', '30 6 * * 1-5', 'send-digest', '{"audience": "all"}'::jsonb);  -- body, method, path, timeout
select cron.schedule_http('ping', '*/5 * * * *', 'https://example.com/up', 'GET');                    -- method, headers, body, timeout
select cron.unschedule('ping');
select * from cron.job_run_details order by runid desc limit 20;
```
