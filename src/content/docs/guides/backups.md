---
title: "Backups and recovery"
description: "Manual and scheduled backups, restoring in place or into a new project, and point in time recovery with WAL-G."
---

Backups are per project, under **Database > Backups**. There are two layers: ordinary backups, which are `pg_dump` files, and optional point in time recovery, which lets you roll a project back to a specific second.

## Backups

Take one on demand, or set a schedule. A schedule is a cron expression in UTC, per project, no more often than every five minutes. The instance default comes from `BACKUPS_SCHEDULE`, and the `scheduler` container runs the schedule. Each backup records its kind: manual, scheduled, before a migration, before a restore, and so on. `BACKUPS_KEEP` sets how many are kept.

Backups are staged on disk and, with `BACKUPS_STORAGE=true` or when a project ticks "Store backups here too", uploaded to S3 under `backups/<ref>/`. That is RustFS in the Compose stack, or the project's own S3 if it connected one.

## Restore

- **In place.** The backup is loaded into a scratch database that then replaces the project's database. A safety backup of the current state is taken first, so you can undo a restore. Administrators and Owners can restore.
- **Into a new project.** Creates a second project from a backup and leaves the original alone. Useful for testing a restore or branching off a copy. [Cron jobs](/docs/guides/cron-jobs/) that came with the backup are paused in the copy, so it does not repeat what the original does; turn on the ones you want.

Restoring needs the same `APP_KEY` the backup was made with, because encrypted settings travel with it.

## Point in time recovery

Dumps cannot be replayed to an arbitrary moment. WAL, the write-ahead log, can, but WAL cannot be split per database. So turning on point in time recovery (PITR) moves the project from the shared cluster to a Postgres of its own, a child process of the app, that archives its WAL.

- [WAL-G](https://github.com/wal-g/wal-g) does the work: `wal-push` archives WAL, a base backup is taken daily (a complete one, then deltas with only the changed pages), everything is compressed with zstd, and `BACKUPS_KEEP` sets retention.
- **Roll back** to a second you choose. BuntuBase fetches the newest base backup from before it, replays WAL to the target, and swaps the result in. A normal dump of the state before the rollback is taken first.
- WAL and base backups are written to the same S3 as the project's backups, or to `PITR_DIR` on disk when remote backups are off. If a project changes its backup storage, a new history starts there and a complete base backup is taken.
- **Turning it off** moves the project back to the shared cluster. You lose the WAL history, not the data.

The Docker image builds WAL-G v3.0.9 from source: newer versions need an S3 feature that many S3-compatible stores lack.

### What PITR costs and cannot do

- It is one host: the clusters are local processes, one per opted-in project.
- Storage files are not part of any backup, because they live in S3, not in the database.
- Each opted-in project uses more memory and disk than a project on the shared cluster.

## Keeping backups healthy

Problems are emailed to the owners and administrators of the organization: a failed scheduled backup, PITR that stops archiving, a failed restore test. A weekly restore test proves that the newest backup can actually be restored, which is the only proof a backup is good. This needs working [email](/docs/self-hosting/configuration/#email-smtp).

Also back up the install itself: see [running and updating](/docs/self-hosting/operations/#data-secrets-and-backups-of-the-install).
