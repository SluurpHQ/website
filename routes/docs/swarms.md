---
title: Swarms
description: "Run multiple Sluurp servers as a Raft-replicated cluster with a single writer, full local read replicas, distributed files, cross-node rooms, and zero-downtime upgrades."
section: Deploy & operate
order: 6
---

# Swarms

Run multiple Sluurp servers as a unified cluster with automatic SQLite replication, distributed file storage, cross-node realtime rooms, and zero-downtime upgrades.

A swarm coordinates multiple Sluurp nodes behind a single leader: every node serves reads locally from its own synchronized replica, writes commit via Raft quorum to prevent data loss on node failure, and adding a node takes one command—no shared filesystem or external database cluster required.

Initialize the first node with `cluster init`:

```sh title="Terminal"
sluurp cluster init --cluster-addr 10.0.0.1:7946
sluurp serve
```

Features:

- Single leader with Raft quorum commits before acknowledging writes
- Local reads on every node with read-your-own-writes consistency
- 3-way zone-aware file replication across nodes
- Cross-node realtime rooms, Sync subscriptions, and live views
- Zero-downtime rolling upgrades with automatic pre-handover rollback
- Mutual TLS between nodes backed by a swarm-managed certificate authority

> [!NOTE]
> Swarms are a new feature. Everything documented here is implemented and tested; a Helm chart and log compaction are planned next.

## Creating a swarm

`sluurp cluster init` prints a join token. Run `serve --join` on each additional machine:

```sh title="Terminal"
sluurp serve --join SLUURP1-… --cluster-addr 10.0.0.2:7946
```

`--cluster-addr` specifies the private address other nodes use to reach this node (keep cluster port `7946` off the public internet). For Docker or Kubernetes, you can pass the token via `SLUURP_JOIN`. A node only needs `--join` on its first launch; afterward it rejoins automatically.

> [!WARNING]
> **Give every node its own data directory.** Never mount a shared Docker volume or network share into multiple swarm nodes. SQLite does not support concurrent multi-host writes over shared disks, and Sluurp locks each data folder (`.sluurp.lock`), causing a second node to exit immediately. Nodes synchronize exclusively via replication.

```sh title="Terminal"
sluurp cluster status    # inspect nodes, current leader, and replication lag
sluurp cluster token     # generate a join token for adding another node
```

## Load balancing and DNS

Sluurp nodes do not load-balance external HTTP traffic themselves; place a reverse proxy or load balancer in front. Because any node can serve any request, start one or more nodes with `--dns` to advertise healthy nodes automatically via DNS:

```sh title="Terminal"
sluurp serve --join SLUURP1-… --cluster-addr 10.0.0.2:7946 --addr 0.0.0.0:8090 --dns 127.0.0.1:8053
```

Example Caddy configuration terminating TLS with dynamic discovery:

```text title="Caddyfile"
app.example.com {
	reverse_proxy {
		dynamic a {
			name sluurp
			port 8090
			resolvers 127.0.0.1:8053
			refresh 5s
		}
		lb_policy least_conn
		health_uri /api/health
	}
}
```

- `dynamic a` polls `--dns` every few seconds for healthy nodes and routes traffic to them on the specified HTTP port. Nodes advertise `--advertise`, or fall back to `--addr` (substituting the cluster host when listening on `0.0.0.0`).
- For heterogeneous HTTP ports, query SRV records (`dynamic srv _http._tcp.sluurp`) and configure system DNS to route `.sluurp` to the node resolver (for example, `DNS=127.0.0.1:8053` and `Domains=~sluurp` in `/etc/systemd/resolved.conf.d/`).
- The built-in DNS server listens on both UDP and TCP (Caddy queries over TCP).
- Run `--dns` on the load balancer host or across two nodes for redundancy, keeping the port off the public internet. Avoid port `5353` (reserved for mDNS/Avahi).
- `lb_policy cookie` optionally improves live-view stickiness, though nothing requires sticky sessions—every node guarantees read-your-own-writes consistency.

## Replication behavior

**Database records:** All writes execute on the leader. Follower nodes forward incoming write requests transparently to the leader and return the response, so clients can hit any node. A transaction commits only after a majority of nodes persist it to disk—if the leader crashes right after responding, the write survives; if quorum cannot be reached, the write fails cleanly everywhere. Every node applies committed transactions atomically in identical order.

