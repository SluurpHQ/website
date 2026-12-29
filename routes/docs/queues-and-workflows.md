---
title: Queues and workflows
description: Durable SQLite-backed task queues with retries and leases, plus multi-step workflows that sleep, wait for events, and survive restarts.
section: Server
order: 6
---

# Queues and workflows

Durable background task queues and long-running multi-step workflows stored directly in SQLite—no external message broker or separate worker service required.

Enqueue tasks for reliable at-least-once execution with automatic retries, or write durable workflows that run across minutes or days, pausing for timers or external events and resuming cleanly after restarts. Enqueue work via `ctx.queue` from any server function, hook, job, or queue handler:

```js title="functions/sign-up.js"
export default async function (ctx) {
  const person = ctx.collection("people").create(ctx.body);
  ctx.queue("emails").add({ to: person.email }, { key: `welcome-${person.id}` });
  return person;
}
```

Features:

- Exponential backoff retries and heartbeat leases so crashes never drop jobs
- Deduplication keys to prevent duplicate enqueues on retried requests
- Delayed execution, scheduled timestamps, and priority ordering
- Durable workflows with memoized steps, multi-day sleeps, and event waits
- Full visibility and management through `_tasks` and `_workflow_runs` collections
- Optional distributed execution across swarm nodes

## Task queues

Define a queue worker by creating a file in `queues/` matching the queue name:

```js title="queues/emails.js"
export const concurrency = 4; // max concurrent tasks for this queue
export const attempts = 5;    // max attempts before marking dead

export default async function (ctx) {
  const { payload, attempt } = ctx.body;
  ctx.mail({ to: payload.to, subject: "Welcome", text: "Glad you are here." });
  return { sent: true }; // saved as the task result
}
```

### Enqueue options

| Option | Description |
|---|---|
| `delay` | Delay execution by a duration (`"30s"`, `"10m"`, `"2h"`, `"1d"`) or milliseconds. |
| `at` | Run at a specific Unix timestamp in milliseconds. |
| `priority` | Higher numbers run first; equal priorities run FIFO. |
| `key` | Idempotency key. Enqueueing with an existing key returns the existing task instead of creating a duplicate. |
| `attempts` | Override the maximum attempt count for this specific task. |

### Task lifecycle

1. **pending:** Waiting until its scheduled run time.
2. **running:** Claimed by a worker holding a lease renewed every few seconds while active.
3. **succeeded:** Handler returned normally; the return value is retained for 7 days.
4. **retry / dead:** If the handler throws, Sluurp retries with exponential backoff (2 s, 4 s, 8 s… capped at 60 s). Once attempts are exhausted, the task transitions to **dead** with its last error recorded until manually retried.
5. **Crash recovery:** If the process terminates mid-task, the lease expires after 30 seconds and the task returns to **pending** with an incremented attempt count.

> [!NOTE]
> Because tasks guarantee at-least-once delivery (for instance, if a crash happens after external side effects complete but before the task result commits), design queue handlers to be idempotent.

### Inspecting and managing tasks

Queued tasks are stored in the managed `_tasks` collection and can be browsed or filtered under **Managed** in the admin UI.

- `GET /api/admin/tasks` returns per-queue counts, oldest pending wait time, and running worker heartbeat ages.
- `POST /api/admin/tasks/{id}/retry` re-queues a dead task.
- `POST /api/admin/tasks/{id}/cancel` cancels a pending task.

## Durable workflows

A workflow orchestrates multi-step logic over extended timeframes. Each `ctx.step` executes once and persists its return value; between steps, the workflow can sleep or pause for domain events without holding memory or threads:

```js title="workflows/onboarding.js"
export default async function (ctx) {
  const { input } = ctx.body;
  const account = await ctx.step("create account", () => ctx.collection("accounts").create(input));
  await ctx.step("welcome email", () => ctx.mail({ to: input.email, subject: "Welcome" }));

  await ctx.sleep("a day later", "1d");

  const answer = await ctx.waitFor("survey", "survey.answered", { match: { account: account.id }, timeout: "7d" });
  if (answer === null) await ctx.step("reminder", () => ctx.mail({ to: input.email, subject: "Two minutes?" }));
  return { account: account.id, answered: answer !== null };
}
```

Start a workflow from any server code (supply `key` to deduplicate starts):

```js
ctx.workflow("onboarding").start({ email: "ann@example.com" }, { key: "ann@example.com" });
```

Resume a waiting workflow by emitting the matching event elsewhere in your app:

```js
ctx.emit("survey.answered", { account: account.id, score: 9 });
```

| Workflow helper | Behavior |
|---|---|
| `ctx.step(name, fn)` | Runs `fn` once and persists its result; replays return the stored value immediately without re-running `fn`. |
| `ctx.sleep(name, duration)` | Suspends execution for `"30s"`, `"2h"`, `"7d"`, etc. without consuming server resources. |
| `ctx.waitFor(name, event, { match, timeout })` | Suspends until a matching event is emitted and returns its payload, or returns `null` if `timeout` elapses. |

### Replay semantics

Whenever a workflow resumes after a sleep, event, or server restart, Sluurp re-executes the workflow function from the top. Completed `ctx.step` calls immediately return their persisted outputs until execution reaches the next pending step. Follow two rules when writing workflows:

- Put every side effect (database writes, emails, external HTTP requests) inside `ctx.step()`.
- Keep code outside steps deterministic and side-effect-free because it runs on every resume.

Unhandled exceptions retry like queue tasks; after exhausting retries, the run is marked **failed** with its error. Workflow runs live in `_workflow_runs` with their inputs, step outputs, and wait state. Cancel an active run with `POST /api/admin/workflows/{id}/cancel`.

## Swarm execution

In a [swarm](/docs/swarms), tasks and workflow runs replicate across all nodes as regular records managed by the leader:

- By default, all queues and workflows execute on the leader node. If the leader fails, the newly elected leader recovers expired leases automatically.
- Export `export const anywhere = true` in a queue handler to distribute execution across **every** swarm node. Follower nodes claim tasks and report results back through the leader:

```js title="queues/thumbnails.js"
export const anywhere = true; // run on any swarm node
export const concurrency = 4; // per node

export default async function (ctx) {
  const image = await fetch(ctx.body.payload.url).then((r) => r.arrayBuffer());
  return { size: image.byteLength };
}
```

Queues marked `anywhere = true` should perform compute or external I/O (HTTP, email, AI) and return their results rather than writing directly to collections, since follower nodes accept database writes only through the swarm log. Keep database-writing queues on the leader (the default).
