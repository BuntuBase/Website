---
title: "Install with Docker"
description: "Install BuntuBase with Docker Compose from the published image or by building from source, then create your first account."
short: "Install"
---

BuntuBase runs as a Docker Compose stack: the BuntuBase app (one Rust binary that serves the dashboard and the API), a queue worker, a scheduler, a separate Edge Functions runner, and the services it depends on: Postgres, Redis and RustFS for S3-compatible storage. This page covers a first install. The pages after it cover [configuration](/docs/self-hosting/configuration/), a [reverse proxy](/docs/self-hosting/reverse-proxy/), [Dokploy](/docs/self-hosting/dokploy/), [updates](/docs/self-hosting/operations/) and [troubleshooting](/docs/self-hosting/troubleshooting/).

## Requirements

- A Linux host (or a machine) with Docker and Docker Compose v2 (`docker compose version`).
- The release image is built for `linux/amd64` only. On an ARM host, build from source instead.
- Port `8000` free for the app. The RustFS console listens on `127.0.0.1:9001` only. (The
  [Dokploy](/docs/self-hosting/dokploy/) compose file publishes no host port at all.)
- Enough RAM for Postgres, Redis, RustFS and the app. There is no measured minimum: start with
  2 vCPU and 2 GB and watch it as you add projects (each project is its own Postgres database).
- For Edge Functions: a host where the runner container may use unprivileged user namespaces
  (see [troubleshooting](/docs/self-hosting/troubleshooting/)).

## Install from the release image

This is the quickest way. It uses `docker-compose.release.yml`, which is the same stack as
`docker-compose.yml` but pulls the image published by the **Release** workflow
(`ghcr.io/buntubase/buntubase`) instead of building it. You only need two files from the
repository: `docker-compose.release.yml` and `.env.docker.example`.

1. Get the files (clone the repository, or copy those two files to an empty directory on the host).

2. If the package is private, log in to GitHub Container Registry first. Use a personal access
   token with the `read:packages` scope:

   ```bash
   echo "$GITHUB_TOKEN" | docker login ghcr.io -u <your-github-user> --password-stdin
   ```

   A new package is private while the repository is private. To make it public: GitHub > the
   BuntuBase organization > Packages > `buntubase` > Package settings > Change visibility.

3. Create the settings file and fill in the two secrets:

   ```bash
   cp .env.docker.example .env.docker
   echo "APP_KEY=base64:$(openssl rand -base64 32)"
   echo "PLATFORM_JWT_SECRET=$(openssl rand -hex 32)"
   ```

   Paste both lines into `.env.docker` and set `APP_URL` to the address people will open
   (for example `https://base.example.com`; `http://localhost:8000` is fine for a trial).
   Keep `.env.docker` private: it is git-ignored and every variable in it reaches the
   containers.

4. Start it:

   ```bash
   docker compose -f docker-compose.release.yml --env-file .env.docker up -d
   ```

   The first start creates the Postgres and RustFS passwords (kept in the `secrets` volume),
   runs the migrations once, then starts the app, the worker, the scheduler and the functions
   runner.

5. Check it: `curl http://localhost:8000/up`, then open `APP_URL`.

To pin a version, set `BUNTUBASE_VERSION=1.0.0` in `.env.docker` (default `latest`). A
pre-release never gets the `latest` tag, so pin it by its version.

## Install by building from source

Use `docker-compose.yml`. It builds the image from the repository (the first build compiles the
Rust code and the dashboard, which takes a while):

```bash
git clone https://github.com/BuntuBase/BuntuBase.git && cd BuntuBase
cp .env.docker.example .env.docker      # fill in APP_KEY and PLATFORM_JWT_SECRET as above
docker compose --env-file .env.docker up --build -d
```

Everything else on this page applies the same way. Leave out `-f docker-compose.release.yml`
from the commands below. The compose files are kept in step: `docker-compose.release.yml` differs
only in the `image` lines, and `docker-compose.dokploy.yml` only in how it is exposed (no host
ports) and where it reads its settings (`.env`, written by Dokploy).

## Your first account

Open `APP_URL` and go to **Sign up** (`/signup`). Any account can create organizations and
projects, and public sign up is on by default (`PLATFORM_ALLOW_SIGNUP=true`). Once your own
account exists, turn it off so strangers cannot register:

```bash
# .env.docker
PLATFORM_ALLOW_SIGNUP=false
docker compose -f docker-compose.release.yml --env-file .env.docker up -d
```

People you invite to an organization can still create their account from the emailed invitation
link while sign up is off.

Then: create an **organization**, create a **project** (a worker provisions its own Postgres
database, which takes a few seconds), and open **Integrations** to create API keys and see the
connection snippets. The [quickstart](/docs/quickstart/) makes a first query, and the [API overview](/docs/api/overview/) shows how the HTTP API is laid out.
