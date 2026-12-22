# BuntuBase website

The landing page and documentation for [BuntuBase](https://github.com/BuntuBase/BuntuBase), a free, MIT-licensed, self-hosted Backend-as-a-Service. Built with [Astro](https://astro.build). The docs use a custom theme rather than Starlight, with [Pagefind](https://pagefind.app) for search.

## Run it

Requires Node 22.23.4 or newer.

```sh
npm install
npm run dev        # http://localhost:4321
npm run build      # astro build, then pagefind indexes dist/
npm run preview    # serve dist/ (search only works against a build)
npm run check      # astro check
```

Set `SITE_URL` at build time to emit canonical URLs and a sitemap:

```sh
SITE_URL=https://example.com npm run build
```

Without it the site still builds, but no sitemap or canonical tags are written.

If the site is served from a sub-path (for example `https://buntubase.github.io/Website`), also set `BASE_PATH=/Website`. Links, assets, redirects and search all follow it.

## Deploy to GitHub Pages

`.github/workflows/deploy.yml` builds the site and publishes it on every push to `main` (or from the Actions tab with "Run workflow").

One-time setup in the repository: **Settings > Pages > Build and deployment > Source: GitHub Actions**. Until that is set, the workflow stops at the "Configure Pages" step.

The workflow reads the origin and base path from the Pages settings, so nothing else needs editing:

- Default URL: `https://buntubase.github.io/Website/`, built with `BASE_PATH=/Website`.
- Custom domain: add it under **Settings > Pages > Custom domain**, then re-run the workflow. The site is built for the domain root.

## Layout

| Path | What lives there |
| --- | --- |
| `src/pages/index.astro` | Landing page |
| `src/scripts/home.ts` | Landing motion: the pinned story, reveal on scroll, tile spotlight |
| `src/styles/` | `global.css` (tokens, header, code blocks, search), `home.css`, `docs.css` |
| `src/content/docs/**` | Documentation, one Markdown file per page |
| `src/lib/nav.ts` | Sidebar groups and page order. Add a page here after creating its file |
| `src/lib/site.ts` | Name, tagline, GitHub and npm URLs, SDK version, install command |
| `src/lib/*.mjs` | Shiki themes, code block wrapper (copy button, titles), and the rehype plugin for heading anchors, table scrolling and callouts |
| `src/assets/screens/` | Dashboard screenshots, one per page and theme (`name.png` and `name-dark.png`), optimized to WebP at build time |
| `public/brand/` | Logo and wordmark SVGs |

## Landing page motion

The landing page is progressive: without JavaScript, or with `prefers-reduced-motion`, every section shows its final state and nothing is pinned.

- The pinned story (`#how`) is driven by scroll position. Elements with `data-at=".4"` switch on when the section is 40% scrolled, and `.tl[data-type]` lines type themselves out over that range. Edit the timings in `src/pages/index.astro`.
- The hero is a grid of project tiles in plain CSS. Each tile loops on its own offset (`--d` is set per tile in `src/pages/index.astro`), shows "creating" for a moment, then flashes ready. It runs without JavaScript, pauses on hover, and under `prefers-reduced-motion` every tile just shows ready. Edit the names in `fleetNames`.
- The hero is exactly one screen tall (`min-height: 100svh`) and the header sits on top of it, transparent until the page scrolls (`data-top` on `<html>`). Everything inside it is sized in `em`, and the hero's font size follows the viewport height, so it still fits one screen when the browser is zoomed. Keep new hero content in `em`.
- Every section follows the light or dark theme. There are no sections that stay dark.
- The only pointer effect is the soft spotlight on the feature tiles, and only on devices with a fine pointer. There is no parallax.

## Writing docs

Each page is a Markdown file with front matter:

```md
---
title: Edge Functions
description: One sentence, used for the page header and search.
---
```

- Code fences can carry a title: ` ```ts title="buntubase/functions/hello/index.ts" `.
- A blockquote that starts with **Note**, **Tip** or **Careful** renders as a callout.
- Internal links use absolute paths such as `/docs/guides/storage/`.

## Content sources

The reference pages were adapted from the BuntuBase repository (`README.md`, `docs/INSTALL.md`, `docs/API.md`, `docs/UPGRADE-POSTGRES.md` and the SDK README). They are copies and do not sync automatically. When the product changes, update the matching page here.

BuntuBase is free. Do not add pricing, plan or upgrade copy.

## Things to revisit

- The BuntuBase repository and its container image are currently private, so links such as "View on GitHub" and the `docker login ghcr.io` note only work for organisation members. Adjust them when the repository goes public.
- Every dashboard screenshot exists twice, shot in the dashboard's own light and dark theme (not a CSS filter). The tour renders both and the site theme picks one with `data-theme`; without JavaScript the light one shows. Retake both sets together from the same sample data so they match, 1600x1000, and keep the file names.
