---
title: "Upgrade Postgres 16 to 18"
description: "Move an existing Compose install from Postgres 16 to 18 with a dump and restore."
short: "Upgrade Postgres"
---

Postgres major versions cannot share a data directory, so changing the image
is not enough. Compose now uses `postgis/postgis:18-3.6` with a **new volume**
(`pgdata18`). The old `pgdata` volume (Postgres 16) is left untouched, so you
can roll back until you delete it. Redis (`8.12.1`) and RustFS (`1.0.7`) are
pinned to exact tags; bump them on purpose, never with `latest`.

If the data is only for testing, skip all of this: `docker compose down`,
then `docker compose up --build` starts empty on 18.

## Before you start

1. Back up. Dashboard > Database > Backups for each project, or `pg_dumpall` below.
2. **Projects with PITR**: each runs its own Postgres 16 child process in the
   `pitr` volume, and that data directory does not start on 18. For every such
   project turn PITR off first (Backups > Point in time recovery > Disable,
   `DELETE /projects/{ref}/backups/pitr`), which moves it back to the shared
   cluster. Do this while the old stack (16) is still running. You lose the
   WAL history, not the data. Take a fresh backup after disabling.

## Dump and restore (the platform and every project database)

With the old stack (Postgres 16) still up:

```sh
docker compose up -d postgres
docker compose exec -T postgres pg_dumpall -U buntubase > dump16.sql
docker compose down            # keeps the volumes
```

Update the repo (new `docker-compose.yml`), then start only Postgres 18 and load:

```sh
docker compose up -d postgres  # empty cluster on the pgdata18 volume
docker compose exec -T postgres psql -U buntubase -d postgres < dump16.sql
docker compose up --build -d
```

`pg_dumpall` includes roles, so project roles and passwords carry over. Errors
saying that role `buntubase` already exists are harmless. Check the
dashboard, then re-enable PITR per project (a new cluster on 18).

When all is well, remove the old data: `docker volume rm <project>_pgdata`.

## Not using Compose

Install `postgresql-18` (and `postgresql-18-postgis-3` for PostGIS) and use
`pg_upgrade --link` or the dump/restore above. Set `PITR_PG_BIN` to
`/usr/lib/postgresql/18/bin`.

## PostGIS

PostGIS is installed but not enabled anywhere. A project turns it on under
Database > Extensions (`postgis`, `postgis_raster`, `postgis_topology`).
The app image has `postgresql-18-postgis-3` too, so PITR projects can do the same.
