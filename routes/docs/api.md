---
title: REST API
description: Auto-generated HTTP REST endpoints for every collection, including filtering, sorting, pagination, relation expansion, aggregations, and errors.
section: API & clients
order: 1
---

# REST API

Auto-generated HTTP endpoints for every collection, with SQL-compiled filters, sorting, pagination, relation expansion, and aggregations.

Every collection exposes a REST API as soon as it is created. The [browser client](/docs/client) is a thin wrapper around these endpoints, so anything the SDK does works over plain HTTP:

```http title="HTTP"
GET /api/collections/orders/records?filter=total%20%3E%3D%20100&sort=-created_at&perPage=20
Authorization: Bearer eyJ…
```

Paginated responses return `items`, `page`, `perPage`, `totalItems`, and `totalPages`.

Authenticate requests with `Authorization: Bearer <token>` using a token from sign-in. Requests without a token run anonymously. In both cases, the collection's [access rules](/docs/rules) control what is permitted.

## Records

| Method and path | Behavior |
|---|---|
| `GET /api/collections/{name}/records` | List paginated records |
| `POST /api/collections/{name}/records` | Create a record; returns `201` with the created record |
| `GET /api/collections/{name}/records/{id}` | Fetch a single record |
| `PATCH /api/collections/{name}/records/{id}` | Partially update specified fields |
| `DELETE /api/collections/{name}/records/{id}` | Soft-delete to the recycle bin; returns `{ "bin": … }` |
| `GET /api/collections/{name}/aggregate` | Compute grouped `count`, `sum`, `avg`, `min`, or `max` |

Supported query parameters for listing records:

