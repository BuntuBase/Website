---
title: "Concepts"
description: "Organizations, projects, API keys and roles, the two APIs, and how a request reaches a project's database."
---

A few ideas explain most of how BuntuBase fits together.

## Accounts, organizations and projects

An **account** is a person who signs in to the dashboard. Accounts belong to **organizations**, and an organization owns **projects**. A project is one backend: one Postgres database, one set of end users, one set of API keys, buckets and functions.

Organization members have one of three roles:

| Role | Can |
|---|---|
| Owner | Everything, including renaming or deleting the organization and its projects, and granting the Owner role. The last owner can never leave or be demoted. |
| Administrator | Manage members, projects and keys, and read the audit log. |
| Developer | See the organization, its members and its projects, and work in projects. Creating projects and keys, and managing members, need Administrator. |

People you invite by email can create their account from the invitation link even when public sign up is off.

## End users are not accounts

The people who sign in to **your app** are a project's **end users**. They live in the project, are separate from dashboard accounts, and never see the dashboard. Everything under [Authentication](/docs/guides/authentication/) is about them.

## Project refs

Every project has a 20-character `ref`. It appears in the dashboard URL, in function and MCP URLs (`/v1/projects/{ref}/...`), and in the names of the project's database and roles: `bb_<ref>`.

## Two APIs

The **platform API** (`/v1/platform/*`) manages accounts, organizations, projects and keys, and uses a platform login. The **project API** (`/v1/project/*`) is what your app calls, and uses the project's API key. See the [API overview](/docs/api/overview/).

## API keys and database roles

A project has two kinds of key:

- A **Public** key (role `anon`) is safe to put in browsers and apps. A request with it runs as the Postgres role `bb_<ref>_anon`, or as `bb_<ref>_authenticated` when the request also carries a valid end user access token.
- A **Private** key (role `service_role`) is for servers. It runs as `bb_<ref>_service`, skips row level security, and unlocks the admin routes, SQL, migrations and bucket management.

Because the role changes with the key and the token, **row level security is the permission system for your data**. Policies can call `auth.uid()`, `auth.role()` and `auth.jwt()` to read who is asking. A bad or foreign bearer token is a `401`, never a silent fall back to `anon`.

## What happens on a request

1. The gateway reads the `apikey` header, finds the project and checks that it is active and under its limits.
2. A bearer token, if present, is verified and its claims are passed along.
3. The request runs in one transaction on the project's own database, as the right role, with the claims set for that transaction only.
4. The answer goes back as JSON.

The [architecture page](/docs/architecture/) goes into the details, including how projects are isolated from each other.

## Control plane and data plane

The **control plane** is the `buntubase` database: accounts, organizations, projects, keys and the audit log. The **data plane** is everything that touches a project's own database: REST, storage metadata, realtime and functions. Modules in the data plane never pick a project themselves; they receive the one the gateway resolved.
