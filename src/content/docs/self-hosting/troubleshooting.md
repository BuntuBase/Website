---
title: "Troubleshooting"
description: "Fixes for the usual problems: the app does not start, a project stays in provisioning, no emails, the functions runner exits, ports and login loops."
---

**The app does not start or restarts.** `docker compose logs app migrate`. A missing `APP_KEY`
or `PLATFORM_JWT_SECRET` stops compose before anything runs. `PLATFORM_JWT_SECRET` must be at
least 32 characters.

**A project stays in "Provisioning" or fails.** The `worker` creates the project's database.
Check `docker compose logs worker`. Also check that the Postgres role can create databases and
roles (it can in the compose stack).

**No emails arrive.** With the default `MAIL_MAILER=log` emails are only written to the log.
Set SMTP as above and run `mail:test`.

**Edge Functions runner does not start** (log: `the sandbox doesn't work here`, for example
`unshare: cannot change root filesystem propagation: Permission denied`). The `functions-runner`
container checks its sandbox on start and exits if namespaces do not work on the host: it never
runs functions unisolated, and Docker keeps restarting it. Compose already sets
`seccomp=unconfined`, `apparmor=unconfined` (Docker's default AppArmor profile denies `mount`),
`systempaths=unconfined` and `CAP_SETFCAP` for it. Read its log: `docker compose logs
functions-runner` (on Dokploy: the container's log). If it still exits:

- On Ubuntu 24.04 or newer the kernel also restricts user namespaces for programs that no
  AppArmor profile allows. Check `sysctl kernel.apparmor_restrict_unprivileged_userns`; when it is
  `1`, set it to `0` and keep it across reboots:

  ```bash
  sudo sysctl -w kernel.apparmor_restrict_unprivileged_userns=0
  echo 'kernel.apparmor_restrict_unprivileged_userns=0' | sudo tee /etc/sysctl.d/60-buntubase.conf
  ```

  This is a setting for the whole host, not only this container. If you would rather not change
  it, load an AppArmor profile that allows `mount` and `userns` and name it in
  `FUNCTIONS_RUNNER_APPARMOR`.
- Check that `sysctl user.max_user_namespaces` is above `0`, and on Debian that
  `kernel.unprivileged_userns_clone` is `1`.
- A fix in the compose file needs a redeploy (`up -d`) to recreate the container.

**`Bind for 127.0.0.1:9001 failed: port is already allocated` (or `:8000`).** Another container
or process on the host uses that port: `ss -ltnp | grep 9001`, `docker ps | grep 9001`. On Dokploy
use `docker-compose.dokploy.yml`, which publishes no host port. Elsewhere, stop what holds the
port, or change the host side of `ports:` in your compose file.

**Pulling the image is denied.** The package is private. Log in with `docker login ghcr.io` as
described above, or make the package public.

**Dashboard login loops or links point to `localhost`.** `APP_URL` does not match the address in
the browser, or the proxy does not pass `X-Forwarded-Proto` and `Host`. Fix `APP_URL` and see
[HTTPS and a reverse proxy](/docs/self-hosting/reverse-proxy/).

**Health check.** `curl http://localhost:8000/up` answers `200` when the app is up.
