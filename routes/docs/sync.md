---
title: Sync
description: Keep filtered collection lists synchronized in the browser over a single WebSocket, with optimistic writes, local caching, and live cursors.
section: Realtime
order: 2
---

# Sync

Keep filtered collection queries synchronized in the browser over a single WebSocket, with optional local persistence across visits.

A synced list (called a **shape**) is a live filtered view of a collection. Sluurp sends the initial rows and then streams every insert, update, and delete that matches the filter, removing the need for manual polling or list patching. In React, use `useLive`:

```tsx title="app.tsx"
import { useLive } from "@sluurp/react";

function Orders() {
  const { rows } = useLive("orders", { filter: 'customer = "cust000000001"' });
  return <ul>{rows.map((o) => <li key={o.id}>{o.total}</li>)}</ul>;
}
```

Outside React, `new Sync().shape("orders", { filter })` exposes the same rows as a reactive signal, and `shape.update(id, { total: 8 }, { reason: "Discount" })` applies optimistic writes immediately.

Features:

- Single multiplexed WebSocket (`/api/sync`) with automatic reconnect
- Per-client rule enforcement on every change
- Optimistic writes that automatically roll back if the server rejects them
- Instant client-side subset queries and link-hover preloading
- Sliding windows (`limit`/`loadMore`), live `expand` relations, and per-row signals
- Live multiplayer cursors with custom shared state

## How sync works

- **Single WebSocket:** Every active shape on the page shares `/api/sync` and reconnects automatically after drops.
- **Per-user authorization:** Rows are queried under the authenticated user's permissions, and every subsequent change is re-evaluated per client before delivery so restricted rows never leak.
- **No stale overwrites:** The server sends the latest row state rather than raw diffs, preventing older updates from overwriting newer ones.
- **Optimistic writes:** Mutations go through the standard collection API and revert cleanly if rejected by the server.
- **Optional IndexedDB cache (`keep: true`):** Restores the last known rows immediately from IndexedDB on the next visit while fresh rows load from the server. Disabled by default so data is not stored on disk unless requested. Applies to lists up to 2,000 rows, partitioned per user, and cleared on sign-out.

## Synced reads

In the browser, `listAll` also uses synced lists automatically. The first time a view runs a query (collection, filter, and sort), Sluurp fetches the rows over the sync WebSocket. Subsequent reads of the same query return immediately from the live in-memory cache with no extra network request. Navigating back to a previous view displays up-to-date data right away, including edits made by other users in the meantime. Immediately after the client writes to a collection, the next read hits the server to reflect the write.

Because each cached query stays subscribed in memory and is re-checked on writes, the client caps the cache by memory (~16 MB, or 32 MB on devices reporting 8 GB RAM or more) and by subscription count (128), evicting the least recently used queries first.

Set `sluurp.syncedReads = false` to always query the server directly.

For reactive UIs, use `useLive` in React or `live` (a signal) anywhere. Computed values derived from multiple live collections recalculate automatically when any dependency changes:

```tsx title="app.tsx"
import { live } from "@sluurp/client/sync";
import { computed } from "@sluurp/twist/signals";

const orders = live(sluurp.collection("orders"), { filter: 'region = "north"' });
const customers = live(sluurp.collection("customers"), { filter: 'region = "north"' });
const average = computed(() => mean(orders().filter((o) => customers().some((c) => c.id === o.customer)).map((o) => o.total)));
```

## Client-side subset queries

If a new query is strictly narrower than a shape already held in memory, the browser evaluates it locally right away without waiting for a server round trip. For example, if the page already holds all tasks, opening a view of open tasks or your own open tasks renders immediately while the server subscription catches up in the background.

```ts title="app.ts"
const tasks = live(sluurp.collection("tasks"));
// Later, on another view: satisfied immediately from cached rows above
const open = live(sluurp.collection("tasks"), { filter: "done = false" });
```

A query qualifies as a subset when its filter keeps every clause of an existing shape and adds conditions with `&&`. The browser evaluates filters with the same semantics as SQLite and falls back to the server whenever it cannot be certain (for example, relation traversal like `customer.region` or mixed numeric/text comparisons).

Optimistic writes behave consistently across shapes: marking a task done removes it from an open-tasks shape immediately, creating a matching row inserts it into every matching shape, and a server rejection reverts all affected views.

## Preloading on hover

The client tracks which shapes each route reads during its first few seconds after navigation. When a user hovers over, touches, or focuses a link to that route, Sluurp starts loading those shapes ahead of the click so the destination renders with data already loaded.

No manual configuration is required. Route read profiles are stored locally per user and cleared on sign-out. Preloading is skipped automatically when the browser's data-saver preference is enabled. Add `data-preload="false"` to disable preloading on individual links (matching [server-rendered navigation](/docs/server-components#faster-navigation)).

## Loading and empty states

Check `ready()` to tell whether initial rows have arrived from the server, avoiding flashing an empty state like "No tasks yet" while loading:

```tsx title="app.tsx"
const open = live(sluurp.collection("tasks"), { filter: "done = false" });

{open.ready() && !open().length ? <p>No open tasks.</p> : ""}
```

