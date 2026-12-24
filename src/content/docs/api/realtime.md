---
title: "Realtime API"
description: "The WebSocket endpoint, its message protocol, limits and how change events follow row level security."
---

One WebSocket per client. Limits are per project and per instance setting:
`REALTIME_MAX_CONNECTIONS` (open sockets, else `429` on the handshake),
`REALTIME_MAX_CHANNELS` (topics per socket), `REALTIME_MESSAGES_PER_SECOND`
(client messages per project; heartbeats don't count) and
`REALTIME_MAX_MESSAGE_SIZE` (bytes; a bigger frame closes the socket).

| Method | Path | Notes |
|---|---|---|
| GET | `/v1/project/realtime` | WebSocket upgrade. Key in the `apikey` header or `?apikey=`; end-user token as `Authorization: Bearer` or `?access_token=`. Bad key or token `401` |
| GET | `/v1/project/realtime/tables` | `service_role` only: `{"tables": [...]}` on the change feed |
| POST | `/v1/project/realtime/tables` | `service_role` only. `{"table": "todos"}` adds a `public` table (unknown table `404`) |
| DELETE | `/v1/project/realtime/tables/{table}` | `service_role` only. Takes the table off the feed |

## Protocol

Text frames of JSON. Every client message has a `type` and may carry a `ref`;
the server answers each with `{"type":"reply","ref":…,"status":"ok"}` or
`{"type":"reply","ref":…,"status":"error","message":"…"}`. Errors keep the
socket open.

| Client `type` | Fields | Effect |
|---|---|---|
| `subscribe` | `topic`, `config` | Joins a topic; the reply is followed by `presence_state` |
| `unsubscribe` | `topic` | Leaves it (and its presence) |
| `broadcast` | `topic`, `event`, `payload` | Sends to every subscriber of the topic; must be subscribed (and, on a private channel, allowed to send) |
| `presence_track` | `topic`, `payload` (object) | Sets this socket's presence on the topic, replacing the old one |
| `presence_untrack` | `topic` | Clears it |
| `access_token` | `token` (string or `null`) | Switches the end user (or back to `anon`) without reconnecting |
| `heartbeat` | | No-op, never rate limited |

`config` (all optional):

```json
{
  "broadcast": { "self": true },
  "presence": { "key": "ann" },
  "changes": [{ "event": "*", "table": "todos", "filter": "done=eq.true" }]
}
```

- `broadcast.self`: also get your own broadcasts (default `false`).
- `presence.key`: groups entries in presence state (default a random id).
- `changes`: `event` is `*`, `INSERT`, `UPDATE` or `DELETE`; `table` must be
  on the change feed; `filter` uses REST column filters (`col=op.value`,
  joined with `&`), no `order`/`limit`/`select`. Checked on subscribe by
  reading the table as the caller.

Server messages:

| `type` | Shape |
|---|---|
| `broadcast` | `{topic, event, payload}` |
| `presence_state` | `{topic, state: {key: {metas: [meta…]}}}`; each meta has a `presence_ref` |
| `presence_diff` | `{topic, joins, leaves}`, same shape as `state` |
| `postgres_changes` | `{topic, ids, payload: {schema, table, type, record, old_record, old_truncated, commit_timestamp}}` |
| `system` | `{event, message}`; `event` is `closed`, `token_expired` or `unauthorized`, then the socket closes with code 1008. `access_denied` carries a `topic` and closes only that private channel |

A topic may list several `changes`, also for one table. A change arrives once
per topic when the row passes any of them; `ids` are the places (from 0) in
`changes` of the ones it passed. Each distinct filter costs a read per change,
so one socket may have at most `REALTIME_MAX_CHANNELS` change subscriptions on
one table (else `429`).

## Private channels

Broadcast and presence on an ordinary topic are open to anyone with a key,
guests included. A topic that starts with `private:` is open only to callers
the project's RLS policies on `realtime.messages` allow:

- `SELECT`: subscribe, and receive its broadcasts and presence.
- `INSERT`: `broadcast` and `presence_track`.

Without a policy nobody gets in; `service_role` always does. Inside a policy
`realtime.topic()` is the topic being asked about, `auth.uid()` and
`auth.jwt()` are the caller. The server tries the policies with a row it rolls
back, so the table stays empty. For example a chat between a customer and the
shop's staff, one topic per conversation (`private:chat:<id>`):

```sql
drop policy if exists chat_join on realtime.messages;
create policy chat_join on realtime.messages for select using (
  exists (select 1 from public.conversations c
          where 'private:chat:' || c.id = realtime.topic())
);
drop policy if exists chat_send on realtime.messages;
create policy chat_send on realtime.messages for insert with check (
  exists (select 1 from public.conversations c
          where 'private:chat:' || c.id = realtime.topic())
);
```

The subquery runs as the caller, so RLS on `conversations` decides who sees
which conversation. Keep it enabled on that table, or every caller passes. Use `realtime.topic()` rather than the `topic` column in a
subquery: a bare `topic` would mean the subquery table's column if it has one.

The policies are asked on subscribe, when `access_token` changes, and every
`API_KEY_CACHE_TTL` seconds (at least 5). Someone who loses access keeps
receiving until that check, then gets `access_denied`. A refused subscribe or
send is an `error` reply. Broadcasts don't say who sent them: everyone allowed
to send can put any name in the payload.

## Change events

Change events follow RLS: for `INSERT`/`UPDATE` the row is read back as each
subscriber (role, claims, filter), so it arrives only if they could `SELECT`
it. `record` is that row; `old_record` is the primary key on `UPDATE`.
`DELETE` sends only `old_record` (the primary key) and goes only to callers
that may select from the table and either are `service_role` or face no RLS
on it. Only tables with a primary key can join the feed (else `400`).

`POST /project/realtime/tables` takes `{"table": "…", "old_values": true}`
(default `false`): the table then also sends the **whole old row** as
`old_record` on `UPDATE` and `DELETE`. That copy is not re-checked against
RLS: an `UPDATE` still only goes to callers who may read the new row, but the
old row can hold data they couldn't read before (a row that was private and
became visible), so turn it on only for tables where that is fine. A
notification holds under 8000 bytes; a row too big for it sends only the
primary key and `old_truncated: true`. Re-enable a table to change the flag.

The socket closes when the end-user token expires (`token_expired`), when the
API key is revoked or expired or the project stops being active
(`unauthorized`, checked every `API_KEY_CACHE_TTL` seconds, at least 5), and
when the project is deleted (`closed`).
