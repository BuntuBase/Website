---
title: "Auth hooks"
description: "Run your own Postgres function or HTTP endpoint at key points of sign in: add claims, veto signups, send emails, and judge password and MFA attempts."
---

Hooks let you change how a project's authentication behaves without forking anything. Configure them under **Authentication > Auth Hooks**, where each hook has a **Test** button that works even while the hook is off.

## The five hooks

| Hook | Runs | What it can do |
|---|---|---|
| `custom_access_token` | When a session starts and on every refresh | Add claims to the access token |
| `before_user_created` | Before a user is created by signup, a social sign in, the hosted authorize page or a magic link | Veto the signup |
| `send_email` | Instead of SMTP, whenever BuntuBase would send an auth email | Deliver the email your own way |
| `password_verification_attempt` | After a password check on login and on the hosted authorize page | Accept, reject, or log the user out |
| `mfa_verification_attempt` | After a second factor check | Accept, reject, or log the user out |

`before_user_created` does not run for users created with the admin API.

## Two ways to implement a hook

**A Postgres function** with the shape `schema.function(event jsonb) returns jsonb`. It runs as the project's service role and has two seconds. The dashboard lists the functions that fit.

**An HTTP endpoint** that receives a JSON `POST`. It has five seconds, redirects are not followed, and every call is signed with `X-BuntuBase-Signature` (the same scheme as the MFA webhook) and carries `X-BuntuBase-Hook` with the hook's name. The secret is shown on the hook's page.

An answer of `{ "error": { "http_code": ..., "message": ... } }` is passed back to the caller. A hook that fails or times out makes the request fail with `500`: hooks fail closed. For the two attempt hooks, the decision is `continue`, `reject` or `log_out`.

## Rules for access token claims

`custom_access_token` can add claims, with these limits:

- `iss`, `aud`, `iat`, `exp`, `sub`, `sid`, `ref`, `aal` and `amr` cannot be changed.
- The extra claims together may not exceed 8 KB.
- The hook also runs on refresh, with the authentication method `token_refresh`.

Your policies can then read the claims with `auth.jwt()`.

## Not included

There is no hook for sending MFA codes: the webhook factor already does that. Passkey and OAuth-server logins do not call the password and MFA hooks.
