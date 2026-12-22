---
title: "API overview"
description: "How the BuntuBase HTTP API is laid out: the platform API for the dashboard, the project API for your app, authentication headers, errors and limits."
short: "Overview"
---

The base path is `/v1`. Requests and responses are JSON unless a route says otherwise. `GET /up` is the health check and answers `200` when the app is up.

Errors are `{"message": "..."}`. Validation errors return `422` with a message for each field.

## Two APIs

| API | Used by | Authenticates with | Paths |
|---|---|---|---|
| Platform | The dashboard, and scripts that manage organizations, projects and keys | `Authorization: Bearer <access token>` from a platform login | `/v1/platform/*` |
| Project | Your app, your server, the command line, AI agents | `apikey: <key>` header, plus the end user's bearer token where a route needs one | `/v1/project/*` and `/v1/projects/{ref}/*` |

The [platform API](/docs/api/platform/) manages accounts, organizations, members, projects and API keys. The project API is what your application calls: [auth](/docs/api/auth/), [REST and SQL](/docs/api/rest/), [storage](/docs/api/storage/), [realtime](/docs/api/realtime/) and [functions](/docs/api/functions/). [Ops](/docs/api/ops/) covers logs, usage, quotas and metrics.

## API keys

Each project has keys you create in the dashboard under **Integrations > API keys**, or with `POST /v1/platform/projects/{ref}/api-keys`.

| Role | Dashboard label | Prefix | Use |
|---|---|---|---|
| `anon` | Public | `bb_pk_` | Client code. Acts as the visitor or, with a user's bearer token, as that user. Row level security applies. |
| `service_role` | Private | `bb_sk_` | Servers only. Skips row level security and unlocks the admin, schema, SQL, migrations and bucket routes. |

Only a SHA-256 hash of a key is stored, so the full key is shown once, when you create it. Revoking a key takes effect at once.

## The gateway

Every project request passes the gateway, which resolves the key and checks the project before the route runs.

| Status | When |
|---|---|
| `401` | The key is missing, unknown, revoked or expired. |
| `423` | The project is paused. |
| `503` | The project is not active, for example while it is provisioning or being deleted. |
| `429` | The project went over its requests per minute (`PROJECT_RATE_LIMIT`), or over a [quota](/docs/api/ops/#quotas-on-the-data-plane). |

Platform auth routes are throttled at 10 requests per minute per client, platform routes at 120 per minute per user, and the end-user signup, login and refresh routes at 30 per minute per client IP. Request bodies are limited to 1 MB, except storage uploads, which stream.

## CORS

The project, storage, functions, OAuth and MCP routes answer from any origin without cookies, and the API key is still required. The dashboard itself is same-origin.

## Check a key

```bash
curl http://localhost:8000/v1/project -H "apikey: $KEY"
```

The answer is `{ref, role, status}`. The [quickstart](/docs/quickstart/) walks through creating an organization, a project and a key.
