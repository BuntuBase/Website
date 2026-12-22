---
title: "Run without Docker"
description: "Run BuntuBase on a machine with Rust, Node, Postgres and Redis, for development or a bare-metal install."
short: "Without Docker"
---

For development or a bare-metal install. You need:

- Rust 1.99 or newer, Node.js 22 (for the dashboard assets), PostgreSQL and Redis running.
- Bun, for Edge Functions. `pg_dump`, `pg_restore` and `psql` of the same major version as your
  cluster (or newer), for backups.
- For point in time recovery: PostgreSQL server binaries (`PITR_PG_BIN`) and
  [WAL-G](https://github.com/wal-g/wal-g) (`PITR_WALG_BIN`). The Docker image builds WAL-G v3.0.9
  from source because newer versions need an S3 feature that many S3-compatible stores lack.

```bash
cp .env.example .env
npm ci && npm run build                     # the dashboard, into public/build
cargo build --release
```

Set `PLATFORM_JWT_SECRET` in `.env` (32 or more random characters), and `DATABASE_URL` and
`REDIS_URL` for your services. Then:

```bash
./target/release/buntubase key:generate      # fills APP_KEY
./target/release/buntubase migrate --force
./target/release/buntubase serve
./target/release/buntubase queue:work        # second terminal: provisions projects
./target/release/buntubase schedule:work     # third terminal: scheduled backups
```

The Postgres role in `DATABASE_URL` needs `CREATEDB` and `CREATEROLE` (a superuser also grants
`BYPASSRLS` to each project's service role). To keep project databases on another cluster, set
`DATA_PLANE_DATABASE_URL`.

Edge Functions run as child processes of the server unless `FUNCTIONS_RUNNER_URL` is set, and
that mode is refused with `APP_ENV=production`. For production, run the separate
`functions-runner` binary and set `FUNCTIONS_RUNNER_URL` and `FUNCTIONS_RUNNER_TOKEN` (see
`.env.example`).
