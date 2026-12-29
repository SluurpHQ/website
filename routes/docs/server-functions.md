---
title: Functions and "use server"
description: Call server-side TypeScript functions directly from browser code with "use server", or expose custom HTTP endpoints in functions/.
section: Server
order: 1
---

# Functions and "use server"

Call server-side functions directly from UI code with `"use server"`, or define custom HTTP endpoints in `functions/`.

Server code runs in TypeScript or JavaScript under the calling user's permissions, so collection access rules always apply. Mark an exported async function with `"use server"` to call it from the browser like a regular function:

```ts title="islands/add-note.tsx"
export async function addNote(title: string, at: Date) {
  "use server";

  // Optional caller access rule (public by default)
  "allow: @request.auth.staff = true";
  const made = await server.collection("notes").create({ title });
  return { made, next: new Date(at.getTime() + 86_400_000), tags: new Set(["new"]) };
}

// Called from browser code:
// Date and Set deserialize back to native Date and Set instances
const { next, tags } = await addNote("Milk", new Date());
```

In the bundle sent to the browser, Sluurp replaces the function body with an RPC call to `/api/rpc`.

Features:

- Rich serialization preserving `Date`, `Map`, `Set`, `BigInt`, typed arrays, and more
- Automatic runtime argument validation derived from TypeScript parameter types
- Dedicated HTTP RPC endpoint per function, documented in OpenAPI
- Live reactive return values (`server.live`) and SSR call hydration
- Custom HTTP endpoints in `functions/`, lifecycle hooks, and scheduled jobs

## `"use server"` functions

- **Rich value serialization:** Arguments and return values preserve `Date`, `Map`, `Set`, `BigInt`, typed arrays, `Error`, `undefined`, and circular or shared references.
- **Access control:** Without an `"allow: …"` directive, any user can invoke the function. Because `server` executes as the caller, collection rules are still enforced on every query and write.
- **Direct SSR execution:** When called during server-side rendering, the function executes directly in-process with no HTTP round trip.
- **Isolated extraction:** Sluurp extracts the function body into its own server entry, so top-level module imports from a client file are not in scope inside the function body.

### Runtime type validation

Before executing a `"use server"` function, Sluurp validates incoming arguments against its TypeScript parameter types directly from the source file—no separate validation schema required.

```ts title="islands/order.tsx"
type Size = "s" | "m" | "l";
interface Order { item: string; size: Size; count: number; note?: string }

export async function order(o: Order, when?: Date) {
  "use server";
  return server.collection("orders").create({ ...o, when });
}
```

Passing `{ item: "Tea", size: "xl", count: 1 }` fails before the function runs with HTTP `400` and a clear error: `order: o.size should be "s" or "m" or "l", not text`.

- Supports `string`, `number`, `boolean`, `null`, literal types, unions, arrays, tuples, inline object types, `interface` (including `extends`), `Record`, `Partial`, `Date`, and `type`/`interface` aliases declared in the same file.
- Unresolvable types—such as imported types, generics, or `any`—skip validation and accept any value.
- ISO date strings coerce automatically into `Date` instances.
- For plain JSON or HTML form submissions, numeric strings (`"3"`) coerce to numbers and `"on"` coerces to booleans.

### Calling server functions over HTTP

Every `"use server"` function also has a dedicated HTTP endpoint accepting named arguments, listed in your app's [OpenAPI spec](/docs/openapi):

```sh title="Terminal"
curl -X POST http://localhost:8090/api/rpc/islands/order.tsx/order \
  -H 'Content-Type: application/json' \
  -d '{ "o": { "item": "Tea", "size": "m", "count": 2 } }'
```

Positional JSON arrays of arguments are accepted as well.

### Exposing functions as AI tools

