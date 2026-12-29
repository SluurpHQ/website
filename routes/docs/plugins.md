---
title: Plugins
description: Install versioned, checksum-verified plugins from registries, build custom JavaScript, WebAssembly, or native plugins, and host public or private registries.
section: Plugins
order: 1
---

# Plugins

Extend Sluurp with versioned, checksum-verified plugins from public or private registries, or write your own in TypeScript, WebAssembly, or any native language.

Plugins add capabilities—such as Pages, Forms, AI, billing, regional e-invoice formats, custom file loaders, or external database connectors—without upgrading the Sluurp binary. Every plugin installs at a pinned version with SHA-256 verification and automatic dependency resolution:

```sh title="Terminal"
sluurp plugin add peppol            # install latest release
sluurp plugin add peppol@^1         # install latest 1.x release
sluurp plugin list                  # list installed and available plugins
sluurp plugin update                # update all plugins within their ranges
sluurp plugin update peppol         # update a single plugin
sluurp plugin remove peppol
```

Features:

- Pinned versions with SHA-256 checksums and semver dependency resolution
- App-like folder layout supporting routes, client SDKs, admin screens, hooks, jobs, and migrations
- Multi-language support via WebAssembly (Wasmtime) or external native processes
- Support for custom public and private git registries

## Installing plugins

Run plugin commands from your app directory (or pass `--app ./app`). Plugins from Sluurp's official registry are added to `package.json` and locked in `bun.lock`; plugins from third-party registries or local folders are recorded under `"sluurp"` in `package.json`. Sluurp caches installed plugin files, versions, and checksums in its internal store. Commit `package.json` and `bun.lock` so fresh deployments install identical versions and reject checksum mismatches.

Installing a new plugin never upgrades existing plugins. Running `sluurp plugin update <name>` updates only the named plugin (including transitive plugins such as `blocks` installed by Pages); omitting names updates all plugins within their configured ranges.

Install a local plugin folder (during development or from a local package):

```sh title="Terminal"
sluurp plugin add ../my-plugins/invoices
```

Local plugins are recorded as `"invoices": "file:../my-plugins/invoices"` in `package.json`, skipped during `plugin update`, and still resolve their own registry dependencies automatically.

By default, plugins install from Sluurp's registry at `https://sluurp.org/registry`, which also powers the [Marketplace](#marketplace).

## Versions and dependencies

Each plugin release corresponds to a git tag `name@version` in its registry. `plugin.json` specifies compatible Sluurp versions and semver dependencies in `deps`. Bare names reference other plugins; `npm:` prefixes install npm packages via `bun add`:

```json title="plugin.json"
{
  "name": "acme-invoices",
  "version": "1.2.0",
  "main": "acme-invoices.ts",
  "sluurp": ">=0.2.0",
  "deps": {
    "peppol": "^1.0.0",
    "npm:pdfmake": "^0.2.20",
    "font:Inter": ""
  }
}
```

Sluurp resolves the entire dependency graph before writing any files, selecting the highest version satisfying every constraint.

Cross-registry dependencies prefix the plugin with the registry identifier (`"acme/plugins:invoices": "^2.0.0"`). Installation succeeds only if the app has explicitly added that registry (`sluurp plugin registry add acme/plugins`), preventing transitive dependencies from pulling code from untrusted sources.

Missing dependencies or unsatisfiable version conflicts abort installation cleanly and report the conflicting constraints.

Declared `npm:` dependencies install into the app's `package.json` via `bun add` and can be imported normally (`import pdfMake from "pdfmake"`) in both browser and server code.

Sluurp blocks removing any plugin required by another installed plugin, and automatically prunes orphaned transitive dependencies when removing a plugin.

## Custom routes

Declare custom HTTP endpoints in `plugin.json`:

```json title="plugin.json"
{
  "routes": [
    { "base": "/api/billing" },
    { "base": "/api", "paths": ["shared/*"], "maxBody": 10 }
  ]
}
```

Requests under `base` matching `paths` (default `**`) route to `functions/api.ts` (or the function specified by `fn`). `*` matches one path segment and `**` matches multiple segments. Inside the handler, paths are stripped of `base` (so `/api/billing/invoices/1` arrives as `/invoices/1`). `maxBody` sets the maximum payload size in MB (default `2`).

Built-in Sluurp routes take precedence. Among plugins, the longest matching `base` wins. Plugin routes activate immediately upon installation without restarting the server.

## Private hosts

