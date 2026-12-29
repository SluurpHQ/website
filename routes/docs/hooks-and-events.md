---
title: Hooks and events
description: Intercept collection writes with before-hooks, emit domain events on commit, trigger reactive agents, and ingest external events over HTTP or UDP.
section: Server
order: 4
---

# Hooks and events

Intercept collection writes before they commit, publish domain events, and react to them asynchronously with agents.

Hooks run before database writes to validate, transform, or reject incoming changes. When an important domain transition occurs, emit an event so independent agents can handle follow-up actions such as sending emails, logging audits, or triggering downstream workflows. Place collection hooks in `hooks/<collection>.ts`:

```ts title="hooks/orders.ts"
export function beforeCreate({ record, reject, alert }) {
  if (String(record.note ?? "").includes("<script")) {
    alert("Script tag detected in order note", { email: record.email });
    reject("That note is not allowed.");
  }
  // Strip 16-digit card numbers before saving.
  return { ...record, note: String(record.note ?? "").replace(/\d{16}/g, "[card]") };
}

export function beforeUpdate({ record, previous, emit }) {
  // `record` contains updated fields; `previous` is the existing row.
  const order = { ...previous, ...record };
  if (order.paid && !previous.paid) emit("order.paid", { id: order.id, email: order.email });
  return record;
}
```

Features:

- `beforeCreate`, `beforeUpdate`, and `beforeDelete` hooks covering every write path
- Transactional event emission (events fire only if the write commits)
- Ordered event delivery to agents, with cycle protection
- Human-facing `alert()` notifications logged and routable to agents
- External event ingestion via HTTP or local UDP using JSON, MessagePack, or CBOR

## Write hooks

Export `beforeCreate`, `beforeUpdate`, or `beforeDelete` from `hooks/<collection>.ts` to inspect, modify, or reject records before writing. Calling `reject(message)` aborts the write with HTTP `403`. Add `hooks/_all.ts` for logic that runs before every collection's hook.

Hooks execute on every write regardless of origin—REST API, admin UI, server functions, or migrations. Because hooks act as server policy, `db` queries inside hooks bypass collection rules so you can enforce cross-row constraints such as quotas:

```ts title="hooks/projects.ts"
export async function beforeCreate({ record, db, reject }) {
  const led = await db.count("projects", `lead = "${record.lead}"`);
  if (led >= 2) reject(`Already leading ${led} projects.`);
}
```

## Emitting events

Call `emit(name, data)` to publish a domain event. Inside a hook, emitted events are queued and delivered only after the database write commits—a rejected write emits nothing (except `alert()` calls). Server functions and agents can call `emit()` as well.

## Handling events with agents

An agent watching an event name receives matching events in order:

```ts title="agents/receipts.ts"
export const watch = { event: "order.paid" };

export async function act({ event, mail, emit }) {
  mail({ to: event.data.email, subject: "Payment received", text: `Order ${event.data.id} is paid.` });
  emit("receipt.sent", { order: event.data.id });
}
```

Downstream agents can subscribe to follow-up events without modifying earlier hooks or agents:

```ts title="agents/audit.ts"
export const watch = { event: "receipt.sent" };

export async function act({ event, server }) {
  server.collection("audit").create({ what: `receipt for ${event.data.order}` });
}
```

> [!NOTE]
> Event chains deeper than 8 hops are rejected automatically to prevent infinite agent loops.

## Alerts

Call `alert(message, details)` to flag anomalies or security events for operators. Alerts are logged, surfaced in the development overlay, and published as `alert` events so an agent can forward them to email or chat:

```ts title="agents/alerts.ts"
export const watch = { event: "alert" };

export async function act({ event, mail }) {
  mail({ to: "ops@example.com", subject: "Alert", text: event.data.message });
}
```

## External events

External systems can publish events into Sluurp via HTTP (authenticated as a superuser):

```sh title="Terminal"
curl -X POST http://localhost:8090/api/events/door.opened \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"door": 3}'
```

JSON, MessagePack (`application/msgpack`), and CBOR (`application/cbor`) payloads decode into JSON; other content types arrive as `{ "bytes": "<base64>" }`. Append `?app=reports` to target a specific mounted app.

### Local UDP listener

For local scripts, sensors, or cron jobs on the same host, start Sluurp with `--events` to accept unauthenticated UDP datagrams on `127.0.0.1:9900`:

```sh title="Terminal"
sluurp serve --public ./app --events
# From another process on the same machine:
sluurp emit door.opened '{"door": 3}'
```

Each datagram encodes an object with `name`, `data`, and optional `app` in JSON, MessagePack, or CBOR.
