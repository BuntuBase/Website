---
title: "Ops API"
description: "Quotas on the data plane, project logs and usage, the admin API and Prometheus metrics."
---

## Quotas on the data plane

Every project has limits (instance defaults from `QUOTA_*`, or its own set by
an admin; `0` = unlimited). Going over answers:

| Status | When |
|---|---|
| `429` | the project used `requests_per_day` gateway requests today (UTC); every `/v1/project/*` and `/v1/functions/*` call counts, except `/v1/project/ops/*` |
| `429` | the project used `function_invocations_per_day` invocations today (UTC) |
| `403` | an upload would take stored bytes past `storage_bytes` (stored + `Content-Length`) |
| `429` | the realtime socket would pass `realtime_connections` (same answer as `REALTIME_MAX_CONNECTIONS`) |
| `429` | the project used `requests_per_month` gateway requests this UTC calendar month |
| `429` | the project's response bodies this UTC month passed `egress_bytes_per_month`. Only bodies of known size count (JSON, anything with `Content-Length`); a streamed body without one counts 0, and the response that crosses the line is still sent |
| `403` | on `POST`/`PATCH /rest/{table}` and `POST /rpc/{fn}` when the project database (`pg_database_size`) is past `database_bytes`. Reads, `DELETE` and `/sql` still work so the owner can free space. The size is measured at most every 30 s, so a burst can overshoot |

The body is `{"message": "..."}` and says which quota it was.

## Project logs and usage (`service_role` key only, else `403`)

| Method | Path | Notes |
|---|---|---|
| GET | `/project/ops/logs` | Request logs, newest first. Query: `service` (`auth`, `rest`, `storage`, `realtime`, `functions`, `other`), `status`, `min_status`, `method`, `since`, `until` (RFC 3339), `limit` (1–500, default 50), `before` (a log id). → `{data, next_before}` |
| GET | `/project/ops/usage` | Usage. Query: `period` (`hour` default, last 24 h; `day`, last 30 days), `since`, `until`. → `{period, data: [{period, metrics}], totals, current}` |

A log row is `{id, method, path, status, latency_ms, role, service,
created_at}`. The path has no query string; no headers, bodies, keys or
tokens are stored. Pass `next_before` as `before` for the next page.

Usage metrics: `requests`, `errors` (5xx), `ingress_bytes`, `egress_bytes`,
`function_invocations`, `function_ms`, `realtime_connections` (opened),
`realtime_messages`, `storage_upload_bytes`. `current` is
`{limits, used: {requests_today, function_invocations_today, storage_bytes,
realtime_connections}}`; `storage_bytes` is `null` when the project database
can't be reached. See [status](/docs/status/) for what these do and do not measure.

Reading logs or usage first writes what is still buffered, so it is current.

## Admin (`Authorization: Bearer <OPS_ADMIN_TOKEN>`)

Without `OPS_ADMIN_TOKEN` set, every admin route and `/metrics` answers
`403`; a missing or wrong token gets `401`. `{project}` is the project ref.

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/projects/{project}/logs` | Same as `/project/ops/logs` |
| GET | `/admin/projects/{project}/usage` | Same as `/project/ops/usage` |
| GET | `/admin/projects/{project}/quotas` | `{overrides, defaults, effective}` |
| PUT | `/admin/projects/{project}/quotas` | Partial: any of `requests_per_day`, `requests_per_month`, `storage_bytes`, `database_bytes`, `function_invocations_per_day`, `egress_bytes_per_month`, `realtime_connections`. A number sets it (`0` = unlimited), `null` goes back to the default, a missing field stays. Unknown fields or negatives → `422`. Applies within seconds. |
| GET | `/admin/jobs` | `{connection, queue, sizes: {pending, delayed, reserved, oldest_pending} or null, processed_since_start: [{job, outcome, count}], failed: {total, by_job}, projects_by_status}` |
| DELETE | `/admin/jobs/failed/{id}` | Forget one failed job (`204`, `404` if unknown). |
| POST | `/admin/jobs/failed/{id}/retry` | Put one failed job back on its queue by running the application's own `queue:retry <id>` command (`{retried: id}`; `404` if unknown, `502` with the command's last error line if it fails). The server binary must be able to start with the same environment. |
| GET | `/admin/jobs/failed` | Failed jobs, newest first: `{id, job_id, name, connection, queue, error, failed_at}`. Query: `project` (ref), `limit`, `before`. → `{data, next_before}` |

The job dashboard is read-only.

## Metrics

`GET /metrics` (no `/v1` prefix, same bearer token) returns the Prometheus
text format (`text/plain; version=0.0.4`). Per instance, since start:

| Series | Type | Labels |
|---|---|---|
| `buntubase_http_requests_total` | counter | `service`, `status` |
| `buntubase_http_request_duration_seconds` | histogram | `service` |
| `buntubase_function_invocations_total` | counter | `outcome` (`ok`, `error`, `timeout`, `unavailable`) |
| `buntubase_function_runtime_seconds_total` | counter | |
| `buntubase_realtime_connections` | gauge | open on this instance |
| `buntubase_realtime_connections_opened_total` | counter | |
| `buntubase_realtime_messages_total` | counter | |
| `buntubase_jobs_processed_total` | counter | `job`, `outcome` |
| `buntubase_queue_jobs` | gauge | `state` (`pending`, `delayed`, `reserved`); only when the driver reports sizes |
| `buntubase_quota_rejections_total` | counter | `quota` |
| `buntubase_ops_log_buffer_entries` | gauge | |
| `buntubase_ops_log_entries_dropped_total` | counter | |
| `buntubase_ops_flush_errors_total` | counter | |

`service` is `platform`, `auth`, `rest`, `storage`, `realtime`, `functions`,
`ops` or `other`.

Example scrape config:

```yaml
scrape_configs:
  - job_name: buntubase
    authorization: { credentials: "<OPS_ADMIN_TOKEN>" }
    static_configs: [{ targets: ["app:8000"] }]
```
