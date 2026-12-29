---
title: Command line
description: Reference for every sluurp CLI command, common flags, and environment variables.
section: Deploy & operate
order: 1
---

# Command line

Reference for every `sluurp` CLI subcommand, common flags, and environment variables.

Every feature ships inside a single binary, `sluurp`. Run `sluurp --help` to list all commands, or `sluurp <command> --help` for detailed usage:

```sh title="Terminal"
sluurp serve --public ./app
```

All commands accept `--dir <DIR>` to set the data directory (one SQLite file per project; defaults to `sluurp_data` in the current directory). Run `sluurp -v` or `sluurp --version` to print the version.

Features:

- HTTP server, single-binary app compiler, and headless browser test runner
- Backups, restores, cloning, and schema/data migrations
- Embedded Bun CLI (`sluurp bun`, `sluurp bunx`)
- Release channels (`push`, `deploy`, `promote`, `rollback`)
- Plugins, swarms, encrypted secrets, and license management

## Serving and building

| Command | Description |
|---|---|
| `serve` | Start the HTTP server: REST/sync API, admin UI at `/_/`, and any `--public` apps |
| `compile` | Build a standalone executable embedding both Sluurp and an app |
| `test` | Run `tests/*.test.tsx` in headless Chrome, Edge, or Chromium against a fresh database; supports `--grep` and `--coverage` ([Testing](/docs/testing)) |

Common `serve` options:

