---
title: Elasticsearch API
description: Query, aggregate, and index Sluurp collections using standard Elasticsearch clients and bulk syntax while enforcing collection access rules.
section: API & clients
order: 4
---

# Elasticsearch API

Search, aggregate, and write Sluurp collections using standard Elasticsearch clients, query DSL, and bulk operations under full access-rule enforcement.

Installing the `elasticsearch` plugin exposes an Elasticsearch-compatible REST API at `/api/es`. Each collection maps to an index and each record maps to a document, letting existing Elasticsearch SDKs and search tools talk to Sluurp simply by changing the endpoint URL. Queries run directly against each collection's SQLite full-text index—there is no secondary search cluster to keep synchronized.

Install the plugin:

```sh title="Terminal"
sluurp plugin add elasticsearch
```

```js title="Node"
import { Client } from "@elastic/elasticsearch";

const es = new Client({ node: "https://example.com/api/es", auth: { apiKey: process.env.SLUURP_TOKEN } });

const { hits, aggregations } = await es.search({
  index: "notes",
  query: { bool: { must: [{ match: { title: "trip" } }], filter: [{ range: { day: { gte: "now-30d" } } }] } },
  highlight: { fields: { title: {} } },
  aggs: { tags: { terms: { field: "tag" } } },
});
```

```http title="HTTP"
POST /api/es/notes/_search
Content-Type: application/json

{ "query": { "match": { "title": "trip" } }, "size": 20 }
```

## Authentication

Pass a Sluurp user token or API key using any standard Elasticsearch auth header:

- `Authorization: ApiKey <token>`
- `Authorization: Bearer <token>`
- `Authorization: Basic …` (any username, with the Sluurp token as the password)

Every call enforces the same [access rules](/docs/rules) as the REST records API. Unauthorized documents are excluded from hits, totals, and aggregations; restricted fields are omitted from `_source`; and writes trigger collection hooks and realtime broadcasts.

## Supported queries

| Query type | Behavior |
|---|---|
| `match`, `multi_match`, `query_string`, `simple_query_string` | Full-text search across [searchable fields](/docs/collections), ranked by BM25 |
| `match_phrase`, or `match` on non-searchable fields | Substring containment check |
| `term`, `terms`, `ids` | Exact equality or set membership |
| `range` (`gt`, `gte`, `lt`, `lte`) | Range comparison; dates support `now`, `now-7d`, `now+1h` |
| `exists` | Non-null field check |
| `prefix`, `wildcard` (leading or trailing `*`) | Prefix, suffix, or substring match |
| `bool` (`must`, `filter`, `should`, `must_not`), `constant_score`, `match_all`, `match_none` | Standard Elasticsearch boolean composition |

Dotted field names traverse relations: `{ "match": { "org.name": "acme" } }` searches the related `org` collection's full-text index without denormalizing data into member documents. `field.keyword` resolves to `field`, and `_id` resolves to `id`. Unsupported query features such as `fuzzy` or painless scripts return `400` rather than silently approximating results.

Search requests also support `size` and `from` (up to 10,000 combined), `sort` (`["title", { "day": "desc" }]` or `?sort=day:desc`), `_source` (`false`, field array, or `includes`/`excludes`), `highlight` (`pre_tags`/`post_tags`, defaulting to `<em>`), and URI queries (`?q=tag:home`).

Full-text hits include `_score` and default to descending relevance when `sort` is omitted.

## Aggregations

Supported bucket aggregations are `terms` (with `size`), `date_histogram` (`calendar_interval` of `year`, `month`, or `day`), and `filter`. Supported metric aggregations are `avg`, `sum`, `min`, `max`, `stats`, `value_count`, and `cardinality`. Buckets support metrics plus one nested bucket level:

```json
{
  "size": 0,
  "aggs": {
    "per_month": {
      "date_histogram": { "field": "created_at", "calendar_interval": "month" },
      "aggs": { "total": { "sum": { "field": "amount" } } }
    }
  }
}
```

Aggregations evaluate over the exact same filtered and rule-authorized document set as `hits`.

## Document operations

| Method and path | Behavior |
|---|---|
| `PUT /api/es/notes/_doc/{id}` | Create or replace the document with the given ID |
| `POST /api/es/notes/_doc` | Create a document with a generated ID |
| `PUT /api/es/notes/_create/{id}` | Create a document, or return `409` if the ID already exists |
| `POST /api/es/notes/_update/{id}` | Partial update with `{ "doc": { … }, "doc_as_upsert": true }` |
| `GET /api/es/notes/_doc/{id}` | Fetch a single document |
| `DELETE /api/es/notes/_doc/{id}` | Delete a document |

## Bulk API

`POST /api/es/_bulk` (or `/api/es/{index}/_bulk`) accepts Elasticsearch's NDJSON format with up to 5,000 actions per request:

```text title="body"
{"index":{"_index":"notes","_id":"a1b2c3d4e5f6g7h"}}
{"title":"Museum trip","tag":"may"}
{"delete":{"_index":"notes","_id":"z9y8x7w6v5u4t3s"}}
```

Each action returns an individual status entry in order, with `"errors": true` if any item failed. Bulk operations are not atomic; for all-or-nothing transactions, use [Batches](/docs/batch).

## Additional endpoints

Sluurp also responds to `GET /api/es` (cluster version check), `_count`, `_msearch`, `_mapping` (mapping searchable text fields to `text` with a `keyword` sub-field), `HEAD`/`GET` on an index, and `_refresh` (a no-op since SQLite writes are visible immediately).

Manage index schemas as collections in the admin UI or via [migrations](/docs/migrations) rather than `PUT /{index}`.
