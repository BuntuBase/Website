---
title: "Realtime"
description: "Subscribe to broadcast, presence and database changes with channels, and how the client reconnects."
---

A channel is a topic on one WebSocket. It can carry broadcast messages, presence, and changes to rows in your tables that the signed-in user may read. See the [realtime guide](/docs/guides/realtime/) for how it works.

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

Add `postgres_changes` handlers before `subscribe()`; the table must be on
the change feed (`bb.admin.addRealtimeTable`). One channel may have several
filters on a table; each handler hears only the rows its own filter passes.

**Private channels.** Start a topic with `private:` and only those your RLS
policies on `realtime.messages` allow get in. A refusal reaches the `subscribe`
callback as `CHANNEL_ERROR`, also later if the access is taken away. See
[private channels](/docs/guides/realtime/#private-channels).

**Reconnect.** When the socket drops (network, server restart, a ping with no
answer within `heartbeatTimeoutMs`) the SDK reconnects by itself with
exponential backoff and jitter (`reconnectMinMs` 1 s doubling to
`reconnectMaxMs` 30 s), a fresh access token on each try. Then every channel
subscribes again and `track()`ed presence is re-sent. A channel callback hears
`CLOSED` on the drop and `SUBSCRIBED` when back; events sent in between are not
replayed, so reload your data on `SUBSCRIBED`. `bb.realtime.onStatus((status,
{ attempt, delayMs }) => ...)` reports `connecting`, `connected`,
`reconnecting` and `disconnected`. `disconnect()` stops it until you subscribe
again; `createClient(url, key, { realtime: { reconnect: false } })` turns it
off. The browser WebSocket cannot send
headers, so the key and the access token travel in the URL query; keep logs
that record URLs in mind. A new sign-in, refresh or sign-out is passed to an
open socket without reconnecting.
