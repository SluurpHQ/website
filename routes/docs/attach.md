---
title: Existing SQLite databases
description: Attach an existing SQLite database file in place to expose its tables as Sluurp collections without copying or modifying the file.
section: Data
order: 11
---

# Existing SQLite databases

Attach an existing SQLite database in place and expose its tables as Sluurp collections without copying data or altering the original schema.

When you attach a SQLite file, every table becomes a Sluurp collection complete with REST endpoints, access rules, realtime events, and the admin UI—reading and writing directly against the existing file:

```sh title="Terminal"
sluurp serve --attach shop=./northwind.db
```

No app directory is required to inspect a database. Open `/_/` to browse, filter, edit, and run SQL queries against every table. Add `--public ./app` to serve a frontend alongside it.

## Naming conventions

- A table named `products` inside the `shop` attachment becomes the collection `shop_products`.
- A column named `ProductName` maps to the field `product_name`.
- Repeat `--attach` to mount multiple SQLite files on the same server.

## Behavior

- **In-place writes:** Writes go directly to the underlying tables, so external tools sharing the SQLite file see changes immediately.
- **Locked down by default:** Attached collections start accessible only to superusers until you configure [access rules](/docs/rules).
- **Record IDs:** For tables without a text `id` column, Sluurp maps each row's SQLite `rowid` to an ID stored in Sluurp's own database. Rows inserted externally appear using their `rowid` as their ID.
- **Sluurp-only features:** History tracking, full-text search, and the recycle bin record mutations made through Sluurp. External writes to the database file are visible when queried, but are not logged in Sluurp's history.

## How it works

Sluurp attaches the external file to each database connection under its alias and creates temporary views with `INSTEAD OF` write triggers for the lifetime of the connection. Because nothing is written to the attached file's schema, the original database remains completely unmodified.
