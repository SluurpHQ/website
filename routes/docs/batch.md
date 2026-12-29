---
title: Batches and reasons
description: Execute multiple collection writes in a single atomic transaction and record a change reason for audit history.
section: Data
order: 8
---

# Batches and reasons

Combine multiple record writes into one atomic SQLite transaction and attach an audit reason to each change.

A batch executes a list of write requests together so either every write succeeds or the entire transaction rolls back. Any reason attached to the batch is recorded alongside every change in collections with history enabled. Send a batch to `POST /api/batch`:

```http title="HTTP"
POST /api/batch
X-Sluurp-Reason: Spring schedule

{
  "requests": [
    { "method": "POST",   "url": "/api/collections/shifts/records", "body": { "day": "mon", "slot": 1 } },
    { "method": "PATCH",  "url": "/api/collections/shifts/records/s0000000000001", "body": { "slot": 2 } },
    { "method": "DELETE", "url": "/api/collections/shifts/records/s0000000000002" }
  ]
}
```

- **Atomic execution:** If any request fails validation or an access rule, the whole transaction rolls back and the response identifies which request failed.
- **Per-request authorization:** Each operation is authorized as the calling user, matching standalone requests.
- **Hook restriction:** Collections with write hooks cannot be modified inside a batch because hooks execute outside the SQLite transaction.
- **Shared reason:** Supply a reason via the `X-Sluurp-Reason` header or a top-level `"reason"` property in the JSON body; Sluurp attaches it to every mutation in the batch.

## Recording a reason for single writes

Pass `{ reason }` on individual mutations with the client SDK:

```ts title="app.ts"
await sluurp.collection("prices").update(id, { value: 7 }, { reason: "Supplier price increase" });
await sluurp.collection("prices").delete(id, { reason: "Duplicate entry" });
```

Reasons appear in the record's [history](/docs/history) alongside the actor and timestamp.
