---
title: "Dokploy"
description: "Deploy BuntuBase on Dokploy with the compose file that publishes no host port."
---

Use `docker-compose.dokploy.yml`. It is the same stack as `docker-compose.yml` (it builds the
image from the repository), but it publishes no port on the host, so it cannot clash with another
app on the server. Dokploy's Traefik reaches the app over its own network.

1. Create a service of type **Docker Compose**. Source **Git**: the BuntuBase repository, branch `main`,
   **Compose Path** `./docker-compose.dokploy.yml`. (Not *Raw*: the stack builds from the repository.)
2. **Environment** tab: set at least `APP_KEY`, `PLATFORM_JWT_SECRET` and `APP_URL` (the public
   `https://` address of the domain you add in step 3), as in `.env.docker.example`. Dokploy writes
   the tab to a `.env` file next to the compose file and every variable in it reaches the
   containers, so everything under [Configuration](/docs/self-hosting/configuration/) works the same
   way. One difference: set the dashboard name with `BUNTUBASE_NAME`, not `APP_NAME`, because
   Dokploy fills `APP_NAME` with its own app id.
3. **Domains** tab: add your domain with service `app`, container port `8000`, HTTPS on. Dokploy
   adds the Traefik labels and joins `app` to `dokploy-network` by itself; the compose file has
   no labels. Point the domain's DNS at the server first.
4. **Advanced**: leave *Isolated Deployments* off. Dokploy would add its network to every service,
   including `functions-runner`, and undo the private network that keeps functions away from
   Postgres and Redis. Compose already gives the stack a network of its own.
5. Deploy. The first build compiles the Rust code and the dashboard, which takes several minutes.

To update, redeploy (or let auto deploy rebuild on each push to `main`). The `migrate` service
runs before the app starts. To reach the RustFS console, add a second domain to service `rustfs`
(port `9001`); it asks for the RustFS keys, so keep it off the internet unless you need it. To
read the generated passwords, open a terminal on the `postgres` container and run
`cat /secrets/postgres_password` (or `rustfs_access_key`, `rustfs_secret_key`).

To run the published image instead of building: paste `docker-compose.dokploy.yml` as *Raw* source,
replace each `build: .` with `image: ghcr.io/buntubase/buntubase:1.0.0` (your version), and, while
the package is private, add a registry under *Settings > Registry* (`ghcr.io`, your GitHub user, a
token with `read:packages`).

Do not use `docker-compose.yml` or `docker-compose.release.yml` on Dokploy: they publish host
ports `8000` and `127.0.0.1:9001`, and the deploy fails with `port is already allocated` when
something else on the server uses one of them.
