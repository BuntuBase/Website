---
title: "Running and updating"
description: "What each container does, where your data and secrets live, and how to update."
short: "Running and updating"
---

## What runs

| Service | Role |
|---|---|
| `app` | The dashboard and every API (`/v1/platform`, the project APIs, Realtime, MCP). Port `8000`. |
| `worker` | The queue: creates and drops each project's database, runs long jobs. Keep it running. |
| `scheduler` | Scheduled backups, [Cron Jobs](/docs/guides/cron-jobs/) and housekeeping. |
| `migrate` | Applies database migrations on each `up`, then exits. |
| `functions-runner` | Runs Edge Functions (Bun), one sandboxed process per call. It has no database, Redis or S3 access. |
| `postgres` | Postgres 18 with PostGIS available (off until a project enables it). Holds the control database and one database per project. |
| `redis` | Cache, rate limits, queue, sessions and Realtime fan-out. |
| `rustfs` | S3-compatible storage for project files and backups. |
| `init` | Creates the Postgres and RustFS passwords on first start, then exits. |

## Data, secrets and backups of the install

State lives in Docker volumes: `pgdata18` (all databases), `rustfsdata` (files and backups),
`secrets` (the generated passwords), `redisdata`, `backups`, `pitr` and `runner-auth`.

- **Keep `APP_KEY` and `PLATFORM_JWT_SECRET` safe and never change them on a running install.**
  `APP_KEY` encrypts stored secrets (project JWT secrets, two-factor secrets, S3 credentials).
  Without the same key that data cannot be read, even from a restored database.
- Read the generated Postgres password if you need it:
  `docker compose -f docker-compose.release.yml run --rm init cat /secrets/postgres_password`.
  To choose your own, set `POSTGRES_PASSWORD`, `RUSTFS_ACCESS_KEY` and `RUSTFS_SECRET_KEY` in
  `.env.docker` before the first start.
- Per project, use **Database > Backups** in the dashboard: manual and scheduled backups,
  restore, restore to a new project, and optional point in time recovery. They are stored in
  RustFS (or your own S3).
- To protect the whole install, also back up the Docker volumes, or at least the Postgres data
  (`pg_dumpall` of the `postgres` service) and `rustfsdata`, together with `.env.docker`.

## Update

```bash
docker compose -f docker-compose.release.yml --env-file .env.docker pull
docker compose -f docker-compose.release.yml --env-file .env.docker up -d
```

The `migrate` service applies new migrations before the app starts. Read the release notes
first; a change that needs manual steps has its own page, such as
[the Postgres upgrade guide](/docs/self-hosting/upgrade-postgres/) for the move from Postgres 16 to 18. When you build
from source, run `git pull` and `docker compose --env-file .env.docker up --build -d`.
