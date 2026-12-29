---
title: Why SQLite
description: Why Sluurp uses an embedded SQLite database, its trade-offs, and benchmark results.
score: 2048
section: Get started
order: 5
---

# Why SQLite

Why Sluurp uses an embedded database, what trade-offs it makes, and how it performs.

Sluurp is built around a single binary and a single data file per project, with no external services to manage. That architecture requires an embedded database: requiring a separate PostgreSQL server up front defeats the goal of zero-ops deployment.

## Benefits

- **No network round trip:** Queries run as in-process function calls instead of crossing a network socket. For the small indexed lookups most web pages perform, eliminating network latency removes most of the overhead.
- **Zero database administration:** There is no separate database server to install, upgrade, tune, or monitor. Running `sluurp serve` is the entire deployment.
- **One file per project:** Each project maps to its own SQLite database file. Multi-tenant setups become a directory of files, backups are file copies, and migrating a tenant is moving a file.
- **Concurrent reads:** In WAL mode, concurrent readers never block each other or the writer. Sluurp sizes the read connection pool to the host CPU count so read throughput scales across cores.
- **Matching client-side filtering:** [Sync](/docs/sync) evaluates filter expressions in the browser using the same semantics as SQLite, so narrower queries can be answered immediately from rows already in memory.
- **Real SQL tables:** Collections are standard SQLite tables with real indexes, unique constraints, and SQLite's query planner—not JSON blobs in a generic key-value store. Access rules and filters compile directly to parameterized SQL.

## Trade-offs

**Single writer at a time.** SQLite serializes writes, so read throughput scales with CPU cores while writes execute sequentially. Because Sluurp keeps write transactions short (writing the row, recording history if enabled, and re-checking the rule), the write queue stays fast. Most applications—online stores, internal tools, and per-tenant SaaS apps—have ample headroom. If your workload requires tens of thousands of concurrent writes per second into a single table, choose a database built for high write concurrency.

**Durable commits by default.** Sluurp configures SQLite with `synchronous = FULL`, so every acknowledged write survives a power loss. In a [swarm](/docs/swarms), commits also wait for replication to a majority of nodes, adding one network round trip.

## Database alternatives considered

| Database | Why Sluurp does not use it by default |
|---|---|
| **PostgreSQL** | Requires running and operating a separate database server. Because Sluurp's storage layer sits behind an internal trait, PostgreSQL support can be added later as a driver for deployments that outgrow SQLite. |
| **CockroachDB** | Written in Go with no embeddable library. Since v24.3, the self-hosted Core edition has been discontinued and its source-available license restricts redistribution. |
| **pgrust** | A Rust rewrite of PostgreSQL that is progressing quickly, but it is licensed under AGPL-3.0, cautions against storing critical data, and does not yet offer an embeddable build. |
| **Turso** | An MIT-licensed, in-process Rust rewrite of SQLite compatible with the SQLite file format, featuring async I/O and concurrent writes. It is a strong candidate for Sluurp's future storage engine, and the storage trait allows swapping drivers without migrating data. |

## Benchmarks

Run `sluurp bench` to benchmark Sluurp on your own hardware. It exercises the full storage pipeline—rule compilation, filter parsing and parameter binding, SQLite execution, and JSON serialization—using a temporary data directory, reporting throughput alongside median and p99 latencies.

```sh title="Terminal"
sluurp bench            # formatted table and summary score
sluurp bench --json     # machine-readable JSON output
```

Results on an AMD Ryzen 7 9800X3D (8 cores, 16 threads), Windows, 10,000 rows, Sluurp 0.1.0:

| Operation | Concurrency | Ops/sec | Median | p99 |
|---|---|---|---|---|
| Create | 1 | 6,308 | 0.124 ms | 0.336 ms |
| Create | 32 | 3,939 | 4.656 ms | 60.301 ms |
| Read one row by ID | 1 | 21,728 | 0.04 ms | 0.098 ms |
| List 20 (indexed filter) | 1 | 7,975 | 0.116 ms | 0.199 ms |
| Read one row by ID | 32 | 25,847 | 0.66 ms | 14.915 ms |
| List 20 (indexed filter) | 32 | 23,222 | 1.354 ms | 3.417 ms |
| Count by group (10,000 rows) | 32 | 24,041 | 1.084 ms | 5.323 ms |
| List 20 with row rule | 32 | 41,618 | 0.681 ms | 2.423 ms |
| Update one field | 32 | 7,721 | 2.186 ms | 41.342 ms |
| Create with history enabled | 32 | 2,946 | 6.399 ms | 72.496 ms |
| List 20 historical (`asOf`) | 32 | 6,513 | 4.044 ms | 29.912 ms |
| Delete | 32 | 1,912 | 10.319 ms | 83.838 ms |

**Score: {{ score }}.** The composite score is the geometric mean of each operation's throughput relative to a reference machine, multiplied by 1,000. Each operation carries equal weight regardless of scale, so a machine twice as fast across the board scores roughly {{ round(score * 2, -2) }}. Individual runs vary by a few percent. This test machine scores roughly double the reference because the baseline predates optimizations to `asOf` queries and write-lock retry timing.

### Comparison with bare SQLite

The same single-threaded operations run directly through `rusqlite` with identical SQLite pragmas and prepared statements, without rule compilation, filter parsing, connection pooling, or JSON encoding:

| Operation (single caller) | Ops/sec | Median | p99 |
|---|---|---|---|
| Create | 11,404 | 0.065 ms | 0.161 ms |
| Read one row by ID | 214,210 | 0.005 ms | 0.005 ms |
| List 20 (indexed filter) | 47,475 | 0.021 ms | 0.03 ms |
| Count by group (10,000 rows) | 4,651 | 0.21 ms | 0.348 ms |

Reading a row by ID takes about 5 µs in bare SQLite versus 45 µs through Sluurp; the difference comes from compiled view rules, connection pool dispatch, and JSON serialization. Creating a row takes about 0.07 ms in bare SQLite versus 0.11 ms through Sluurp, which also re-verifies the create rule inside the transaction.

Key takeaways from the numbers:

- **Reads scale across cores:** ID lookups, indexed list queries, rule-filtered pages, and 10,000-row aggregations each complete in roughly 1 ms at tens of thousands of operations per second.
- **Writes serialize cleanly:** A single caller creates a row in about 0.1 ms. Under 32 concurrent writers, total throughput remains steady as transactions queue cleanly.
- **Historical queries stay fast:** SQLite reconstructs `asOf` results in a single query from the change log and caches the snapshot until an earlier timestamp changes (down from roughly 1 second previously).
- **Deletes keep pace:** Even with soft-delete writes to the recycle bin, deletes run close to creates with history enabled. Tightening write-lock retry intervals from up to 100 ms to sub-millisecond retries increased 32-caller delete throughput 2.5× (from 778/s) and update throughput 2×.

## Scaling beyond one machine

To run across multiple machines, deploy a [swarm](/docs/swarms). One leader node handles writes, every node maintains a full replica of the data, and commits succeed once a majority of nodes persist them.

Each standalone server and each swarm node requires its own data directory. Sluurp locks the directory on startup and exits with an error if another server is already using it, preventing two instances from corrupting the same SQLite file.

Because every project is a separate SQLite file, sharding projects across machines later is a routing change—moving a database file and updating a route—rather than implementing distributed joins.
