---
title: Realtime
description: Stream create, update, and delete events over Server-Sent Events or WebSockets, filtered per subscriber by collection access rules.
section: Realtime
order: 1
---

# Realtime

Receive create, update, and delete events in real time over Server-Sent Events (SSE) or WebSockets, with full access-rule enforcement.

Sluurp broadcasts record mutations to subscribed clients after evaluating each subscriber's collection rules, ensuring clients never receive events for rows they are not permitted to read. Subscribe using standard browser `EventSource` on `/api/realtime`:

```ts title="app.ts"
const events = new EventSource("/api/realtime?subscribe=messages,notices");
events.addEventListener("record", (e) => {
  const { action, collection, record } = JSON.parse(e.data);
  // action: "create", "update", or "delete"
});
```

Features:

- Zero-dependency Server-Sent Events (`EventSource`) endpoint
- Full-duplex WebSocket (`/api/ws`) with room presence and ephemeral broadcasts
- Rule-checked record writes over the WebSocket connection
- Deduplicated rule evaluation across subscribers with identical permissions

## Server-Sent Events

Pass a comma-separated list of collection names in `subscribe`, or omit `subscribe` to listen to every collection the caller can read.

The server sends an initial `connected` event listing active subscriptions, followed by `record` events as mutations occur.

Because browser `EventSource` cannot send custom HTTP headers, pass authentication tokens in the query string:

```ts title="app.ts"
const events = new EventSource(`/api/realtime?subscribe=messages&token=${token}`);
```

## WebSockets

For bidirectional messaging, presence, and ephemeral room broadcasts, call `sluurp.socket()` from the [browser client](/docs/client) (connecting to `/api/ws`):

```ts title="app.ts"
const socket = sluurp.socket({ subscribe: ["messages"] });
socket.on("record", ({ action, record }) => show(record));

socket.join("room:4b");                         // room presence
socket.emit("room:4b", "typing", { by: me });   // ephemeral broadcast (not persisted)
socket.send("messages", { body: "Hello" });     // record write (enforces collection rules)
```

The socket automatically reconnects after network drops and re-subscribes to active topics.

## Scalability

Sluurp batches subscribers by authorization context before checking access rules. If a collection rule does not depend on `@request.auth`, it evaluates once for all anonymous subscribers—10,000 listeners incur a single query.

User-scoped rules such as `author = @request.auth.id` evaluate once per distinct user and share results across multiple tabs or devices belonging to that user.

## Choosing between Realtime and Sync

Most UI screens do not need raw change events—they need reactive lists that stay up to date automatically. Use [Sync](/docs/sync) to keep filtered collection queries synchronized in the browser, or [Live views](/docs/live-views) for server-managed interactive HTML.
