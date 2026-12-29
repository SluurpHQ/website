---
title: History and AS OF
description: Record every collection change with author, timestamp, and reason, and query historical snapshots using asOf or SQL:2011 temporal syntax.
section: Data
order: 6
---

# History and AS OF

Track every write with who made it, when, and why, and query collections as they existed at any past point in time.

When history is enabled on a collection, Sluurp logs each mutation inside the same SQLite transaction as the write, capturing the updated record, actor, timestamp, and optional reason. Enable it in `schema.json` or in the admin UI:

```json title="schema.json"
{ "name": "prices", "history": true, "schema": [ … ] }
```

Enabling history immediately snapshots all existing rows as a baseline so historical queries are complete from that point forward.

Features:

- Point-in-time queries (`asOf`) on both record lists and aggregations
- Full per-record version logs with one-call restoration
- Optional change reasons attached to single writes or batches
- SQL:2011 `FOR SYSTEM_TIME AS OF` queries in the admin SQL console

## Querying historical data

Pass `asOf` to read a collection at a past timestamp, call `history()` to inspect a record's revisions (newest first), and call `restore()` to revert to a previous sequence number:

```ts title="app.ts"
// Read the collection as of the end of June
await sluurp.collection("prices").list({ asOf: "2026-06-30" });

// Inspect a record's revisions and restore an earlier version
await sluurp.collection("prices").history(id);
await sluurp.collection("prices").restore(id, seq, { reason: "Undo" });
```

Over HTTP, `asOf` works on aggregation endpoints too, and `/changes` returns the ordered change log:

```http title="HTTP"
GET /api/collections/prices/aggregate?op=avg&field=value&group=product&asOf=2026-06-30

// Ordered change log
GET /api/collections/prices/changes?since=0
```

Sluurp evaluates the collection's `view` rule against each historical version, ensuring users cannot read past versions of records they were not authorized to view.

## Caching and rate limits

Sluurp reconstructs a requested historical snapshot once and caches it per collection so repeated queries and pagination stay fast. The server keeps a bounded number of cached timestamps per collection; if too many distinct timestamps are requested simultaneously, excess requests receive `429 Too Many Requests` so heavy historical queries do not degrade normal traffic.

## Recording change reasons

Attach a `reason` to document why a change occurred:

```ts title="app.ts"
await sluurp.collection("prices").update(id, { value: 7 }, { reason: "Supplier price increase" });
```

Over HTTP, pass the `X-Sluurp-Reason` header. A [batch](/docs/batch) applies one shared reason to all changes in the transaction.

## Temporal SQL queries

The admin SQL console supports SQL:2011 temporal table syntax while ordinary `SELECT` statements continue querying current rows:

```sql title="SQL"
SELECT product, avg(value)
FROM prices FOR SYSTEM_TIME AS OF '2026-06-30'
GROUP BY product;
```

Before executing the query, Sluurp rewrites temporal table references to reconstructed point-in-time snapshots from the change log under the same table name.

## Pages revision history

[Pages](/docs/pages) uses the same underlying change log to track who edited a page, when, and why, allowing you to restore any earlier revision.
