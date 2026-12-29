---
title: Deploying
description: Deploy Sluurp to production with cloud templates, Docker, systemd, HTTPS reverse proxies, structured logging, incremental backups, and upgrades.
section: Deploy & operate
order: 4
---

# Deploying

Run Sluurp in production with a reverse proxy for HTTPS, structured logs, incremental encrypted backups, and straightforward upgrades.

In production, a Sluurp deployment consists of one binary, one app directory, and one data directory—no external database server or build pipeline to maintain. Install the binary, create an administrator, and start the server:

```sh title="Terminal"
curl -fsSL https://raw.githubusercontent.com/SluurpHQ/releases/main/install.sh | sh
sluurp --dir /srv/sluurp/data superuser you@example.com
sluurp --dir /srv/sluurp/data serve --public /srv/sluurp/app --no-hot-reload
```

Features:

- Ready-made templates for Render, Railway, Fly.io, DigitalOcean, and Hetzner
- Official Docker image and systemd unit configuration
- Dedicated upload disks or S3-compatible object storage
- Structured JSON logs compatible with Grafana Loki, Splunk, Datadog, and Elastic
- Incremental local backups and client-side encrypted offsite S3 replication
- In-place upgrades by replacing the binary

## Cloud templates

Start from [SluurpHQ/starter](https://github.com/SluurpHQ/starter), which includes a sample app and platform manifests. Each platform attaches persistent disk storage so your database survives redeploys.

- **Render:** Click **Deploy to Render** in the starter repo (includes a 1 GB persistent disk).
- **Railway:** Create a project from the starter repo and attach a persistent volume mounted at `/data`.
- **Fly.io:** Run `fly launch`, create a volume named `data`, then run `fly deploy`.
- **DigitalOcean, Hetzner, or any Ubuntu/Debian VPS:** Paste [cloud-init.yaml](https://github.com/SluurpHQ/releases/blob/main/deploy/cloud-init.yaml) into user data when creating the server (under Advanced Options on DigitalOcean or Cloud Config on Hetzner) after filling in your domain, admin email, and license. It configures Sluurp as a systemd service behind Caddy with automatic HTTPS.

## Docker

```sh title="Terminal"
docker run -d -p 8090:8090 -v sluurp-data:/data -v "$PWD/app:/app" ghcr.io/sluurphq/sluurp
```

The container serves `/app` and stores data in `/data`. To bake your app into a custom image:

```dockerfile title="Dockerfile"
FROM ghcr.io/sluurphq/sluurp
COPY --chown=sluurp app /app
```

## Running on a Linux server

- `--dir` sets the data directory (one SQLite file per project). Back up this directory regularly.
- `superuser` prompts securely for a password without echoing it. Alternatively, leave it out and create the first admin through the browser using the one-time setup code printed in the startup logs ([The first administrator](/docs/auth#the-first-administrator)).
- `--no-hot-reload` disables file watchers in production.
- `--public` also accepts a [git repository URL](/docs/getting-started) (cloned on first launch and pulled on restart).

By default, Sluurp binds to `127.0.0.1:8090` (loopback only). Pass `--addr 0.0.0.0:8090` to accept external connections directly, or keep it on localhost behind a TLS reverse proxy.

## HTTPS

Sluurp serves HTTP; place a reverse proxy in front to terminate TLS. [Caddy](https://caddyserver.com) provisions and renews certificates automatically:

```text title="Caddyfile"
app.example.com {
  reverse_proxy 127.0.0.1:8090
}
```

Caddy proxies WebSockets for realtime, sync, and live cursors automatically. With nginx, forward the `Upgrade` and `Connection` headers.

Sluurp trusts forwarded client IP headers (`X-Forwarded-For`, `Forwarded`, `X-Real-IP`) from local or private-network proxies and `CF-Connecting-IP` from Cloudflare's edge, ignoring spoofed headers from untrusted clients so logs, rate limits, and security logs record accurate client IPs.

Automated vulnerability scanners probing paths like `/.env`, `/wp-login.php`, or `/actuator/env` immediately receive `404` before hitting your app. Repeat offenders are temporarily blocked for 15 minutes with exponential backoff on subsequent probes (local and private network addresses are exempt). Inspect blocked IPs, unblock clients, or disable auto-blocking under rate limits in the admin UI.

## CDN cache busting

CDNs like Cloudflare can cache static assets for hours regardless of origin headers. Sluurp automatically appends content-hash query strings to your app's stylesheets, scripts, and images (such as `/site.css?v=3q4olbmgv0`) across `href`, `src`, `srcset`, and same-origin `og:image` tags, allowing safe 1-year caching while ensuring deploys appear immediately.

## Running as a systemd service

```ini title="/etc/systemd/system/sluurp.service"
[Unit]
Description=Sluurp
After=network.target

[Service]
ExecStart=/home/sluurp/.sluurp/bin/sluurp --dir /srv/sluurp/data serve --public /srv/sluurp/app --no-hot-reload
User=sluurp
Restart=always
LimitNOFILE=1048576

[Install]
WantedBy=multi-user.target
```

```sh title="Terminal"
sudo systemctl enable --now sluurp
```

## Storage

All server state resides in the data directory (`--dir`, or `/data` in Docker):

| Path | Contents |
|---|---|
| `_system.db`, `default.db`, `<project>.db` | SQLite databases containing collections, users, settings, pages, and `Sluurp.files` |
| `storage/` | User-uploaded files, organized per project |
| `snapshots/` | Local incremental database backups |
| `disk/` | Files stored via [`Sluurp.disk`](/docs/server-library#sluurp-disk) (override with `SLUURP_DISK`) |
| `logs/` | Archived gzipped daily request logs older than 7 days |
| `bundles/` | Cached production frontend bundles (safely regenerable) |

Admin database backups snapshot SQLite databases only. Back up `storage/` (or `SLUURP_FILES`) separately, or store uploads in an S3-compatible bucket.

### Dedicated upload volume

Because file uploads often outgrow databases, you can place uploads on a separate disk or volume with `SLUURP_FILES`:

```sh title="Terminal"
SLUURP_FILES=/mnt/files sluurp --dir /srv/sluurp/data serve --public /srv/sluurp/app
```

In Docker, mount a dedicated volume either directly onto `/data/storage`:

```sh title="Terminal"
docker run -d -p 8090:8090 \
  -v sluurp-data:/data \
  -v /mnt/big-disk/sluurp:/data/storage \
  -v "$PWD/app:/app" ghcr.io/sluurphq/sluurp
```

or to a custom path via `SLUURP_FILES`:

```sh title="Terminal"
docker run -d -p 8090:8090 -e SLUURP_FILES=/files \
  -v sluurp-data:/data -v sluurp-files:/files \
  -v "$PWD/app:/app" ghcr.io/sluurphq/sluurp
```

When migrating existing uploads, stop Sluurp, copy `storage/` to the new volume, and restart with the updated path.

Monitor upload disk usage and free space under **Settings → Storage** in the admin UI, where you can also configure per-project and per-user upload [quotas](/docs/files#quotas).

### Object storage (S3)

For multi-server swarms or offsite file storage, configure any S3-compatible bucket (AWS S3, Cloudflare R2, Backblaze B2, or MinIO). Sluurp replicates uploads to the bucket and retrieves missing files on demand. See [Files storage](/docs/files#storage).

## Logs

Sluurp logs startup and runtime events to stdout, stores 7 days of HTTP request logs in SQLite for the admin **Logs** screen, and archives older requests daily to `logs/*.jsonl.gz`.

Enable structured JSONL logging to integrate with Grafana Loki, Splunk, Datadog, or the ELK stack:

```json title="sluurp.log"
{"timestamp":"2026-09-29T12:39:41.687Z","level":"INFO","target":"sluurp::http","message":"request","method":"GET","path":"/api/orders","status":200,"ms":3,"ip":"203.0.113.7","who":"users/k2x9"}
```

| Environment variable | Effect |
|---|---|
| `SLUURP_LOG_FILE=/var/log/sluurp/sluurp.log` | Write daily rotated JSONL files (`sluurp.log.2026-09-29`, retaining 14 days) in addition to console output. |
| `SLUURP_LOG_FORMAT=json` | Emit JSONL directly to stdout (ideal for Docker and cloud log collectors). |
| `RUST_LOG=sluurp=debug` | Standard Rust log filtering; set `sluurp::http=off` to omit HTTP request events. |

Query strings are stripped from logged paths so tokens in URLs never leak into logs. `who` records the authenticated actor from the request token.

Example Promtail configuration for Grafana Loki:

```yaml title="promtail.yaml"
scrape_configs:
  - job_name: sluurp
    static_configs:
      - targets: [localhost]
        labels: { job: sluurp, __path__: /var/log/sluurp/sluurp.log.* }
    pipeline_stages:
      - json: { expressions: { level: level, status: status, path: path } }
      - labels: { level: , status: }
```

Splunk Universal Forwarder, Datadog Agent, Filebeat, Vector, and Fluent Bit can tail the same JSONL files out of the box.

## Tuning for high concurrency

A single Sluurp instance handles tens of thousands of concurrent HTTP and WebSocket connections with minimal memory per connection. However, Linux defaults to 1,024 open file descriptors per process (and every socket counts as a file descriptor).

Sluurp raises its own soft limit to the OS hard limit on startup (controlled by `LimitNOFILE` in systemd, or `--ulimit nofile=1048576:1048576` in Docker). For high-traffic Linux hosts, tune kernel socket limits as well:

```ini title="/etc/sysctl.d/90-sluurp.conf"
net.core.somaxconn = 8192
net.ipv4.tcp_max_syn_backlog = 8192
net.ipv4.ip_local_port_range = 1024 65535
net.ipv4.tcp_tw_reuse = 1
fs.file-max = 2097152
```

```sh title="Terminal"
sudo sysctl --system
```

Apply the same file-descriptor limit to any reverse proxy (Caddy or nginx) in front of Sluurp, since each proxied connection holds two sockets.

## Backups

`sluurp backup` creates online backups of every project under `snapshots/` without downtime. Configure automated backup schedules and retention policies under **Backups** in the admin UI.

Backups are page-level incremental: the first snapshot stores the full database, while subsequent snapshots write only changed SQLite pages. A 10 GB database might write 10 GB initially and only a few hundred MB per night thereafter, yet every snapshot restores independently (`sluurp restore`) without replaying a chain.

Deleting an older snapshot automatically migrates any shared pages still needed by newer snapshots first. To compact a range of snapshots into a single standalone backup:

```sh title="Terminal"
sluurp squash 2026-09-01T02-00-00Z-scheduled 2026-09-30T02-00-00Z-scheduled
```

### Offsite

Replicate snapshots to any S3-compatible bucket (Cloudflare R2, AWS S3, Backblaze B2, or MinIO) under **Backups → Offsite** by configuring your endpoint, bucket, optional prefix, credentials, and encryption passphrase, then enabling **Copy offsite after each scheduled backup**.

- **Client-side encryption:** Snapshots encrypt locally before upload using Argon2id key derivation and AES-256-GCM. Object keys reveal no metadata, and neither plaintext data nor your passphrase ever leaves the server. Store your passphrase safely—without it, offsite backups cannot be decrypted.
- **Incremental uploads:** Only changed pages upload on each run.
- **Immutable copies:** Offsite backups are write-once; pruning or corruption on your server never deletes remote copies.
- **Protected credentials:** Bucket keys and passphrases are encrypted with your master key and never returned by the API.

The admin UI shows replication status, verifies remote objects end to end, and fetches snapshots back to disk. Equivalent CLI commands:

```sh title="Terminal"
sluurp backup --offsite              # create local backup and upload pending snapshots
sluurp backup list --offsite         # list remote backups
sluurp backup verify --offsite       # download, decrypt, and verify remote checksums
sluurp backup fetch NAME             # download a snapshot into snapshots/
sluurp restore latest --from-offsite # fetch and restore newest offsite backup (server stopped)
```

To restore onto a brand-new server with no existing config, provide offsite settings via environment variables:

```sh title=".env"
SLUURP_OFFSITE_ENDPOINT=https://<account>.r2.cloudflarestorage.com
SLUURP_OFFSITE_BUCKET=backups
SLUURP_OFFSITE_PREFIX=my-app
SLUURP_OFFSITE_ACCESS_KEY_ID=...
SLUURP_OFFSITE_SECRET_ACCESS_KEY=...
SLUURP_OFFSITE_PASSPHRASE=...
```

Environment variables override admin settings. `SLUURP_OFFSITE_REGION` is optional (defaults to `auto`; use `us-east-1` etc. for AWS).

## Upgrades

To upgrade Sluurp, back up your data, replace the binary, and restart the service. On startup, Sluurp upgrades internal tables and runs any pending app [migrations](/docs/migrations). Preview pending migrations beforehand with `sluurp migrate APP --plan`.

## Pre-building apps

Run `sluurp build` before deploying to bundle your frontend into `dist/` and package it alongside migrations into a timestamp- and commit-tagged `.tar.gz` archive that runs in production without installing dependencies on the server.
