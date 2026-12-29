---
title: Admin UI
description: Built-in web dashboard at /_/ for managing collections, records, access rules, logs, SQL queries, backups, monitoring, and API testing.
section: Deploy & operate
order: 8
---

# Admin UI

Built-in web dashboard at `/_/` for managing collections, records, access rules, logs, backups, monitoring, and server configuration.

Every Sluurp server includes an automatically generated admin dashboard at `/_/`, similar to Django admin but requiring zero registration code. Every collection automatically receives a live table, record form, and rules editor:

```sh title="Terminal"
sluurp serve --public ./app
# Admin:   http://localhost:8090/_/
```

Features:

- Live-updating tables and auto-generated forms for every collection
- Record change history, version restore, and recycle bin
- KQL-searchable request logs, SQL console, backups, jobs, and rate limits
- Real-time traffic metrics and threshold/anomaly watches
- Interactive OpenAPI request runner

## Data management

- **Collection tables:** Filter records with Sluurp filter expressions (`paid = true && total > 100`), sort columns, toggle visible columns, and paginate.
- **Record forms:** Field-appropriate inputs including date pickers, searchable relation selectors, and inline image previews/uploads.
- **History and recycle bin:** Inspect who changed a record and why, restore prior versions, and recover soft-deleted rows.
- **Explore & pivot tables:** Build ad-hoc charts, pivots, and formulas over any collection without exporting (via the `explore` plugin).
- **Access rules:** Edit read/write rules directly beside each collection.

## Server administration

Dedicated screens manage logs, SQL queries, backups, scheduled jobs, rate limits, mail, OAuth providers, payments, forms, feeds, translations, and file storage. **System** displays traffic metrics, response latency, storage usage, release info, and [active browser sync subscriptions](/docs/sync#monitoring-synced-lists). Manage superuser accounts under **Platform → Administrators** (Sluurp prevents deleting the last remaining administrator). Drag Platform sidebar items (or use `Alt` + arrow keys) to reorder them, click multi-item groups to collapse or expand them, and press `Ctrl+K` (`⌘K`) to jump to any screen, collection, or record.

**System** charts update live minute by minute across a rolling 6-hour window; hover over any bar or point to inspect exact values for that minute.

### Metric watches

Under **System**, watches evaluate server metrics every minute: average or p99 response time, requests per minute, 5xx errors per minute, and error rate. A watch triggers when a metric exceeds a static threshold or spikes anomalously above the prior hour's baseline, emitting a logged `alert` event (handled by any [agent](/docs/agents) watching `alert`) and optionally emailing an operator. Watches alert once per incident and re-arm after metrics return to normal.

## User preferences

Customize admin preferences per administrator account from the profile menu:

- **Sidebar visibility:** Show or hide individual groups (Platform, Extensions, Collections, Managed) and screens; hidden screens remain reachable via `Ctrl+K`.
- **UI testing presets:** Customize device viewport presets (name and CSS pixel dimensions) used by Storyboard and Hawkeye. Dragged frames and pinned previews snap to configured preset sizes.

## Request logs

Sluurp logs every HTTP request (timestamp, method, path, status, duration, authenticated user, and client IP) and supports [Kibana Query Language (KQL)](https://www.elastic.co/guide/en/kibana/current/kuery-query.html):

```text title="Logs"
status:5xx and path:/api/*
method:POST or took>500
not who:_superusers* and (status:4xx or status:5xx)
time>=2026-09-20 and time<now-2h
timeout 10.0.0.7
```

- `field:value` matches `status` by class (`2xx`) or exact code, `method` exactly, and `path`, `who`, and `ip` by substring or `*` wildcard.
- Comparison operators (`=`, `!=`, `>`, `>=`, `<`, `<=`) work on numeric fields and `time` (dates, timestamps, or relative offsets like `now-15m`, `now-2h`, `now-7d`).
- Combine clauses with `and`, `or`, `not`, and parentheses; bare terms match across all fields.

Recent logs stay in SQLite for 7 days; older entries archive daily into gzipped JSONL files (`logs/2026-09-18.jsonl.gz`) retained for 90 days. Queries spanning older dates transparently search archived files as well.

## API explorer

The **API** screen reads your project's live [OpenAPI spec](/docs/api#openapi), grouped by collection. Select an endpoint, fill in schema-generated parameters or request body, execute it with your current credentials, inspect status/latency/response JSON, copy as `curl`, or download `openapi.json`.

## Storyboard and Hawkeye

- **Storyboard** (via the Storyboard plugin): Component workbench similar to Storybook with docs, interactive playground, and component tests. See [Storyboard](/docs/storyboard).
- **Hawkeye** (via the Hawkeye plugin): Multi-device live site preview with click-to-inspect source code and data bindings. See [Hawkeye](/docs/hawkeye).

## Comparison with Django admin

**Included in Sluurp admin (not in Django admin by default):**

- Real-time updates across connected admin sessions
- Built-in revision history, one-click restore, and recycle bin for every collection
- Integrated SQL console, backups, KQL logs, scheduled jobs, and rate limiting
- Zero boilerplate registration—collections appear automatically
- Live collaborative translation editing

**In Django admin (not yet built into Sluurp's default forms):**

- Declarative per-model form grouping and default list columns in code (you can build custom screens, cards, actions, bulk actions, and editors with [Admin extensions](/docs/admin-extensions))
- Inline nested forms for related records
- Date hierarchy drill-down bar above list views

The admin UI itself is a React app built from the same [registry components](/docs/components) available to your applications.
