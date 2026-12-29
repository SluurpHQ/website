---
title: Welcome to Sluurp
description: Sluurp is a backend and app server in a single binary. Start here.
section: Get started
order: 1
---

# Welcome to Sluurp

Sluurp is a complete backend and application server in a single executable.

<div class="doc-cards not-prose">
<a class="doc-card" href="/docs/collections"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg><strong>Data</strong><span>SQLite collections, SQL-compiled access rules, authentication, file storage, and revision history.</span><em>Start with <code>schema.json</code></em></a>
<a class="doc-card" href="/docs/server-functions"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/></svg><strong>Server</strong><span>Server functions, server-rendered pages, scheduled jobs, queues, email, and payments.</span><em>Start with <code>"use server"</code></em></a>
<a class="doc-card" href="/docs/sync"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg><strong>Realtime</strong><span>Live collections synced across connected clients over one WebSocket, with optimistic updates and live cursors.</span><em>Start with sync</em></a>
<a class="doc-card" href="/docs/agents"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/></svg><strong>AI</strong><span>Reactive agents, a unified interface for AI models, and MCP tools for coding agents.</span><em>Start with <code>agents/</code></em></a>
</div>

## Get started

<div class="doc-cards not-prose">
<a class="doc-card" href="/docs/getting-started"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3"/><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/></svg><strong>Getting started</strong><span>Install Sluurp, create an app, and run it locally in a few minutes.</span></a>
<a class="doc-card" href="/docs/learn/components"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg><strong>Learn</strong><span>Build your first interactive pages step by step: components, state, lists, forms, and data loading.</span></a>
</div>

## What's included

- **Database:** SQLite collections (one database file per project) with row- and field-level access rules, change history, and full-text search.
- **Authentication:** Passwords, magic links, passkeys, two-factor authentication, OAuth providers, and role-based access.
- **API:** Auto-generated REST, realtime, and sync endpoints for every collection, plus a typed browser client.
- **App server:** Server-rendered React and Markdown pages, hydrated browser islands, and `"use server"` functions.
- **Background processing:** Scheduled jobs, task queues, durable workflows that survive restarts, and outbound email.
- **AI:** Reactive agents triggered by data changes or events, plus a single API for calling AI models.
- **Admin UI:** Built-in management interface at `/_/` for collections, records, rules, logs, SQL queries, backups, and jobs.

## Overview

Sluurp ships as a single executable, `sluurp`. It stores data in SQLite files inside a data directory and serves your API, admin UI, and frontend from the same process. No external database or companion services are required.

```sh title="Terminal"
sluurp create my-app                 # scaffold a new app
sluurp serve --public .              # run the app, API, and admin UI
sluurp push . --deploy production    # save an immutable bundle and deploy it
```

You write your app's pages, data model, and server logic. Sluurp handles storage, authentication, routing, bundling, and live updates under a single set of access rules.

## Architecture

Sluurp's core server is written in Rust and stores project data in SQLite. It embeds [Bun](/docs/bun) to execute server code, bundle frontend pages, and manage npm packages. Multiple servers can form a [swarm](/docs/swarms) that replicates data and files automatically.

## Design goals

- **Single binary:** Everything an app needs ships in one executable, simplifying local setup and deployment.
- **SQL-enforced security:** Access rules are defined once on each collection and compiled directly into every SQL query.
- **Fast by default:** Pages render on the server, queries execute in-process against SQLite, and only interactive islands ship client JavaScript.
- **Convention over configuration:** Folder names determine routing and server behavior, with sensible defaults out of the box.
- **Standard data format:** Your data lives in standard SQLite files that any SQLite tool can inspect or back up.

Found a bug or missing a feature? [Report a bug](https://github.com/SluurpHQ/releases/issues/new?template=bug.yml) or [suggest a feature](https://github.com/SluurpHQ/releases/issues/new?template=idea.yml).