Plugin code can call `fetch` on any host unless **Public addresses only** is enabled in Settings. If a plugin needs access to a private host (such as a local AI server), declare those hosts in `plugin.json`:

```json title="plugin.json"
{ "fetch": ["localhost", "127.0.0.1"] }
```

Declared hosts appear on the plugin's Marketplace page and are permitted when the plugin is installed, unless explicitly blocked by an administrator under **Outbound requests**.

## Client SDK extensions

Export browser code from `client/index.ts` (or `.js`), which apps import as `plugin:<name>`. Plugins can attach methods directly to `@sluurp/client`:

```js title="client/index.js"
import { Sluurp } from "@sluurp/client";

Sluurp.extend("invoices", function () {
  const client = this;
  return {
    list: () => client.send("/invoices"),
  };
});
```

```ts title="app.tsx"
import "plugin:invoices";

const { items } = await sluurp.invoices.list();
```

Provide TypeScript augmentations in `client/index.d.ts` using `declare module "sluurp" { export interface Sluurp { readonly invoices: … } }`. Editors resolve plugin client types automatically from the installed package.

## Inter-plugin imports and RPC

Plugins can import another plugin's main export using `plugin:name` (with optional semver range verification) alongside their own local files:

```ts title="acme-invoices.ts"
import { money } from "plugin:peppol@^1/format.ts";
import { rules } from "./rules.ts";
```

Direct imports are strictly scoped to the plugin and its declared plugin dependencies—they cannot read application files or arbitrary disk paths.

### Calling another plugin (`ctx.plugins.call`)

To access another plugin's state, settings, or collections, invoke `ctx.plugins.call(plugin, name, body)`. Sluurp runs that plugin's `calls/<name>.ts` as the requesting user while passing the calling plugin's name in `ctx.query.from` (which callers cannot forge):

```ts title="plugins/tickets/functions/api.ts"
const { id, url } = ctx.plugins.call("payments", "start", { payee: "shop", cents: 1200, what: "Concert ticket", back, ref });
```

### Querying all plugins (`ctx.plugins.ask`)

`ctx.plugins.ask(file, body)` invokes `<file>.ts` across every installed plugin that defines it (running with system privileges) and returns `[{ plugin, answer }]`. For example, Payments uses `ask("payees", …)` to discover payees registered by other plugins.

## Plugin directory layout

Plugins mirror the directory conventions of a Sluurp app—include only the folders you need:

```text title="plugins/my-plugin/"
plugin.json        # metadata, version, deps, routes, and fetch hosts
functions/         # server functions; functions/api.ts handles declared routes
hooks/             # record lifecycle hooks (run before app hooks)
jobs/  queues/     # scheduled jobs and queue workers
migrations/        # schema and data migrations executed on install
admin/             # custom admin UI screens, cards, and actions
client/index.ts    # browser SDK imported as plugin:<name>
islands/           # browser islands embedded as <name>:<island>
migrate.ts         # handles plugin-specific keys in app migrations (e.g. { "feeds": … })
mcp.ts             # MCP tools exposed to coding agents
model.ts           # custom AI model provider (see AI)
site/              # head tags, sitemap entries, and feeds for server pages
```

Plugins marked `"dev": true` in `plugin.json` (such as Storyboard and Hawkeye) act as development tools: they remain inert in production and never run on swarm nodes.

## Main module exports

A plugin's `main` module executes in a Bun worker under the same time limits as server code, with access to web globals, `fetch`, and `Sluurp.*` utilities (without direct access to app collections). Supported exports:

| Export | Purpose |
|---|---|
| `invoiceFormat` | Adds an e-invoice format alongside PDFs for matching issuer countries: `{ name, label, countries, contentType, extension, build(invoice) }` |
| `extensions`, `transform(source, path)` | Registers a custom file extension loader transforming source into a JS/TS module |

## Calling plugins from server code

Import a plugin's main exports by name in functions, hooks, jobs, or routes:

```ts title="functions/count.ts"
import { count } from "plugin:wordcount";

export default async (ctx) => count(ctx.query.text);
```

Arguments and return values cross the boundary as serialized data, keeping plugin execution isolated from app code.

To import a specific server module directly into your script (working identically for local folders and registry packages), include its subpath:

```ts title="jobs/reminders.ts"
import { dueSoon } from "plugin:invoices/server/core.ts";

export const schedule = "0 7 * * *";
export default async (ctx) => dueSoon(ctx);
```

