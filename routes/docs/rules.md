---
title: Rules
description: Access rule syntax, caller attributes, and how Sluurp compiles collection and field rules into SQL.
section: Data
order: 2
---

# Rules

Access rule syntax, caller attributes, and how Sluurp enforces rules on collections and individual fields.

A rule is a filter expression that can reference the authenticated caller. Sluurp compiles rules directly into the SQL queries that read or modify records, so unauthorized rows never leave SQLite.

```text title="rule"
@request.auth.staff = true && org = @request.auth.org && id != @request.auth.id
```

This rule allows staff members to delete users within their own organization, while preventing them from deleting their own account.

## Collection rules

Each collection defines five operation rules. An omitted rule restricts the operation to superusers, while `""` grants public access.

```json title="migrations/V1__init.json"
"rules": {
  "list":   "@request.auth.id != null",
  "view":   "@request.auth.id != null",
  "create": "author = @request.auth.id",
  "update": "author = @request.auth.id",
  "delete": "author = @request.auth.id || @request.auth.staff = true"
}
```

## Field rules

Individual fields can define two additional rules: `visible` (who can read the field) and `writable` (who can set or modify it). By default, both inherit the collection's rules.

```json title="migrations/V1__init.json"
{ "name": "salary", "type": "number",
  "visible":  "@request.auth.id = employee || @request.auth.staff = true",
  "writable": "@request.auth.roles ~ \"payroll\"" }
```

## Expression syntax

Rules use the same expression syntax as [API filters](/docs/api#filters):

| Category | Syntax |
|---|---|
| Comparison | `=` `!=` `>` `>=` `<` `<=` |
| Contains / does not contain | `~` `!~` |
| Logical operators | `&&`, `\|\|`, and parentheses |
| Literals | `"text"`, numbers, `true`, `false`, `null` |
| Record fields | Field names such as `author`, `org`, `status` |
| Caller context | `@request.auth.…` |
| Relative time | `@now`, `@days_ago.30`, `@years_ago.13` |

## Caller attributes

- `@request.auth.id`, `collection`, `email`, and `superuser` are read directly from the authentication token with no extra query.
- Any other field on the caller's user record (such as `@request.auth.staff` or `@request.auth.org`) is loaded by ID inside the same transaction, only when referenced by a rule.
- `@request.auth.roles` is evaluated as a set: `@request.auth.roles ~ "admin"` checks exact membership, so it does not match `"superadmin"`.
- For unauthenticated requests, all `@request.auth.*` values evaluate to `null`, causing authenticated-only rules to evaluate to `false` rather than raising an error.

## Enforcement behavior

- **List queries filter rows:** Callers receive only authorized rows, with accurate pagination totals.
- **View, update, and delete return 404:** Denied single-record operations return `404` rather than `403` so callers cannot probe whether a record ID exists.
- **Writes are validated twice:** Sluurp checks the rule before the write and re-checks it inside the transaction afterward. Any write that would violate the rule is rolled back.
- **Caller checks fold into constants:** Expressions depending only on `@request.auth` (such as `@request.auth.roles ~ "admin"`) are evaluated before building SQL; record-dependent predicates compile into the `WHERE` clause.
- **Field rules run in SQL:** Fields a caller can never read are omitted from the `SELECT` list. Row-dependent `visible` rules return `null` on unauthorized rows directly inside SQL.

## Checking permissions upfront

Call `GET /api/acl` to inspect what the currently authenticated user can do across every collection—useful for showing or hiding UI actions. Each operation resolves to `allow`, `deny`, or `conditional` (permitted on a subset of rows, such as the user's own records). Because `/api/acl` evaluates the same rule definitions as the database layer, UI permissions always match server enforcement.
