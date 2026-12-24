---
title: "Realtime"
description: "Broadcast, presence and a Postgres change feed over one WebSocket, and how realtime respects row level security."
---

Realtime is one WebSocket per client at `/v1/project/realtime`. A socket carries any number of **topics** (channels), and each topic can carry three things.

- **Broadcast**: messages you send to everyone subscribed to a topic.
- **Presence**: who is here and what they are doing, shared per topic.
- **Database changes**: inserts, updates and deletes on tables you put on the change feed.

## In your app

```ts
const room = bb.realtime
  .channel('room-1', { self: true })
  .on('broadcast', { event: 'ping' }, ({ payload }) => {})
  .on('presence', { event: 'sync' }, () => room.presenceState())
  .on('postgres_changes', { event: 'INSERT', table: 'todos' }, ({ record }) => {})

await room.subscribe((status) => {})
await room.send('ping', { n: 1 })
await room.track({ name: 'Ann' })
```

Add `postgres_changes` handlers before `subscribe()`. More in the [SDK realtime page](/docs/sdk/realtime/).

## Private channels

Broadcast and presence on an ordinary topic are open to anyone with your public key, so put nothing private there. A topic that starts with `private:` is open only to callers your RLS policies on `realtime.messages` allow: `SELECT` to join and receive, `INSERT` to send and track presence. Without a policy nobody gets in.

```sql
create policy lobby on realtime.messages for all
  using (realtime.topic() = 'private:lobby' and auth.role() = 'authenticated');
```

The [realtime API](/docs/api/realtime/#private-channels) has a chat example with one topic per conversation and says when access is checked again.

## The change feed follows RLS

A table must be added to the feed, with a Private key. The table needs a primary key.

```ts
await admin.addRealtimeTable('todos') // or { old_values: true }
```

Adding a table puts an `AFTER INSERT OR UPDATE OR DELETE` trigger on it that notifies Postgres with the table, the operation and the primary key, never the row. For each event BuntuBase reads the row back once per caller group, as that caller's role and claims, so row level security and any filter decide who receives it. A person who could not `SELECT` a row never gets its event.

Deletes carry only the old primary key, and go only to callers that skip RLS on the table or face none. With `old_values: true` a table also sends the whole old row on updates and deletes. That copy is **not** re-checked against RLS, so turn it on only for tables where that is fine.

A subscription can filter with the same column filters as REST, such as `done=eq.true`. A channel may have several filters on one table; each handler hears only the rows its own filter passes.

## Authentication over time

The socket closes when the end user's token expires. The API key and the project's status are re-checked every few seconds, and the socket closes if the key is revoked or the project stops being active or is deleted. A client can switch user without reconnecting by sending a new access token.

## Reconnecting

The SDK reconnects with exponential backoff and jitter, gets a fresh token on each try, subscribes again and re-sends presence. Events sent while the socket was down are not replayed, so reload your data when the channel reports `SUBSCRIBED` again.

## Limits

Per project and per instance: open sockets (`REALTIME_MAX_CONNECTIONS`, and a `realtime_connections` quota), topics per socket, client messages per second, and frame size. A socket that falls behind is closed. Several app instances fan out through Redis.

The protocol is documented in the [realtime API](/docs/api/realtime/).

The browser WebSocket cannot send headers, so the key and the access token travel in the URL query. Keep that in mind for logs that record URLs.
