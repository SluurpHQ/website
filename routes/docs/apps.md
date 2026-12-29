---
title: Project structure
description: The directory layout of a Sluurp app and what each folder does.
section: Get started
order: 3
---

# Project structure

How a Sluurp application is organized on disk and what each folder controls.

A Sluurp app is a folder of React and TypeScript files. File locations determine routing and runtime behavior, so very little configuration is needed.

```text title="my-app/"
package.json       # React, npm packages, and plugins (bun install); Sluurp's client is built in
components.json    # shadcn configuration; components/ui and components/sluurp
index.html         # single-page app entry point (loads main.tsx, bundled by Bun)
routes/            # server-rendered pages: routes/posts/[slug].tsx, docs/sync.md
islands/           # interactive browser components embedded in server pages
functions/         # HTTP endpoints at /api/fn/<name>
hooks/             # <collection>.ts lifecycle hooks: beforeCreate, beforeUpdate…
jobs/              # scheduled tasks: export const schedule = "0 7 * * *"
agents/            # reactive handlers triggered by collection changes or events
queues/            # <name>.ts workers for ctx.queue(name) tasks
workflows/         # durable multi-step workflows that survive restarts
views/             # server-driven live views
i18n.json          # translation strings
schema.json        # collections, fields, indexes, and access rules
migrations/        # V1__*.json, V2__*.sql versioned schema and data migrations
admin/             # custom admin UI screens and actions
plugins/           # local app plugins alongside registry-installed plugins
```

## Frontend

An app containing `index.html` runs as a single-page application. Bun bundles it on the fly and hot-reloads changes as you save.

An app containing `routes/` renders pages on the server from React server components and Markdown files. Only islands and `"use client"` components run in the browser. See [Server components and islands](/docs/server-components).

- Install npm packages with `bun add`.
- Install UI components from shadcn and [Sluurp's registry](/docs/components).
- Tailwind CSS works with zero setup; Sluurp generates the stylesheet automatically from the classes used in your files.

## Server code

Functions, hooks, jobs, agents, live views, and server-rendered pages run on Bun inside worker threads. Server code accesses collections through the `server` API, which matches the browser client API. Functions and server pages execute with the calling user's permissions, so collection rules are always enforced. Background jobs and agents have no user caller and run with system permissions.

## Several apps on one server

To host multiple apps from a single Sluurp instance, pass `--public` once for each app:

```sh title="Terminal"
sluurp serve --public ./shop --public reports=./reports --public wiki=./wiki
```

The first app mounts at `/`. Each named app mounts at its own path prefix (`/reports/`, `/wiki/`) with isolated functions and jobs.