Single-record queries follow the same pattern: until `liveRow(collection, id).ready()` is `true`, `undefined` means the row is still loading; once ready, `undefined` means the record does not exist or is not accessible. If no active shape contains the requested ID, Sluurp fetches that row individually.

Call `live(…).error()` to inspect server rejections (such as an invalid filter). The UI kit's `<Loading>` component accepts a live query directly: `<Loading of={open}>…</Loading>`.

## Windows

Passing `limit` creates a sliding window of the first N matching records in `sort` order—for example, the 50 newest posts or recent inbox messages. When a new matching record arrives at the top, the last record drops out; when a record leaves the window, the next record slides in. Only deltas are transmitted over the wire.

```tsx title="app.tsx"
const posts = live(sluurp.collection("posts"), { sort: "-created_at", limit: 50 });

{posts.hasMore() ? <Button onClick={() => posts.loadMore()}>Show more</Button> : ""}
```

- `hasMore()` returns whether additional matching rows exist beyond the current window.
- `loadMore(count)` expands the window by `count` rows (defaulting to the initial `limit`), keeping the newly loaded rows live as well.

Without `limit`, a shape holds up to 20,000 rows; queries exceeding that require a narrower filter or an explicit `limit`. Windows can also be served immediately from a wider in-memory shape when available.

## Related records

Use `expand` to embed related records (matching the [REST API](/docs/api#related-records)) and keep them live. If a customer's name changes, every synced order displaying that customer updates automatically even though the order row itself did not change:

```ts title="app.ts"
const orders = live(sluurp.collection("orders"), { filter: `region = "north"`, expand: "customer" });
// orders()[0].expand.customer.name
```

Reverse relations work too—for example, fetching posts with their three newest comments and updating automatically as new comments arrive:

```ts title="app.ts"
const posts = live(sluurp.collection("posts"), {
  sort: "-created_at",
  limit: 20,
  expand: { comments_via_post: { sort: "-created_at", limit: 3 } },
});
// posts()[0].expand.comments_via_post
```

The server tracks which related records each shape displays and re-evaluates access rules for the connected user before sending updates, preventing unauthorized data leaks. (Unlike systems that broadcast raw single-table change events and leave joins to the client, Sluurp resolves relations server-side.)

## Per-row signals

Every record in memory has its own fine-grained signal shared across all shapes containing it. When a single row changes, only computations reading that row re-run:

```tsx title="app.tsx"
import { liveRow } from "@sluurp/client/sync";

const a1 = liveRow(sluurp.collection("cells"), "demoa1000000000");
const doubled = computed(() => Number(a1()?.formula ?? 0) * 2);
```

`update` and `delete` apply optimistically to every shape and row signal holding that record and roll back on server rejection. Newly created records appear immediately in shapes whose filters the browser can evaluate, and appear in other shapes once confirmed by the server. `getOne(id)` reads locally from any synced shape holding the row (except immediately after a write to that collection, when it queries the server).

A row signal stays updated while the record belongs to an active shape (`live`, `listAll`, or `Sync.shape`). The [`sheet`](https://github.com/SluurpHQ/examples/tree/main/sheet) example uses this architecture so editing a spreadsheet cell recalculates only dependent formulas across every open browser. See [Examples](/examples).

## Monitoring synced lists

In the admin UI, **System → Synced lists** displays every active browser subscription grouped by connection:

- The query definition and current row count
- Number of updates processed plus total and slowest server evaluation times
- SQLite query plan indicator (index scan, full table scan, or temp B-tree sort); hover over the label to inspect the full `EXPLAIN QUERY PLAN` output

Full table scans are fine for small tables; for larger tables, add an index on filtered or sorted columns. Subscriptions highlight in red when a single update takes 50 ms or more.

Superusers can fetch the same diagnostics programmatically at `GET /api/sync/connections`.

## Live cursors

`@sluurp/client/cursors` renders live multiplayer pointers across an element, each with a distinct color and user label:

```ts title="app.ts"
import { liveCursors } from "@sluurp/client/cursors";
const stop = liveCursors("todos:*", { over: document.querySelector("main") });
```

- Pointer coordinates travel ephemerally over `/api/ws` (never written to the database) at most once per animation frame, with interpolation smoothing for jittery networks.
- Idle cursors fade out after 3 seconds and reappear on movement.
- Text selections (including inside inputs) display beside the user's cursor, scoped strictly to the tracked element.
- Topics target either a single record (`lists:abc`) or an entire collection (`todos:*`). Any user permitted to list the target can join.

Pass `state` and `onState` to broadcast arbitrary ephemeral state alongside each cursor. The [Sheet](/examples) example uses this to highlight each user's cell selection in their color:

```ts title="app.ts"
liveCursors("cells:*", { over: table, state: () => area(), onState: (others) => theirs.set(others) });
```

For pannable or zoomable surfaces such as whiteboards or maps, supply `space` with `from` and `to` coordinate transforms so cursors stay aligned in world coordinates regardless of each user's viewport:

```ts title="app.ts"
liveCursors("boards:abc", { over: canvas, space: { from: toCanvas, to: toWindow } });
```

When multiple widgets share the same topic on one page (such as two boards), assign each a distinct `channel` to isolate their cursors.
