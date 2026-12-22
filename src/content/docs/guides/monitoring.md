---
title: "Logs, usage and quotas"
description: "Request logs, usage charts, per-project quotas, Prometheus metrics and the job dashboard, and what they do and do not measure."
---

## Request logs

Under **Logs** each project lists its requests, newest first, filtered by service (`auth`, `rest`, `storage`, `realtime`, `functions`, `other`), status and method. A row holds the method, the path **without its query string**, status, latency, the key role and the service. No headers, bodies, keys or tokens are stored. The same data is available from `GET /v1/project/ops/logs` with a Private key.

Logs are kept in memory for a few seconds and then written in batches, so a crash can lose the newest ones, and a full buffer drops entries. Retention is `OPS_LOG_RETENTION_DAYS` and `OPS_LOG_MAX_ROWS`. Only routes with a resolved project are logged; requests refused before the gateway knows the project show only in `/metrics`.

## Usage

The project **Overview** charts requests, errors, ingress and egress bytes, function invocations and compute time, realtime connections and messages, and uploaded bytes, per hour for 24 hours or per day for 30 days. Ingress and egress are HTTP body sizes, not Postgres wire bytes, and a streamed body without a length counts as zero.

## Quotas

Every project has limits. Instance defaults come from the `QUOTA_*` settings, `0` means unlimited, and an Owner can lower them per organization. The environment value is the ceiling: an organization cannot go above it.

| Quota | What happens at the limit |
|---|---|
| `requests_per_day`, `requests_per_month` | `429` |
| `function_invocations_per_day` | `429` |
| `egress_bytes_per_month` | `429` (only bodies of known size count) |
| `storage_bytes` | `403` on upload |
| `database_bytes` | `403` on REST inserts, updates and RPC. Reads, deletes and SQL still work so you can free space. |
| `realtime_connections` | `429` on the WebSocket |

Counters are per UTC day or month, kept in the cache; with Redis they are shared by every instance. If the cache or database fails, the request is let through rather than refused. The [ops API](/docs/api/ops/#quotas-on-the-data-plane) lists the exact answers.

## Metrics for Prometheus

Set `OPS_ADMIN_TOKEN` (16 characters or more) and scrape `/metrics` with it as a bearer token. Without it, `/metrics` and the `/v1/admin/*` API answer `403`. The series cover HTTP requests and latency by service, function invocations by outcome, realtime connections and messages, jobs processed and queued, quota rejections, and the log buffer. Metrics are per instance and reset on restart, so scrape every instance.

```yaml
scrape_configs:
  - job_name: buntubase
    authorization: { credentials: "<OPS_ADMIN_TOKEN>" }
    static_configs: [{ targets: ["app:8000"] }]
```

## Jobs

The platform's own jobs, creating and dropping project databases, run on a queue. A read-only job dashboard in the admin API shows queue sizes, failed jobs and project counts by status, and can retry or forget a failed job. If a project stays in provisioning, check the `worker` container's log first.