Single-leader serialization eliminates write conflicts: concurrent [atomic numeric updates](/docs/api#atomic-numeric-updates) (`likes+: 1`) add accurately, unique constraints hold cluster-wide, [batches](/docs/batch) commit atomically, schema changes replicate everywhere, and realtime/Sync/live-view subscribers receive updates regardless of which node they connect to.

**Read-your-own-writes:** Followers serve reads locally from replicas that may trail the leader by a few milliseconds. Every write response includes its log index, which `@sluurp/client` attaches to the next request; a follower that has not yet applied that index waits briefly (typically ~1 ms) before answering so clients never read stale data after saving.

**Consistency verification:** Every few seconds, the leader compares replica checksums at identical log indices. Any divergence (such as manual edits to a database file) logs an error and flags the node in `sluurp cluster status`.

**Files and backups:** Uploads and backups replicate across 3 nodes in distinct availability zones (configured via `--zone`). Uploads succeed once 2 nodes confirm receipt, and nodes missing a file stream chunks in parallel from peers that hold it.

**Realtime rooms:** Presence, typing indicators, and live cursors bridge across all nodes automatically.

**Plugins:** Installing, updating, or removing plugins through the admin Marketplace or `/api/plugins` executes on the leader and replicates plugin artifacts to every node (nodes that miss an event catch up within a minute). Running `sluurp plugin add` locally on a swarm node is rejected to avoid node drift. Development plugins (`dev: true`, such as Storyboard and Hawkeye) do not replicate or run in production. External models fetched by plugins (such as Hugging Face embeddings) are downloaded once per node.

## Upgrading a swarm

A release combines a Sluurp binary and your app directory. Only the leader executes `schema.json` updates and app/plugin migrations, replicating resulting changes through the cluster log. Any node whose app code targets a different schema version than the active swarm automatically stops serving API traffic and drops out of [DNS discovery](#load-balancing-and-dns) until upgraded, ensuring code and schema never mismatch.

### Single-host zero-downtime upgrade (`sluurp cluster upgrade`)

Replace a running node on the same machine with zero downtime and zero lost writes by pointing `cluster upgrade` at the new release:

```sh title="Terminal"
sluurp --dir data cluster upgrade \
  --next data-next \
  --cluster-addr 127.0.0.1:7947 --web 127.0.0.1:8092 \
  --start "sudo systemctl start myapp@next" \
  --stop "sudo systemctl stop myapp@next" \
  --stop-old "sudo systemctl stop myapp@live" \
  --check /api/health
```

The upgrade proceeds in four stages:

1. **Join:** Initializes `--next` as a new swarm member and replicates existing data.
2. **Start:** Runs `--start` to launch the new release and waits until it catches up, becomes a voting member, and passes its health check while the existing node keeps serving traffic.
3. **Handover:** Transfers leadership to the new node, which runs migrations and begins serving once `--check` passes; the old node stops serving API requests.
4. **Leave:** Removes the old node from the swarm and executes `--stop-old`.

**Rollback:** If any failure occurs before handover (startup error, sync timeout, or failed health check), Sluurp removes the new node, runs `--stop`, and leaves the running node untouched. Once migrations execute after handover, fix forward with a subsequent release (test migrations beforehand using `sluurp --dir data clone data-copy`).

A standalone single server can adopt this workflow simply by running `sluurp cluster init` to form a single-node swarm.

### Rolling multi-node upgrades

Upgrade nodes one at a time:

1. **Upgrade followers first:** Stop one follower, update its binary and app folder, and restart it. It catches up and waits (`sluurp cluster status` displays `"waiting for the leader's data model"`) while existing nodes keep serving.
2. **Transfer leadership last:** On an upgraded follower, run `sluurp cluster lead`. Leadership moves over, migrations run, and all upgraded nodes begin serving. Finally, upgrade and restart the former leader.

Inspect node versions with `sluurp cluster status`. Permanently decommission a node with `sluurp cluster leave` (stepping down first if it is the leader).

## Node failure and recovery

Nodes exchange heartbeats every 2 seconds. If the leader disappears, remaining nodes elect a new leader within seconds. A node unreachable past the grace window (10 minutes by default, configurable via `SLUURP_SWARM_GRACE`) is evicted from the swarm and its replicated files are re-replicated onto healthy nodes to restore 3-way redundancy. Background scrubbing periodically verifies stored copies and repairs corruption automatically.

Temporarily offline nodes catch up automatically from the cluster log upon reconnect. Newly joined nodes snapshot all projects from the swarm before following the log. Every committed write fsyncs to disk before confirmation, protecting against power loss.

To restore a backup into a swarm, stop all nodes, restore the backup on one node, initialize a fresh swarm on it with `sluurp cluster init`, and rejoin the remaining nodes (`sluurp restore` refuses in-place restores on a live swarm node to prevent divergence).

## Cluster security

`sluurp cluster init` generates a private certificate authority for the swarm. All inter-node communication uses mutual TLS with CA-signed certificates; the join token pins the CA fingerprint and embeds a one-time enrollment secret, and each joining node generates its own private key locally. Unauthenticated connections to the cluster port cannot access anything beyond initial enrollment.
