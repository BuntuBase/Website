---
title: "Platform API"
description: "Accounts, organizations, members, projects and API keys: the control-plane API that the dashboard uses."
---

These routes manage accounts, organizations, members, projects and API keys. They are what the dashboard calls, and you can call them from scripts.

## Sign in

Throttled at 10 requests per minute per client.

Throttled at 10 requests/min per client.

| Method | Path | Body | Result |
|---|---|---|---|
| POST | `/platform/auth/signup` | `{email, name, password}` | `201` Session. `403` if signup is off, `409` if email taken |
| POST | `/platform/auth/login` | `{email, password}` | `200` Session, `401` on bad credentials |
| POST | `/platform/auth/refresh` | `{refresh_token}` | `200` new Session. `401` if invalid/expired/reused (reuse revokes the family) |

Session:

```json
{
  "access_token": "<jwt>",
  "token_type": "bearer",
  "expires_in": 900,
  "refresh_token": "<opaque>",
  "account": { "id": "…", "email": "…", "name": "…", "email_verified_at": null,
               "is_superadmin": false, "last_login_at": "…", "created_at": "…", "updated_at": "…" }
}
```

## Organizations, projects and keys

Every route below needs `Authorization: Bearer <access_token>` and is limited to 120 requests per minute per user.

Roles: `owner > admin > developer`. "min" is the lowest role allowed.
Non-members always get `404`.

| Method | Path | Min role | Notes |
|---|---|---|---|
| POST | `/platform/auth/logout` | — | `204`, revokes the session family |
| GET | `/platform/me` | — | current account |
| GET | `/platform/organizations` | — | orgs you belong to, with your `role` |
| POST | `/platform/organizations` | — | `{name, slug}`; you become owner. `409` slug taken |
| GET | `/platform/organizations/{org}` | developer | |
| PATCH | `/platform/organizations/{org}` | owner | `{name?}` |
| DELETE | `/platform/organizations/{org}` | owner | `409` while projects exist |
| GET | `/platform/organizations/{org}/audit-logs` | admin | newest first |
| GET | `/platform/organizations/{org}/members` | developer | with email and name |
| POST | `/platform/organizations/{org}/members` | admin | `{email, role}`; existing account only (the dashboard emails an invitation otherwise); only owners grant `owner` |
| PATCH | `/platform/organizations/{org}/members/{id}` | admin | `{role}`; owner changes need owner; last owner protected (`409`) |
| DELETE | `/platform/organizations/{org}/members/{id}` | admin (or self) | last owner protected (`409`) |
| GET | `/platform/organizations/{org}/projects` | developer | |
| POST | `/platform/organizations/{org}/projects` | admin | `{name}` → `201` project with `ref`, `status: provisioning` until the worker creates its DB (then `active`, or `failed` with `provision_error`) |
| GET | `/platform/projects/{ref}` | developer | |
| PATCH | `/platform/projects/{ref}` | admin | `{name?, settings?}`; `settings.auth` keys: `disable_signup`, `require_email_confirmation`, `site_url`, `redirect_urls` |
| DELETE | `/platform/projects/{ref}` | owner | `202` `{status: deleting}`; a job drops the DB, then the project, keys and users. `409` while provisioning |
| POST | `/platform/projects/{ref}/provision` | admin | `202`; retry when `status = failed` (else `409`) |
| GET | `/platform/projects/{ref}/api-keys` | developer | active keys (no secrets) |
| POST | `/platform/projects/{ref}/api-keys` | admin | `{name, role: anon|service_role, expires_at?}` → `201` with `key` (shown once) |
| DELETE | `/platform/projects/{ref}/api-keys/{id}` | admin | `204`, revoked at once |

`{org}` is the organization slug, `{ref}` the 20-char project ref.
