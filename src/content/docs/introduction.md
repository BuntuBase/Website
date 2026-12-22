---
title: "Introduction"
description: "What BuntuBase is, what each project gets, and how this documentation is organized."
---

BuntuBase is a Backend-as-a-Service that you host yourself. It gives every project its own Postgres database, a REST API over its tables, user sign in, file storage, realtime channels, serverless functions and an MCP server for AI agents, and a dashboard to manage all of it. It is free and open source under the MIT license.

It is built on [`laravel-rust`](https://crates.io/crates/laravel-rust) (Axum), with PostgreSQL as the source of truth and Redis for cache, rate limits and queues. One Rust binary serves the dashboard and every API, and the whole stack starts from one Docker Compose file.

> **Note**
>
> BuntuBase is usable and still growing. It is built for a team that hosts it for itself. The [status page](/docs/status/) says what is done, what is only approximate and what is not planned.

## What a project gets

Creating a project queues a job that creates a Postgres database named `bb_<ref>`, with its own roles and connection limits, so projects on one cluster stay apart. Then:

| Piece | What it does | Read |
|---|---|---|
| Database | REST over tables and views with filters, embedded relations and RPC. Every request runs as the caller's Postgres role, so row level security decides what they see. | [Database](/docs/guides/database/) |
| Authentication | Email and password, magic links, email codes, passkeys, anonymous sign in, social and custom OAuth providers, multi-factor, auth hooks, and an OAuth server of its own. | [Authentication](/docs/guides/authentication/) |
| Storage | Buckets with size and type limits, access rules written as RLS policies, signed URLs, image transforms and resumable uploads. | [Storage](/docs/guides/storage/) |
| Realtime | WebSocket channels with broadcast, presence and a Postgres change feed that follows row level security. | [Realtime](/docs/guides/realtime/) |
| Edge Functions | TypeScript or JavaScript handlers on Bun, with versions, rollback, secrets and logs. | [Edge Functions](/docs/guides/edge-functions/) |
| Cron Jobs | SQL, Edge Functions and HTTP requests on a schedule, with a run history, Run now and limits. | [Cron Jobs](/docs/guides/cron-jobs/) |
| Backups | Scheduled and manual backups, restore in place or into a new project, and point in time recovery. | [Backups](/docs/guides/backups/) |
| MCP | A Model Context Protocol server whose tools are generated from the project. | [MCP](/docs/guides/mcp/) |

Around the projects, BuntuBase has organizations with Owner, Administrator and Developer roles, an audit log, per-project quotas, request logs and a Prometheus endpoint.

## How these docs are organized

- **Start** here, then follow the [quickstart](/docs/quickstart/) to install BuntuBase and make a first query. [Concepts](/docs/concepts/) explains organizations, projects, keys and roles.
- **Self-hosting** covers installing, configuring, running and updating an instance.
- **Guides** explain each part of a project and how to use it.
- **JavaScript SDK** and **Command line** document `@buntubase/sdk` and the `buntubase` command.
- **API reference** lists every HTTP route, for any language.
- **About** describes the [architecture](/docs/architecture/) and the [status](/docs/status/) of the project.

## What you need

A Linux host with Docker and Docker Compose v2 is enough to run everything. The published image is built for `linux/amd64`; on other architectures you build from source. Details are on the [install page](/docs/self-hosting/install/).
