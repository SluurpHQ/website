---
title: Semantic search
description: Search records by meaning using vector embeddings stored directly in SQLite, with local GGUF models, OpenAI-compatible APIs, or zero-config lexical fallback.
section: Data
order: 9
---

# Semantic search

Search collections by meaning using vector embeddings stored directly in SQLite—no external vector database or index configuration required.

Pass a natural-language query via `near` to rank matching records by semantic similarity. With an embeddings model configured, a query for `"excursion"` matches a `"museum trip"` record; without a model, Sluurp falls back to fuzzy token similarity automatically:

```js title="app.ts"
const { items } = await sluurp.collection("notes").list({ near: "museum trips" });
```

```http title="HTTP"
GET /api/collections/notes/records?near=museum%20trips
```

Features:

- Embeddings stored alongside your data in the same SQLite database file, with no external index to maintain
- Supports local `.gguf` models, OpenAI-compatible embeddings APIs, or built-in offline fallback
- Exact vector comparison (no approximate recall misses)
- Combines with full-text search, returning per-signal scores for custom ranking

## Querying with `near`

Each returned record includes a `_score` (where `1` is identical and lower values are less similar). Standard `list` behavior still applies: [access rules](/docs/rules) restrict visible records, and `filter` narrows candidates before similarity ranking.

```js title="app.ts"
await sluurp.collection("tickets").list({
  near: "a customer who wants their money back",
  filter: `team = "support"`,
  perPage: 10,
});
```

## Choosing fields to embed

By default, Sluurp embeds fields marked `"searchable": true` (matching `search=`). If no fields are explicitly marked searchable, it embeds all `text`, `email`, and `url` fields. Override the fields per query with `on`:

```js title="app.ts"
await sluurp.collection("posts").list({ near: "team trip", on: "title,body" });
```

## Embedding backends

Embeddings are configured through the [AI plugin](/docs/ai) (`sluurp plugin add ai`) on the **AI** settings screen in the admin UI. Without the plugin, Sluurp uses the built-in token fallback.

- **Local GGUF model:** Sluurp computes embeddings in-process with no sidecar service. Point it at a `.gguf` embedding model such as [nomic-embed-text-v1.5](https://huggingface.co/nomic-ai/nomic-embed-text-v1.5-GGUF) (84 MB)—using an already-downloaded file (LM Studio and Hugging Face cache paths are detected automatically), a local path, or a Hugging Face model ID downloaded once per server. Supports BERT-architecture models (Nomic, MiniLM, BGE, E5) in `F32`, `F16`, `Q8_0`, `Q4_K`, `Q5_K`, and `Q6_K`, running in tens of milliseconds on a laptop.
- **OpenAI-compatible API:** Point to any OpenAI-compatible `/embeddings` endpoint, such as OpenAI or a local Ollama instance (`ollama pull nomic-embed-text`, base URL `http://localhost:11434/v1`, model `nomic-embed-text`). Text is sent only to the configured endpoint.
- **Built-in fallback:** When no model is configured, Sluurp builds vectors locally from words and character trigrams. `"museum trips"` still matches `"Museum trip — May"` with typo tolerance, though unrelated synonyms like `"excursion"` will not match. Nothing leaves your server.

Switching models is safe: vectors are keyed per model and regenerated lazily as needed.

## Combining `near` and `search`

You can combine `near` with full-text `search=` or the `@@` filter operator. Full-text filtering narrows the candidate set, `near` ranks them semantically, and `_scores` returns individual component scores so you can weight them yourself. See [Ranking](/docs/api#ranking).

| | `search=` | `near=` |
|---|---|---|
| Matches | Records containing specific terms | Records with similar meaning |
| Ordering | Controlled by `sort` | Most similar first |
| Engine | SQLite FTS full-text index | Exact vector similarity |
| Best for | Names, codes, exact phrases | Questions, topics, "more like this" |

Use `search` for exact keywords and identifiers; use `near` for natural-language queries and conceptual similarity.

## Implementation details

- **Lazy vector generation:** Embeddings are computed on first search and cached alongside a hash of the source text, regenerating only when the text changes. Ordinary writes incur zero embedding overhead.
- **SQLite storage:** Vectors live in `__vectors_<dimensions>` tables inside the project database, are included in backups automatically, and are scored with [sqlite-vector](https://github.com/sqliteai/sqlite-vector) (Apache-2.0) compiled into the binary.
- **Exact search:** Every visible candidate (up to 5,000 rows after `filter`) is scored exactly, avoiding approximate-index tuning or missed matches. For larger collections, narrow candidates first with `filter` (for example, by team or date range).
- **Page size cap:** As with standard list queries, each page returns at most 500 records.
- **Swarms:** In a [swarm](/docs/swarms), `near` queries route to the leader so newly generated vectors replicate cleanly across nodes.

## Searching social feeds

When the `social` plugin is installed, `near` also searches posts across all feeds the user can read:

```js title="app.ts"
const { items } = await sluurp.social.feed({ near: "lost and found" });
```

```http title="HTTP"
GET /api/social/feed?near=lost%20and%20found
```

This makes it easy to show semantic matches alongside keyword matches in a search dialog.
