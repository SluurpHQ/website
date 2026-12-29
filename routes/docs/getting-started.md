---
title: Getting started
description: Install Sluurp, create an app, and run it locally.
section: Get started
order: 2
---

# Getting started

Install Sluurp, scaffold a new project, and start the server.

Sluurp is distributed as a single executable. It stores data in a folder of SQLite databases and serves your API, admin UI, and frontend with no external dependencies to install.

> [!NOTE]
> Sluurp is open source under the [MIT License](/license). You can use it for personal and commercial projects at no cost.

## Install

On macOS and Linux:

```sh title="Terminal"
curl -fsSL https://raw.githubusercontent.com/SluurpHQ/releases/main/install.sh | sh
```

On Windows (PowerShell):

```sh title="PowerShell"
irm https://raw.githubusercontent.com/SluurpHQ/releases/main/install.ps1 | iex
```

Both installers place the `sluurp` binary in `~/.sluurp/bin`. Set `SLUURP_VERSION=v0.3.0` to install a specific release, or set `SLUURP_INSTALL` to choose a different directory.

## Create an app

```sh title="Terminal"
sluurp create my-app
```

This creates a `my-app/` directory and installs its npm packages. The starter project includes:

- `routes/`: server-rendered pages (a home page, a Markdown page, and a live to-do list synced across open tabs)
- `functions/`: a sample server endpoint
- `schema.json`: the `todos` collection schema and rules
- initial UI components from the component registry

If you omit the project name, `sluurp create` prompts you for one. Pass `--no-install` to skip installing npm packages during scaffolding.

## Run the server

```sh title="Terminal"
cd my-app
sluurp superuser you@example.com
sluurp serve --public .
```

`sluurp superuser` prompts for a password and creates an administrator account. You can also skip this step and create the first administrator in the admin UI on first launch.

Sluurp serves three base paths:

| Path | Description |
|---|---|
| `/` | Your application (from the `--public` directory) |
| `/api/` | REST, realtime, and sync APIs |
| `/_/` | Admin UI for collections, records, rules, logs, SQL, backups, and jobs |

## Add a collection

Create a collection through the admin UI or declare it in `schema.json`:

```json title="schema.json"
{
  "collections": [{
    "name": "todos",
    "schema": [
      { "name": "title", "type": "text", "required": true },
      { "name": "done", "type": "bool" },
      { "name": "author", "type": "relation", "relation": "users" }
    ],
    "rules": {
      "list": "author = @request.auth.id",
      "create": "author = @request.auth.id",
      "update": "author = @request.auth.id"
    }
  }]
}
```

On startup, `sluurp serve` automatically applies `schema.json` (found inside or beside the app folder). It adds new collections and fields without dropping existing ones.

To apply schema changes manually, run `sluurp schema apply schema.json`. Add `--drop` to remove collections or fields no longer listed in the file.

## Add a page

Here is a React page that displays todos and updates automatically whenever records change:

```tsx title="my-app/main.tsx"
import { createRoot } from "react-dom/client";
import { useLive } from "@sluurp/react";

function Todos() {
  const { rows } = useLive("todos", { sort: "-created_at" });
  return <ul>{rows.map((t) => <li key={t.id}>{t.title}</li>)}</ul>;
}

createRoot(document.getElementById("app")!).render(<Todos />);
```

Add an `index.html` that loads `./main.tsx` and a `package.json` listing React, then run `bun install`. You do not need to install `@sluurp/react` or `@sluurp/client`: Sluurp provides both packages automatically and writes their TypeScript declarations into `.sluurp/` for your editor. Running `sluurp serve --public ./my-app` bundles the page and hot-reloads the browser whenever you save.

Next, explore server-rendered pages in [Server components and islands](/docs/server-components), call backend code directly with [Server functions](/docs/server-functions), or build collaborative views with [Sync](/docs/sync).

## Serve from a git repository

`--public` also accepts a git repository URL. Sluurp clones the repository into the current directory on first run and pulls updates on subsequent starts.

```sh title="Terminal"
sluurp serve --public https://github.com/you/your-app
```

- Append a path to serve a subdirectory: `…/repo/reports`.
- Append `@<ref>` to target a specific branch or tag: `…/repo@v2`.
- Without a subdirectory, Sluurp serves the repository root, or `app/` if the root does not contain an app.

Sluurp delegates git operations to your local `git` binary, so private repositories work wherever `git clone` works. Local modifications in the clone are never overwritten.

## Deploy

- `sluurp compile` builds a standalone binary bundling both Sluurp and your app.
- `sluurp push` uploads an immutable app bundle, and `sluurp deploy` assigns a release channel to it.
- `sluurp rollback` switches a channel back to its previous bundle.

See [Deploying](/docs/deploying) for production server setup, HTTPS, and backups.