| Parameter | Description |
|---|---|
| `filter` | Filter expression, e.g. `status = "open" && priority > 2` (see [Filters](#filters)) |
| `sort` | Comma-separated fields, prefixed with `-` for descending: `-created_at,title` |
| `page`, `perPage` | Pagination controls |
| `search` | Full-text search across searchable fields |
| `asOf` | Query the collection at a historical timestamp when [history](/docs/history) is enabled: `2026-06-30` |
| `near`, `on` | [Semantic search](/docs/search): ranks by meaning; `on` selects specific fields |
| `expand` | Embed related records: `expand=customer,customer.company` (see [Related records](#related-records)) |
| `fields` | Restrict returned fields: `fields=id,name,expand.org.name` |

## Atomic numeric updates

Append `+` or `-` to a numeric field name in a `PATCH` payload to increment or decrement it atomically instead of overwriting the value. Concurrent updates (such as likes, inventory counts, or account balances) never overwrite each other—including across nodes in a [swarm](/docs/swarms):

```json title="PATCH /api/collections/posts/records/{id}"
{ "likes+": 1, "stock-": 2 }
```

```sh title="Terminal"
curl -X PATCH http://127.0.0.1:8090/api/collections/posts/records/k3j9x2m1 \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "likes+": 1 }'
```

The response returns the updated record with the incremented `likes` value.

## Filters

Filters use an expression syntax compiled into parameterized SQL—raw strings are never interpolated into queries, and field names are validated against the collection schema.

| Operator | Syntax and behavior |
|---|---|
| Comparison | `=` `!=` `>` `>=` `<` `<=` |
| Substring match | `~` (contains), `!~` (does not contain): `title ~ "trip"` |
| Prefix / suffix | `^=` (starts with), `$=` (ends with): `title ^= "Re:"`, `file $= ".pdf"` |
| Set membership | `status in ("open", "waiting")`, `status not in ("done")` |
| Full-text search | `@@`: `title @@ "museum trip"`. Queries the collection's FTS index; every term must match, including prefix matches. |
| Array element match | `?=` `?!=` `?~`: `tags ?= "urgent"` (matches elements of a JSON array; scalar values act as single-element arrays) |
| Logical operators | `&&`, `\|\|`, parentheses, and `!(…)` negation |
| Literals | `"text"` or `'text'`, numbers, `true`, `false`, `null` |

```text title="filter"
status in ("open", "waiting") && priority >= 2 && !(title ~ "test" || tags ?= "draft")
```

Following PocketBase conventions, an empty string matches unset values as well: `parent = ""` matches rows where `parent` is empty or `null`, and `parent != ""` excludes both.

### Relation paths

Traverse relation fields with dot notation up to four levels deep:

```text title="filter"
customer.company.name = "Acme" && customer.first_name ^= "Li"
```

Sluurp compiles relation paths into SQL subqueries rather than N+1 queries. Each traversed collection enforces its own `list` rule for the caller, preventing unauthorized traversal or field probing. Relation paths work in `filter` on list queries, `/aggregate`, and `deleteMany`.

You can also traverse reverse relations using `<collection>_via_<field>`. For example, `comments_via_post` refers to comments pointing to each post, finding posts that Ann has commented on:

```text title="filter"
comments_via_post.author = "ann"
```

### Full-text search across relations

`@@` works along relation paths too, using each related collection's own full-text index:

```text title="filter"
org.name @@ "acme"
org @@ "warehouse"
org.country.name @@ "belg"
members_via_org.name @@ "bob"
```

These match members whose organization name contains `"acme"`, any searchable field on the organization, a field two relations deep (`org.country.name`), and organizations that have a member named Bob.

Combine with `expand=org` to return the related records in the same request:

```http title="HTTP"
GET /api/collections/members/records?filter=org.name%20%40%40%20%22acme%22&expand=org
```

Only fields the caller is authorized to read are searched. Hidden fields cannot be searched by name and are excluded from whole-relation searches.

### Ranking

Queries using `@@` or `search=` default to ordering by relevance unless an explicit `sort` is provided. Each returned record includes `_scores` (per-clause scores keyed by target) and `_score` (their sum):

```json
{ "name": "Ana", "_score": 2.1, "_scores": { "search": 1.2, "org.name": 0.9, "org.country.name": null } }
```

Relation paths report the highest score among matched related records, and `null` indicates a non-matching branch (such as in an `||` clause). You can apply custom weighting on the client—for example, doubling the weight of organization name matches:

```js title="app.ts"
const { items } = await members.list({ search: "ana", filter: `org.name @@ "acme"` });
items.sort((a, b) => score(b) - score(a));
function score(r) { return (r._scores.search ?? 0) + 2 * (r._scores["org.name"] ?? 0); }
```

When using `near=`, records sort by semantic similarity (`_score` / `_scores.near`) alongside any `@@` or `search=` scores. Combining `near` and `search` performs hybrid search: keywords narrow candidates and semantic similarity ranks them.

## Related records

Pass `expand` to embed related records under `expand` alongside their raw IDs, up to four relations deep:

```http title="HTTP"
GET /api/collections/orders/records?expand=customer,customer.company
```

```json
{ "id": "…", "total": 90, "customer": "u1",
  "expand": { "customer": { "id": "u1", "name": "Lisa", "company": "c4a",
                            "expand": { "company": { "id": "c4a", "name": "Acme" } } } } }
```

Sluurp batches relation lookups into one query per relation rather than one per row. Expanded records respect their collection's `list` rule; unauthorized records are omitted while leaving the raw ID intact. `expand` works on `list`, `getOne`, and `listAll`.

### Reverse relations

Use `<collection>_via_<field>` (such as `comments_via_post`) to embed child records pointing to each parent row—up to 100 per parent by default, ordered by creation time. Pass `expand` as an object to filter, sort, limit (up to 1,000), or nest expansions per parent row:

```js title="app.ts"
await posts.list({
  expand: { author: true, comments_via_post: { sort: "-created_at", limit: 3, filter: "hidden = false", expand: "author" } },
});
```

Limits apply per parent row (giving every post its three newest comments), and each expanded list enforces the child collection's `list` rule.

In [Sync](/docs/sync), expanded relations stay live: edits to related records or newly added child comments automatically push updates to affected parent rows.

### Field selection

Use `fields` to limit which properties are returned at any nesting depth (use `*` to select all fields at a level):

```js title="app.ts"
await members.list({ expand: "org.country", fields: "name,expand.org.name,expand.org.expand.country.name" });
// [{ name: "Ana", expand: { org: { name: "Acme", expand: { country: { name: "Belgium" } } } } }]
```

```http title="HTTP"
GET /api/collections/members/records?expand=org&fields=id,name,expand.org.name
```

When using the object form of `expand`, you can also specify `fields` per relation while keeping the full parent record:

```js title="app.ts"
await members.list({ expand: { org: { fields: "name" } } });
```

Field projection runs after query evaluation, so rules and filters can still reference omitted fields. `getOne` supports `fields` as well.

## Semantic search

Pass `near=museum trips` to rank records by semantic similarity (`_score`, where `1` is identical). It compares searchable fields by default, or specific fields via `on=title,body`. Rules and `filter` still apply. See [Semantic search](/docs/search).

```js title="app.ts"
const { items } = await sluurp.collection("notes").list({ near: "museum trips" });
```

## Aggregations

`GET /api/collections/{name}/aggregate` accepts `op` (`count`, `sum`, `avg`, `min`, `max`), `field` (required except for `count`), and `group` (one or more fields), along with `filter` and `asOf`:

```http title="HTTP"
GET /api/collections/orders/aggregate?op=avg&field=total&group=region
```

## History and recycle bin

For collections with [history](/docs/history) enabled:

| Method and path | Description |
|---|---|
| `GET …/records/{id}/history` | List revisions of a record, newest first, with actor and reason |
| `POST …/records/{id}/history/{seq}/restore` | Restore a specific revision |
| `GET /api/collections/{name}/changes?since=N` | Fetch ordered changes after sequence `N` |

Send an `X-Sluurp-Reason` header on any write to store a reason with the revision.

Deleted records move to the recycle bin. Call `POST /api/bin/{bin}/restore` to restore them along with any cascaded deletions.

## Files

| Method and path | Description |
|---|---|
| `GET /api/files/{collection}/{id}/{field}` | Download file; images accept `?w=`, `?h=`, `?fit=`, `?format=`, and `?q=` |
| `POST /api/files/{collection}/{id}/{field}` | Multipart upload with form field named `file` |
| `DELETE /api/files/{collection}/{id}/{field}` | Delete file |

## Authentication

| Method and path | Description |
|---|---|
| `POST /api/collections/{name}/auth-with-password` | Authenticate with `{ "identity", "password" }`; returns token and user record |
| `POST /api/collections/{name}/auth-refresh` | Exchange an existing token for a fresh one |
| `POST /api/collections/{name}/signup` | Register a new account (when allowed by registration policy) |
| `POST /api/collections/{name}/request-password-reset` | Email a password reset link |

## OpenAPI

`GET /api/openapi.json` returns a live OpenAPI 3.1 specification covering every collection's schema and rules, auth endpoints, and custom server functions.

Because it is generated dynamically from the live schema, it never drifts out of date. Access is restricted to superusers. Use it with client generators to build typed SDKs in any language—see [OpenAPI and client generators](/docs/openapi).

The admin UI's **API** screen reads this spec so you can test endpoints interactively and copy requests as `curl` commands.

## Errors

Error responses return an HTTP status code and a JSON body: `{ "status": 404, "message": "record orders/x not found" }`.

| Status | Meaning |
|---|---|
| `400` | Invalid request or filter syntax |
| `401` | Authentication required or token invalid |
| `403` | Denied by access rule or hook |
| `404` | Record not found or not visible to caller |
| `409` | Conflict (such as a unique constraint violation) |
| `429` | Rate limit exceeded; retry shortly |

## Related APIs

- Atomic multi-write transactions: [`POST /api/batch`](/docs/batch)
- Custom server endpoints: `GET` or `POST /api/fn/{name}` ([Server functions](/docs/server-functions))
- Live collections over WebSocket: [Sync](/docs/sync)
- External events: [`POST /api/events/{name}`](/docs/hooks-and-events)