Always import via `plugin:<name>/…` rather than relative paths into `plugins/`, since installed registry packages do not live in the local `plugins/` folder and editor types resolve under the `plugin:` specifier.

## Plugins in other languages

### WebAssembly

Compile compute-intensive logic from Rust, Go, Zig, or C to `.wasm` and wrap it in a thin TypeScript entry point:

```ts title="wordcount.ts"
import engine from "./engine.wasm";

export async function count(text: string) {
  const out = await engine.run({ stdin: text });
  return JSON.parse(out.stdout);
}
```

Sluurp compiles `.wasm` modules once to native machine code via Wasmtime. Modules execute in an isolated memory sandbox (up to 4 GB RAM, no disk or network access, no JS CPU timeout). Call numeric exports via `engine.call("name", 1, 2)` or invoke WASI executables with `engine.run({ stdin })`. Sluurp's official registry includes `wordcount` (Go) and `jseval` (QuickJS compiled from Rust) as examples.

### Native executable plugins

For integrations that require external system libraries, hardware access, or process isolation, declare an executable in `plugin.json`. Sluurp spawns it lazily on first call and keeps it running:

```json title="plugin.json"
{ "name": "oracle", "version": "1.0.0", "run": "bin/{platform}/oracle" }
```

Server code calls native plugins with the same import syntax, including transaction support:

```ts title="functions/order.ts"
import oracle from "plugin:oracle";

const rows = await oracle.query("select * from orders where id = :1", [id]);

await oracle.transaction(async (tx) => {
  await tx.execute("update stock set n = n - 1 where id = :1", [item]);
  await tx.execute("insert into orders …", [item]);
});
```

`transaction()` commits on normal return and rolls back on thrown errors. Transactions opened manually with `begin()` roll back automatically if left open when the script exits.

**Wire protocol:** Requests and responses stream over stdin/stdout as length-prefixed (4-byte) CBOR messages with call IDs for concurrent multiplexing. CBOR preserves `BigInt`, exact decimal strings, `Date`, and `Uint8Array`. Large result sets can return Apache Arrow columnar batches directly.

**Go SDK:** Install `go get github.com/SluurpHQ/releases/sdk/go`:

```go title="main.go"
package main

import "github.com/SluurpHQ/releases/sdk/go"

func main() {
	sluurp.Serve(sluurp.Functions{
		"hello": func(c *sluurp.Call) (any, error) { return "hello " + c.String(0), nil },
	})
}
```

Each call runs in its own goroutine. Transactional plugins implement `begin` (returning a transaction ID), `commit`, and `rollback`, reading the active transaction from `c.Tx`. See the `kv` example for Arrow and transaction usage.

**Platform binaries:** Place compiled executables under `bin/<platform>/` (`linux-x86_64`, `linux-aarch64`, `macos-aarch64`, `windows-x86_64`). Sluurp downloads only the binary matching the host platform, and keeps `src/` excluded from releases.

**Security:** Because native executables run with the server process's OS permissions, they are disabled unless explicitly allowlisted via `SLUURP_NATIVE_PLUGINS=oracle,kv`.

## Writing and publishing plugins

Maintain plugins in a git registry repository containing one folder per plugin plus an `index.json` manifest. Scaffold and release with the CLI:

```sh title="Terminal"
sluurp plugin new acme-invoices --registry .      # scaffold folder, plugin.json, and main file
sluurp plugin release acme-invoices --registry .  # compute checksums, update index.json, commit, and tag acme-invoices@0.1.0
git push --follow-tags
```

Every release requires a matching version section in `CHANGELOG.md` (`## 1.2.0`), which appears in the Marketplace under "What changed".

Marketplace metadata fields in `plugin.json`:

| Field | Description |
|---|---|
| `title` | Human-readable display name (such as `"Billing BE"`); defaults to capitalized `name` while `name` remains the package ID |
| `description`, `pitch`, `keywords` | Summary text, one-line card pitch, and search keywords |
| `kind`, `category` | Plugin type (feature, integration, UI component, template, theme, example) and Marketplace category |
| `license` | License identifier (for example, `MIT`) |
| `icon`, `cover`, `homepage`, `author` | Emoji, image URL, or admin icon (`icon:card`); cover banner image; project URL; author name |
| `README.md` | Overview page displayed in the Marketplace |
| `docs/*.md` | Documentation pages with frontmatter (`title`, `description`, `section`, `order`) and adjacent images |
| `media/` | Screenshots and short videos (PNG, JPEG, WebP, GIF, AVIF, MP4, WebM) displayed in the Marketplace without installing into apps |