Server functions can be exposed as tools for an [AI assistant](/docs/ai#server-functions-as-tools): the model invokes them, and Sluurp runs each call under the requesting user's permissions.

### Returning live collections

Return `server.live(collection, options)` to stream a reactive query to the browser. It accepts `filter`, `sort`, `expand`, and `limit` (for [sliding windows](/docs/sync#windows)):

```ts title="islands/orders.tsx"
export async function ordersOf(customer: string) {
  "use server";
  return server.live("orders", { filter: `customer = "${customer}"`, sort: "-created_at" });
}

// In the browser: reactive signal that updates automatically
const rows = await ordersOf(id);
rows(); // current orders, updating as records change
```

The server function runs once; updates then flow over the browser's [Sync](/docs/sync) WebSocket under the caller's collection rules, without keeping the server function alive. Nested promises in the return value resolve before serialization. During SSR, `rows()` returns the snapshot at render time.

### SSR deduplication and hydration

Sluurp keys RPC calls by file path, function name, and arguments:

- Results fetched while rendering a server page are embedded in the HTML response so client hydration reuses them without making duplicate requests. Subsequent user interactions query the server normally.
- Identical concurrent calls issued at the same time are deduplicated into a single request.

## Custom endpoints (`functions/`)

Each file under `functions/` registers an HTTP endpoint at `/api/fn/<name>`, versioned and rolled back together with your app:

```ts title="functions/order-summary.ts"
// Import local helper modules and JSON files
import { average } from "../lib/totals.ts";
import seasons from "../data/seasons.json" with { type: "json" };

export const rule = "@request.auth.id != null";
export const method = "GET";

export default async function (ctx) {
  const page = await ctx.collection("orders").list({ filter: `customer = "${ctx.auth.id}"` });
  return { average: average(page.items.map((o) => o.total)), season: seasons.autumn };
}
```

Use `upsert` to maintain a single record per key (such as last-read timestamps per user and feed). It updates a matching record or creates a new one combining both objects. Combined with a unique index on the match fields, concurrent requests safely converge on a single row:

```ts title="functions/seen.ts"
ctx.collection("seen").upsert({ person: ctx.auth.id, feed }, { at: ctx.now() });
```

### System privileges (`runAs`)

Export `export const runAs = "system"` to bypass caller collection rules—useful for returning aggregate statistics over private records. Because the function itself becomes the security boundary, return only safe summaries rather than raw restricted rows.

## Hooks and scheduled jobs

Files in `hooks/` run before every collection write regardless of source. Because hooks act as server policy, their database reads bypass collection rules so they can enforce cross-row invariants:

```ts title="hooks/projects.ts"
export async function beforeCreate({ record, db, reject }) {
  const led = await db.count("projects", `lead = "${record.lead}"`);
  if (led >= 2) reject(`already leading ${led} projects`);

  // Return the normalized record to persist
  return { ...record, name: record.name.trim() };
}
```

Files in `jobs/` execute on a cron schedule:

```ts title="jobs/nightly.ts"
export const schedule = "0 2 * * *";
export default async function (ctx) { /* … */ }
```

See [Hooks and events](/docs/hooks-and-events) and [Scheduled jobs](/docs/jobs).

## Execution environment

Server code executes on [Bun](/docs/bun) inside worker threads alongside the core server, with access to:

- `ctx` (or `server`) for rule-enforced collection access as the caller
- Standard web globals: `fetch`, `URL`, `TextEncoder`, `crypto`, timers, `AbortController`, and `structuredClone`
- Any npm package installed via `bun add`

By default, `fetch` can contact any host because server code is trusted app code. Enable **Public addresses only** in Settings to block loopback and private network access, or enable **Only these** to restrict each function to explicitly allowed hosts. When fetching user-supplied URLs, pass `{ publicOnly: true }` to `fetch`. See [Security](/docs/security).

## The event loop

Server code runs asynchronously on a standard event loop. `fetch` returns immediately so independent requests execute concurrently:

```ts title="functions/prices.ts"
export default async function () {
  const [eur, usd] = await Promise.all([
    fetch("https://example.com/rates/eur").then((r) => r.json()),
    fetch("https://example.com/rates/usd").then((r) => r.json()),
  ]);
  return { eur, usd };
}
```

Response bodies stream incrementally, making them suitable for large downloads, SSE streams, and long polling:

```ts title="functions/follow.ts"
export default async function () {
  const response = await fetch("https://example.com/events");
  let lines = 0;
  for await (const chunk of response.body) {
    lines += new TextDecoder().decode(chunk).split("\n").length - 1;
    if (lines > 100) break;
  }
  return { lines };
}
```

### Time limits

- **5 seconds continuous CPU:** Functions that execute JavaScript continuously without yielding (such as an infinite loop) are terminated after 5 seconds. Time spent awaiting network I/O or timers does not count toward this limit.
- **60 seconds total wall time:** Any call is terminated after 60 seconds total, including I/O wait.
- **Non-blocking workers:** Server code executes in Bun workers separate from HTTP request handling, so slow calls never block the rest of the server.
- **Cancellation:** Use `AbortController` to cancel outbound requests. If a client disconnects, Sluurp stops waiting for the response.
- **Hooks and live views:** Follow the same limits; keep write hooks fast because they run synchronously before the write completes.
