---
title: "Organizations and access"
description: "Roles, invitations, the audit log and who can change what, for the people who use the BuntuBase dashboard."
---

The people who run projects sign in to the dashboard with an **account**. Accounts belong to **organizations**, and an organization owns projects. This page is about them, not about the end users of your app.

## Roles

| Role | Can |
|---|---|
| Owner | Change organization settings (name, logo, deletion), delete projects, grant the Owner role, and everything an Administrator can. |
| Administrator | Add and remove members, create projects and API keys, manage backups, and read the audit log. |
| Developer | See the organization, its members and its projects, and work in projects. |

The last Owner can never be removed, demoted, or leave. Only Owners grant the Owner role. People who are not members get `404` for an organization: its existence is not leaked.

## Invite people

**Members > Add members** takes several emails at once and sends an invitation. Someone who has no account yet can create one from the emailed link, even when public sign up is off. The Members list shows each person's role and whether they use two-factor sign in.

## Your account

Under **Account** you manage your preferences (including a light, dark or system theme), your security and your audit log:

- Two-factor sign in with an authenticator app, and recovery codes.
- Personal access tokens, for calling the platform API from scripts.
- Change your password or email. Google sign in and Cloudflare Turnstile are optional and configured by the instance, see [configuration](/docs/self-hosting/configuration/).

## Audit log

Changes to organizations, members, projects and API keys are recorded with the actor and IP address. Administrators and Owners read the log on the organization's page.

## Quotas

The **Quota** tab shows what each project may use and how much it has used. Every member can read it, but only Owners change limits. See [logs, usage and quotas](/docs/guides/monitoring/).
