---
title: Collections and rules
description: Collections map directly to SQLite tables, with row- and field-level access rules compiled into SQL queries.
section: Data
order: 1
---

# Collections and rules

Collections are standard SQLite tables whose access rules compile directly into the SQL queries that read and write them.

Because rules are part of the query itself rather than a post-fetch filter, unauthorized rows never leave SQLite. Create a collection in the admin UI or define it in `schema.json`:

```json title="schema.json"
{
  "collections": [{
    "name": "todos",
    "schema": [
      { "name": "title", "type": "text", "required": true },
      { "name": "done", "type": "bool" }
    ],
    "rules": { "list": "@request.auth.id != null" }
  }]
}
```

Features:

- Ten field types plus composite and unique indexes
- Five operation rules (`list`, `view`, `create`, `update`, `delete`) and per-field rules
- Read-only view collections backed by a SQL `SELECT` query
- Auto-generated REST, realtime, and typed client APIs for every collection

## Fields

Supported field types are `text`, `number`, `bool`, `email`, `url`, `date`, `json`, `select`, `relation`, and `file`. Collections also support composite and unique indexes.

Define a collection with `"extends": "_users"` to attach custom user profile fields sharing the same record ID as `_users`.

Every record automatically includes five system fields:

| Field | Description |
|---|---|
| `id` | 15 alphanumeric characters generated on creation; IDs sort chronologically. |
| `created_at`, `updated_at` | Creation and last-update timestamps in UTC (`2026-10-01T14:48:54Z`). |
| `created_by`, `updated_by` | Actor that created or last updated the row: a user ID, `system` for server writes, or a migration tag such as `migration:V2`. |

A collection can also declare `created_by` or `updated_by` explicitly in its schema—for example, as a relation to `users`. Sluurp still populates the field automatically whenever a write omits it.

## Rules

Each collection supports five operation rules:

```json title="schema.json"
"rules": {
  "list":   "@request.auth.id != null",
  "view":   "@request.auth.id != null",
  "create": "author = @request.auth.id",
  "update": "author = @request.auth.id",
  "delete": "author = @request.auth.id || @request.auth.staff = true"
}
```

- Omitting a rule restricts the operation to superusers. Setting a rule to `""` makes it public.
- `list` filters rows inside the SQL query so callers only see permitted records and pagination totals remain accurate.
- `view`, `update`, and `delete` return `404` instead of `403` when denied, avoiding leaking whether a record ID exists.
- After a write, Sluurp re-evaluates the rule inside the same transaction; any write that would violate the rule is rolled back.

Individual fields can also carry read and write rules—for example, restricting who can view a salary or change a status. Sluurp enforces field rules in the same SQL query. See [Rules](/docs/rules).

## Using the API

Every collection exposes REST and SSE endpoints automatically:

```http title="HTTP"
GET    /api/collections/todos/records?filter=done=false&sort=-created_at
POST   /api/collections/todos/records
PATCH  /api/collections/todos/records/:id
DELETE /api/collections/todos/records/:id

// Server-Sent Events filtered by collection rules
GET    /api/realtime?subscribe=todos
```

In the browser, use `@sluurp/client`:

```ts title="app.ts"
import { Sluurp } from "@sluurp/client";
const sluurp = new Sluurp();
await sluurp.collection("todos").create({ title: "Milk", author: sluurp.authStore.record.id });
const open = await sluurp.collection("todos").list({ filter: "done = false" });
```

Sluurp parses filter expressions and compiles them to parameterized SQL. Filters referencing unknown fields are rejected before any SQL is generated.

## Views

A view collection is a read-only collection populated by a SQL `SELECT` query, useful for reports that join or aggregate other collections. Views support `list`, `filter`, `sort`, `expand`, and aggregation, governed by their own `list` and `view` rules.

```json title="schema.json"
{
  "name": "order_counts",
  "type": "view",
  "query": "SELECT customer AS id, count(*) AS orders FROM orders GROUP BY customer",
  "rules": { "list": "@request.auth.staff = true", "view": "@request.auth.staff = true" }
}
```

- Reference collection names directly in the query; Sluurp maps them to their SQLite tables.
- The query must be a single read-only `SELECT` statement returning an `id` column for each row.
- Column types are inferred as numbers or text by default. Declare fields explicitly in `schema` to assign specific types—such as a relation so `expand` works.
- View queries read underlying tables directly, bypassing their individual rules. Write the view's own `list` and `view` rules appropriately for its audience.
- Underlying collections cannot be deleted while a view depends on them. To change a view's SQL query, delete and recreate the view.
- [Sync](/docs/sync) does not push live updates for views; a synced query over a view returns a static snapshot as of when it was read.

## Table naming

Every collection corresponds to a SQLite table with the same name. In the admin [SQL console](/docs/admin-ui), `SELECT * FROM notes` queries the `notes` collection directly.

- **Application collections** use plain names: `notes`, `orders`.
- **Managed system collections** start with `_`: `_users`, `_superusers`.
- **Internal Sluurp tables** start with `__`: `__posts`, `__settings`, and full-text search indexes such as `__fts_notes`.

Collection names cannot begin with `_` or `sqlite_`, preventing collisions with Sluurp or SQLite internal tables.

## Projects

Each project is stored in its own SQLite database file, and queries never span projects. Every app is scoped to a single project so its server code cannot access another project's data.
