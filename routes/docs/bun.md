---
title: Built on Bun
description: How Sluurp embeds Bun to run server code, bundle pages, and install npm packages while keeping data in SQLite.
section: Get started
order: 4
---

# Built on Bun

How Sluurp uses Bun for JavaScript execution, bundling, and package management alongside its Rust and SQLite core.

Sluurp ships as a single executable with [Bun](https://bun.sh) embedded inside it. Bun handles JavaScript execution, frontend bundling, and npm packages, while Sluurp handles SQLite storage, access rules, authentication, sync, history, and the admin UI.

## What Bun handles

- **Server code execution:** Functions, routes, jobs, and queues run in Bun inside isolated worker threads. Any call your code makes through `ctx` (such as `ctx.collection("posts").list()`) still enforces Sluurp's collection rules for the calling user.
- **Frontend bundling:** Bun bundles React applications and pages automatically and applies hot updates whenever you save.
- **Package management:** `sluurp bun add zod` runs Bun's package manager and `sluurp bunx` runs package binaries. npm packages that rely on Node.js APIs—including external database drivers—work inside your server code.

## Custom HTTP route handlers

Any file in `routes/` that exports an HTTP method handler (`GET`, `POST`, etc.) handles requests directly:

```ts title="routes/visits.ts"
import { SQL } from "bun"

const pg = new SQL(process.env.DATABASE_URL!)

export async function GET() {
  return Response.json(await pg`select count(*)::int as visits from visits`)
}
```

This example uses Bun's built-in PostgreSQL client. Bun also supports MySQL and SQLite out of the box, and third-party npm drivers such as `oracledb` work as well.

## Accessing your data

Sluurp stores application data in SQLite with full-text search and [vector search](/docs/search) built in. Access collections through `ctx` (or `server`) so collection rules apply automatically for the requesting user.

You can also open the same SQLite file read-only with `bun:sqlite` for custom reports or exports. Vector search is not available through `bun:sqlite` directly—use `near` via `ctx` for semantic queries.
