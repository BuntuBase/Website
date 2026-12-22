---
title: "Status and roadmap"
description: "What is done, what is only approximate, and what BuntuBase deliberately does not do."
---

BuntuBase is usable and still growing. It is built for a team that hosts it for itself, so the sections below are plain about where it is thin.

## What works

- Platform: accounts, organizations with three roles and invitations, projects, API keys, audit log, quotas, request logs and Prometheus metrics.
- Per project: its own Postgres database, REST with RLS, RPC, SQL editor and migrations, authentication (password, magic link, passkeys, anonymous, social and custom providers, third-party tokens, multi-factor, hooks, OAuth server), storage with image transforms and resumable uploads, realtime, Edge Functions, backups with point in time recovery, and MCP.
- A dashboard, the `@buntubase/sdk` TypeScript client with server-side rendering helpers, and the `buntubase` command line.

## What is approximate

- **Usage numbers.** Egress and ingress are HTTP body bytes, not database bytes. Streamed bodies without a length count as zero, and Postgres wire traffic and WebSocket frames are not measured.
- **Request logs can be lost.** They are buffered in memory for a few seconds. A crash loses them, a full buffer drops new entries, and a failed write drops that batch. Drops are visible in `/metrics`.
- **Quota counters** are per UTC day or month in the cache. With Redis they are shared; with a per-instance cache they are per instance. A cache failure lets the request through.
- **Metrics** are per instance and reset on restart. There is no aggregation across instances.
- **Embedded relations in REST** cover foreign keys up to three levels. Not supported: filtering or ordering by an embedded column, `!inner`, spreading, and many-to-many by join table name.
- **The function sandbox** is namespaces, `chroot` and limits, not a virtual machine, and memory is an address-space limit, not a cgroup.
- **Image transforms** are not cached on the server and WebP output is lossless.
- **Point in time recovery** is one host and one process per opted-in project.
- **Test coverage has gaps.** The storage tests run against a fake disk, so a real S3 is not covered by the test suite, and the passkey calls of the SDK are checked in the server's tests, not in a browser run. Try your own setup before you rely on it.

## What is not planned

- **Logical decoding for realtime.** It needs `wal_level=logical` and a replication slot per project; an unread slot also makes Postgres keep WAL until the disk fills. The trigger-based change feed already delivers inserts, updates, deletes and old rows.
- **`npm install` or bundling for functions on the server.** Install scripts, registry access and shared caches between projects are the risk. Bundle with `bun build` where you deploy from.
- **Warm function processes.** A reused process keeps globals and handles between calls and breaks the per-invocation isolation.
- **cgroup limits for functions.** They need a delegated cgroup, which an unprivileged container does not have. Use Docker or Kubernetes limits on the whole container.
- **Postgres wire byte accounting.** BuntuBase is not in the middle of direct Postgres connections. Database growth is covered by the `database_bytes` quota instead.
- **Billing.** BuntuBase is free. There are no plans, prices or invoices.