| Option | Description |
|---|---|
| `--public DIR` | Serve an app folder or [git repository URL](/docs/getting-started) at `/`. Repeat with `NAME=DIR` to mount additional apps at `/NAME/`. |
| `--addr HOST:PORT` | Listen address (defaults to `127.0.0.1:8090`, local machine only) |
| `--port PORT` | Override only the port while keeping the host (`--port 3000`) |
| `--host HOST` | Override only the host while keeping the port (`--host 0.0.0.0` to accept external traffic) |
| `--no-hot-reload` | Disable file watching for production |
| `--admin-auto-login` | Auto-authenticate the admin UI as the first superuser from localhost without a password (development only; logs a startup warning; never use on exposed servers) |
| `--fetch-allow HOSTS` | Comma-separated private hostnames server `fetch` may contact when Public addresses only is enabled (`localhost`, `db.internal`, `*.internal`). Applies to all projects; equivalent to `SLUURP_FETCH_ALLOW` ([Server library](/docs/server-library#network)). |
| `--attach NAME=FILE` | Expose an existing SQLite database in place ([Existing SQLite databases](/docs/attach)) |
| `--events [ADDR]` | Enable the local UDP event listener ([Hooks and events](/docs/hooks-and-events)) |
| `--channel NAME`, `--apps` | Serve a published release channel or route registered apps by hostname instead of serving a directory |

```sh title="Terminal"
sluurp serve --public ./app --public reports=./reports --addr 0.0.0.0:8090
```

Startup output displays active endpoints:

```text title="Terminal"
  SLUURP v0.4.0  ready in 50 ms

  ➜ App:     http://localhost:8090/
  ➜ Admin:   http://localhost:8090/_/
  ➜ API:     http://localhost:8090/api/
  ➜ Network: use --addr 0.0.0.0:8090 to expose
  ➜ press h + enter to show help
```

Interactive terminal shortcuts while running (each followed by Enter): `o` opens the app in your browser, `a` opens the admin UI, `c` clears the screen, and `q` stops the server. In development, hot module updates log per file (`11:20:35 [sluurp] hmr update /routes/index.tsx`). Production builds print a bundle size table with raw and compressed sizes, highlighting assets over 500 kB.

ANSI colors are emitted only for interactive terminals; redirected logs, pipes, and runs with `NO_COLOR` set output plain text.

| Environment variable | Purpose |
|---|---|
| `SLUURP_FILES` | Directory for uploaded files ([Storage](/docs/deploying#storage)) |
| `SLUURP_DISK` | Root directory for `Sluurp.disk` |
| `SLUURP_LOG_FILE`, `SLUURP_LOG_FORMAT` | Structured JSON logging ([Logs](/docs/deploying#logs)) |
| `SLUURP_FETCH_ALLOW` | Same as `--fetch-allow` |
| `SLUURP_S3_BUCKET` (and S3 vars) | S3-compatible file storage ([Files](/docs/files#storage)) |
| `NO_COLOR` | Disable ANSI colors |

## Data and backups

| Command | Description |
|---|---|
| `migrate APP` | Run pending [migrations](/docs/migrations); `--plan` previews without modifying data |
| `schema plan`, `schema apply` | Diff or apply `schema.json` against a database |
| `import FILE` | Import collections and seed records from a JSON import file |
| `superuser EMAIL [PASSWORD]` | Create an administrator or reset their password. Omitting `PASSWORD` prompts securely without saving it in shell history. |
| `backup` | Create an incremental backup of all projects under `snapshots/`. Add `--offsite` to replicate pending backups to [offsite storage](/docs/deploying#offsite). |
| `backup list`, `backup verify [NAME]` | List backups or verify every page checksum; pass `--offsite` to inspect offsite copies |
| `backup fetch NAME` | Download an offsite backup into `snapshots/` |
| `restore NAME` | Restore a backup while the server is stopped (`sluurp restore latest` or a specific snapshot name). Saves a safety backup of existing data first. Add `--from-offsite` to fetch and restore directly. |
| `squash FROM TO` | Collapse backups from `FROM` through `TO` into a single standalone snapshot at `TO` |
| `clone DIR` | Copy server data into another directory for staging (read-only copy detached from swarm membership; `--replace` overwrites an existing clone) |
| `migrations` | List internal Sluurp migrations applied to a project |
| `bench` | Run local storage benchmarks ([Why SQLite](/docs/why-sqlite)) |

## Packages and cache

Manage npm dependencies with Bun (`bun add`, `bun install`) and add UI components via shadcn (`bunx shadcn add button @sluurp/date-picker`; see [Components](/docs/components)).

| Command | Description |
|---|---|
| `bun ARGS` | Run the embedded Bun binary directly (`sluurp bun add zod`, `sluurp bunx shadcn add dialog`) |
| `cache` | Display production bundle cache location and size; `cache clear` empties it |

## Bundles and release channels

| Command | Description |
|---|---|
| `push DIR` | Save an immutable app bundle; `--deploy CHANNEL` deploys it immediately |
| `bundles` | List stored bundles and current channel assignments |
| `deploy CHANNEL BUNDLE` | Assign a bundle to a channel after taking an automatic data snapshot |
| `promote FROM TO` | Point channel `TO` at the bundle currently deployed on `FROM` (such as `staging` → `production`) |
| `rollback CHANNEL` | Revert a channel to its previous bundle (reverts app code only; database migrations remain applied) |

Standard release flow: push a bundle to `staging`, verify it, promote to `production`, and roll back if needed. Serve a channel with `serve --channel production`, or serve multiple registered apps by hostname with `serve --apps` and `sluurp app add NAME --host … --channel …`—channel updates switch live without restarting Sluurp:

```sh title="Terminal"
sluurp push ./app --label v1.4 --deploy staging
sluurp promote staging production
sluurp rollback production
```

For git-driven deployments, connect a repository with `sluurp app add`. Manage connected repos with `app list`, `app sync NAME` (deploy current commit), `app seed NAME` (apply bundle `seeds/`), and `app remove NAME` (disconnect while keeping existing bundles).

## Plugins and swarms

| Command | Description |
|---|---|
| `plugin add/remove/update/list` | Install and manage [plugins](/docs/plugins); use `plugin new` and `plugin release` to create and publish your own |
| `cluster init`, `cluster status`, `cluster token` | Initialize a [swarm](/docs/swarms), inspect node status, and generate join tokens for `serve --join` |

## Configuration, security, and licensing

| Command | Description |
|---|---|
| `env encrypt`, `env enc`, `env dec`, `env rotate` | Encrypt secrets in `.env` files with the master key and rotate keys ([Environments and secrets](/docs/environments)) |
| `outbound` | Inspect and manage outbound host rules for server code ([Security](/docs/security)) |
| `license keygen`, `import-key FILE`, `import-ledger FILE` | Manage signing keys and ledgers when self-hosting the [Licenses plugin](/docs/plugins#licenses). Stores the signing key encrypted as `LICENSES_SIGNING_KEY` (use `--env` to select environment; defaults to `production`). |

## Utilities

| Command | Description |
|---|---|
| `emit NAME [JSON]` | Send an event over UDP to a server running with `--events` |
| `i18n` | Find unused translation keys in `i18n.json`; `--prune` deletes them |
| `types DIR` | Generate `.sluurp/` editor TypeScript definitions and tsconfig inside an unserved directory (such as a plugins repo) |
| `tailwind FILES` | Output generated Tailwind CSS for the given files (`--css` merges an app stylesheet) |