### Plugin documentation

Store documentation in `docs/*.md` alongside images inside the plugin directory so docs ship with the release. Official plugin docs also publish directly onto sluurp.org (for example, `docs/hawkeye.md` publishes at `/docs/hawkeye`), organized in the sidebar by frontmatter `section` and `order` and indexed by docs search.

```text
hawkeye/
  plugin.json
  docs/
    hawkeye.md          ---  title: Hawkeye, section: Frontend, order: 10  ---
    hawkeye-frames.png  ![Hawkeye frames](hawkeye-frames.png)
```

Installed plugin docs also appear inside the admin UI's **Help** section and are readable by coding agents via the MCP `help` tool. You can embed interactive demos by exporting `islands` from an admin extension:

```md title="docs/using-it.md"
Try it here:

<sluurp-island src="note-demo"></sluurp-island>
```

```tsx title="admin/notes.tsx"
function NoteDemo() {
  const [added, setAdded] = React.useState(0);
  return <Button onClick={() => setAdded(added + 1)}>Add a note ({added})</Button>;
}

export const islands = { "note-demo": NoteDemo };
```

Omit `main` from `plugin.json` if your plugin only provides functions, migrations, browser code, or admin screens without custom main-module exports.

## Official plugins

Official plugins from SluurpHQ are open source under the [MIT License](https://github.com/SluurpHQ/plugins-pro):

| Plugin | Description |
|---|---|
| [Storyboard](/docs/storyboard), [Hawkeye](/docs/hawkeye) | Visual component workbench and multi-screen preview tools |
| [Board](/docs/board) | Collaborative whiteboard embeddable inside any document |
| [Calls](/docs/calls) | Built-in video calling for your application |
| [Pages](/docs/pages) | Notion-style block editor with folders, boards, forms, and signups |
| [Invoicing](/docs/payments#invoicing) | Issuers, catalogs, subscriptions, invoicing, bank matching, and wallets (includes Payments) |
| [Payments](/docs/payments) | Online checkout via Stripe, Mollie, Paddle, or Lemon Squeezy |
| Store | Sell digital goods (e-books, courses, downloads, plugins) with Stripe Connect payouts, reviews, and buyer-only delivery |
| Licenses | Self-hosted license server with custom key prefixes, Ed25519 signing, server-bound activation, revocation, and issuance ledger |

Store builds on the **Storefront** plugin, which provides the app-store UI also used by the Marketplace.

## Marketplace

Install the `marketplace` plugin to add an in-admin app store featuring curated sections, category views, search, detailed plugin pages (docs, screenshots, videos, reviews, dependencies, license, and changelogs), an Updates tab, a Library of installed plugins, and What's New. You can install compatible versions, update individually or in bulk, and remove unused plugins (dependencies required by other installed plugins cannot be removed).

Available update counts appear beside Marketplace in the admin sidebar, and Sources at the bottom lets you add or remove registries.

Marketplace operations work on directory-served apps (`sluurp serve --public app`), updating `package.json` and the server store, running plugin migrations, and mounting new admin screens live without a page reload. Superusers can also automate plugin management via `GET /api/plugins` (`?fresh=1` refreshes registries) and `POST /api/plugins/install`, `/remove`, `/update`, and `/registries`.

## Custom registries

Register your own plugin registry before installing from it:

```sh title="Terminal"
sluurp plugin registry add acme/sluurp-plugins
sluurp plugin add acme/sluurp-plugins:acme-invoices
```

Registries can be a GitHub `owner/repo`, any git URL (`git@gitlab.com:acme/plugins.git`, `ssh://…`, `https://….git`), or a local directory.

**Private registries:** Sluurp delegates git access to your local `git` binary, using existing SSH keys, credential helpers, `gh auth login`, or deploy keys. Where git credentials are unavailable, supply a GitHub token via `SLUURP_PLUGIN_TOKENS=acme/sluurp-plugins=…` (or `acme=…` for an entire org) or `GITHUB_TOKEN`. Tokens support `ENC(…)` encryption and are only sent to GitHub for the matching registry.

**Registry allowlisting:** Sluurp's official registry (`https://sluurp.org/registry`) is always allowed. Third-party registries are allowed only when explicitly registered by the app, and can be further restricted server-wide via `SLUURP_PLUGIN_REGISTRIES=acme/sluurp-plugins,…`.
