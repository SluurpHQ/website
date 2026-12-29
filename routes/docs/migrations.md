---
title: Migrations
description: Versioned schema and data migrations in JSON, JavaScript, or SQL, applied automatically in order with rollback snapshots.
section: Data
order: 5
---

# Migrations

Versioned schema and data migrations in JSON, JavaScript, or SQL, executed once in version order on startup.

An app's `migrations/` directory stores one file per migration version, following Flyway naming conventions. When Sluurp starts, it runs each pending migration once in order: fresh installations execute every file, while existing databases run only newly added versions.

```text title="migrations/"
V1__init.json          # collections, using the same format as schema.json
V2__sample_data.json   # seed records (omit if no sample data is needed)
V3__catalog.js         # generate or transform data in JavaScript
V4__orders_total.json  # schema update via merge patch
V5__tidy.sql           # raw SQL statements
R__views.sql           # repeatable migration: re-runs whenever contents change
```

Features:

- JSON declarations for collections and records, JS/TS scripts for computed data, and raw SQL files
- `$id_` placeholders for cross-referencing generated record IDs within the same file
- JSON merge patches for updating or removing fields and collections by name
- Automatic pre-migration snapshots with all-or-nothing rollback on failure
- Built-in audit history recording every migration's source text and SHA-256 checksum

## Versioning rules

Name versioned migrations `V<version>__<description>` (such as `V1`, `V2`, or `V2_1`). Sluurp compares versions numerically using `_` or `.` separators and ignores leading zeros (`V2_1` equals `V2.01`, and `V2_2` sorts before `V2_10`).

- **Versioned migrations run once per database:** Previously applied versions are skipped even if the file is later modified (modifications to applied files are recorded and logged).
- **Add a new version for follow-up changes:** Never edit an applied migration expecting it to re-run on existing databases.
- **Repeatable migrations (`R__`):** Run after all versioned migrations and re-run whenever their file checksum changes.

Place `migrations/` inside your app folder. To share migrations across multiple apps in one repository (for example, a main app and a `reports/` app), place `migrations/` beside them so they run once for the shared database.

## JSON migrations

A `.json` migration uses the same import format as `schema.json`: `collections` followed by `records`. Sluurp topologically sorts record inserts so referenced records exist before rows that point to them.

### Placeholder IDs

Because Sluurp generates record IDs on insert, use placeholder IDs starting with `$id_` whenever records in the same file need to reference one another:

```json title="migrations/V2__sample_data.json"
{
  "records": {
    "teams": [{ "id": "$id_red", "name": "Red", "lead": "$id_ana" }],
    "people": [
      { "id": "$id_ana", "name": "Ana", "team": "$id_red" },
      { "id": "$id_bo", "name": "Bo", "team": "$id_red" }
    ]
  }
}
```

Sluurp assigns each record a real ID and replaces every matching placeholder—including circular references (like a team pointing to its lead and the lead pointing back to the team) and placeholders inside JSON arrays.

Referencing an undefined placeholder halts the migration with an error naming the missing placeholder. Records with explicit real IDs or omitted IDs are inserted as written.

### Settings and plugin data

JSON migrations can also populate `settings` and plugin entities: `conversations` with messages (for the `conversations` plugin), `pages` with blocks and rows (`pages`), and `feeds` with `posts` (`social`).

Each post requires `id`, `feed`, `author`, and `body`, and optionally accepts `reply_to` (for replies within a thread's feed), `created_at`, `likes` (array of user IDs), and `pinned`. Imported posts go through the same pipeline as runtime posts so counts, `#tags`, and search indexes stay consistent.

```json title="migrations/V5__news.json"
{ "posts": [
    { "id": "welcome", "feed": "news", "author": "editor0000001", "body": "Welcome to the new site! #launch", "pinned": true },
    { "id": "welcome-1", "reply_to": "welcome", "author": "reader0000001", "body": "Looks great!" }
] }
```

Existing pages are left untouched unless the migration sets `"merge": true`, which updates folder settings, properties, templates, navigation, signup settings, and styling while preserving existing page content and rows.

## Schema patches

Use a `patch` object (RFC 7396 JSON Merge Patch) to modify or delete collections and fields by name. Object values add or update definitions; `null` deletes the named collection or field along with its data. Patches are the only migration format that drops data, and they only remove what you explicitly set to `null`.

```json title="migrations/V4__orders_total.json"
{ "patch": {
    "orders": { "fields": { "total": { "type": "number" }, "old_note": null } },
    "invoices": null
} }
```

A single JSON file can combine `patch`, `collections`, and `records`. Sluurp applies `patch` first, then `collections`, then `records`, keeping schema and data changes for a version together.

## JavaScript migrations

A `.js` or `.ts` migration exports a default function with the same `ctx` API as a [scheduled job](/docs/jobs) (for example, `ctx.collection("orders").update(…)`).

To seed large datasets, return an import object (`{ records: … }` or `{ patch: … }`), which Sluurp imports identically to a JSON migration:

```js title="migrations/V3__catalog.js"
export default function () {
  const products = categories.flatMap((c) => productsFor(c));
  return { records: { products } };
}
```

## SQL migrations

A `.sql` migration executes as a single SQLite script inside one transaction.

## Running migrations

`sluurp serve` runs pending migrations automatically on startup before starting agents. To preview or run migrations manually:

```sh title="Terminal"
sluurp migrate ./app --plan
sluurp migrate ./app
```

If an existing database was created manually before adopting migrations, use `--baseline` to mark every migration up to a given version as already applied without executing them:

```sh title="Terminal"
sluurp migrate ./app --baseline V14
```

## Migration history

Sluurp logs every applied migration in the `__app_migrations` table for auditing, storing:

- The exact file contents as executed and its SHA-256 hash (normalized to `\n` line endings)
- Timestamp, execution duration, and Sluurp version
- Whether it was executed normally or baselined via `--baseline`
- Drift records if a file was edited after being applied (first-detected timestamp, new text, and new hash)

Inspect history from the command line:

```sh title="Terminal"
sluurp migrate ./app --history
```

## Atomic rollback snapshots

Before executing pending migrations, Sluurp saves a full snapshot to `snapshots/<timestamp>-migration/`. If any migration fails, Sluurp automatically restores that snapshot—reverting schema changes, data writes, and migration records—and reports the failing filename.

No partial migration state is left behind; fix the failing file and restart the server. The pre-migration snapshot remains available under **Backups** in the admin UI either way.

Apps using only `schema.json` continue to apply additive updates on startup without dropping collections or fields.
