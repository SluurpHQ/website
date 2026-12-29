---
title: Drafts and publishing
description: Add CMS workflows to any collection—drafts, scheduled publishing, linked translations, SEO metadata, live previews, and editorial roles.
section: Data
order: 7
---

# Drafts and publishing

Turn any collection into a CMS with draft workflows, scheduled publishing, localized entries, live previews, and editorial roles.

Edits save to a private draft visible only to editors until published immediately or at a scheduled timestamp. Because the underlying collection stores only published records, your existing REST API queries, Sync subscriptions, access rules, and frontend code automatically read published content with zero changes.

Drafts and publishing are provided by the `content` plugin (`sluurp plugin add content`). Enable content features on collections via `/api/content` or a migration:

```json title="migrations/V1__init.json"
{ "content": { "collections": ["articles"], "locales": ["en", "fr"] } }
```

Features:

- Draft copies, scheduled publishing, and complete published revision history
- Automatic slugs, locales, linked translations, and SEO metadata per entry
- Live side-by-side draft previews and shareable unauthenticated preview links
- Rich block bodies, built-in media library, and importers for Markdown, WordPress, and Strapi
- Editorial roles (`writer`, `editor`, `publisher`) plus a ready-made `ContentEditor` component

## Editing in the admin UI

Opening a content-enabled collection in the admin UI switches its editor to draft mode. Each entry shows its current workflow state, fields, and a **Publishing** section with:

- URL slug (auto-generated from the title if blank)
- Locale
- SEO title, description, and share image
- Optional scheduled publish timestamp

Click **Save draft** to store changes privately, **Publish** to go live immediately (or schedule for a future date), or **Discard draft** from the menu to drop unpublished edits. Drafts and unpublished entries appear at the top of the collection list.

## Saving drafts via HTTP

```http title="HTTP"
PUT /api/collections/articles/records/new/draft
{ "data": { "title": "Hello", "body": "First version" } }
```

Use `new` to start a new unpublished entry (returning its generated ID), or pass an existing record ID to draft partial updates against a live entry. Drafts remain invisible to public readers until published.

## Reading drafts

```http title="HTTP"
GET /api/collections/articles/records/{id}/draft
```

Returns the merged working copy (published record overlaid with draft edits), the currently published record, and the entry status:

| State | Meaning |
|---|---|
| `draft` | Never published |
| `published` | Published with no pending draft changes |
| `changed` | Published with unpublished draft modifications |
| `scheduled` | Scheduled to publish at a future timestamp |

List all drafts in a collection (most recently updated first) with `GET /api/collections/articles/drafts`.

## Publishing and discarding

```http title="HTTP"
POST /api/collections/articles/records/{id}/publish
POST /api/collections/articles/records/{id}/publish   { "at": "2026-11-01T09:00:00+01:00" }
```

Omitting `at` publishes immediately; providing a future timestamp schedules automatic publication within one minute of the target time. Publishing performs a standard collection create or update, firing rules, hooks, and realtime broadcasts normally.

Call `DELETE /api/collections/articles/records/{id}/draft` to discard a draft without affecting the live version.

## Managed content fields

Enabling content management on a collection adds five system-managed fields prefixed with `_`:

| Field | Description |
|---|---|
| `_slug` | URL slug generated from the title (`Héllo Wörld` → `hello-world`), deduplicated per locale (`hello-world-2`) |
| `_seo` | SEO title, description, and Open Graph image |
| `_locale` | Entry locale (defaults to the site's primary locale) |
| `_of` | Record ID linking translations of the same entry across locales |
| `_published` | Initial publication timestamp |

Configure content collections over HTTP:

```http title="HTTP"
PUT /api/content   { "collections": ["articles"], "locales": ["en", "fr"] }
```

Look up a published entry by slug (enforcing collection rules):

```http title="HTTP"
GET /api/collections/articles/slug/hello-world?locale=fr
```

## Querying published content

Install the `content` plugin (which automatically brings in `blocks` for rendering rich bodies):

```sh title="Terminal"
sluurp plugin add content
```

In React client components, use `useEntries` and `useEntry`:

```tsx title="app.tsx"
import { useEntries, useEntry } from "@sluurp-plugins/content/client/index.ts";

const posts = useEntries("articles", { locale: "fr", perPage: 10 });
const post = useEntry("articles", "hello-world");
```

Both hooks query the cached delivery API, returning only published entries visible under the collection's rules:

```http title="HTTP"
GET /api/content/articles?locale=fr&page=1&perPage=10
GET /api/content/articles/hello-world?locale=fr
```

## Server-side rendering and SEO

For full server-rendered HTML, meta tags, and link previews, load entries inside a server component route using `getEntry`:

```tsx title="routes/blog/[slug].tsx"
import { getEntry } from "@sluurp-plugins/content/client/index.ts";
import { Body } from "../../components/body.tsx"; // "use client"; re-export Body from the plugin's client/body.tsx

export default async function Post({ params }) {
  const post = await getEntry("articles", params.slug);
  return <article><h1>{post?.title}</h1><Body blocks={post?.body} /></article>;
}
```

Once you configure a collection's URL pattern (see [Previews](#previews), such as `/blog/{slug}` or `/{locale}/blog/{slug}`), Sluurp automatically provides:

- `<head>` metadata including title, description, Open Graph image, canonical URL, and `hreflang` alternate links
- `/sitemap.xml` listing every published entry across all locales
- `/blog/feed.xml` Atom feed of the latest published entries

## Multi-language translations

When multiple locales are configured, the entry editor displays a **Languages** section listing existing translations and **Translate to …** actions. Creating a translation clones the source entry into a linked draft (`_of`) while keeping the original visible for reference. Publishing links the translations together via `hreflang`.

```http title="HTTP"
GET  /api/collections/articles/records/{id}/translations
POST /api/collections/articles/records/{id}/translate   { "locale": "fr" }
```

Coding agents can create translated drafts using `save_draft` with `entry: "new"`, `_locale`, and `_of`.

## Importing content

Use **Import** in the admin UI (or the import API) to migrate existing content:

| Source format | Imported fields |
|---|---|
| Markdown files | Frontmatter `title`, `slug` (defaults to filename), `date`, `description`, `tags`, `lang`, or first `# Heading` as title |
| WordPress export (WXR `.xml`) | Post titles, slugs, publish dates, excerpts, tags, and categories |
| Strapi export (`.json`) | `title`, `slug`, `publishedAt`, `locale`, `description`, matching collection fields, and Markdown or Strapi block bodies |

Bodies import into `json` fields as rich blocks or into `text` fields as plain text. Entries can import as published (preserving original dates) or as drafts, keeping existing image URLs intact.

```http title="HTTP"
POST /api/content/articles/import   { "format": "markdown", "files": [{ "name": "hello.md", "text": "…" }] }
POST /api/content/articles/import   { "format": "wordpress", "text": "<rss …>", "drafts": true }
```

XML imports disallow DTDs so external entities are never expanded or fetched.

## Example: multilingual blog

The [`blog`](https://github.com/SluurpHQ/examples/tree/main/blog) example implements a bilingual English/French blog with linked translations, tags, per-locale Atom feeds, and a sitemap using a single migration and two routes (`routes/[locale]/index.tsx` and `routes/[locale]/[slug].tsx`):

```json title="migrations/V1__init.json"
{
  "collections": [{ "name": "articles", "schema": [{ "name": "title", "type": "text" }, { "name": "body", "type": "json" }], "rules": { "list": "", "view": "" } }],
  "content": { "collections": ["articles"], "locales": ["en", "fr"], "previews": { "articles": "/{locale}/{slug}" } }
}
```

## Previews

Register the public route pattern for each content collection:

```http title="HTTP"
PUT /api/content   { "previews": { "articles": "/blog/{slug}" } }
```

The admin editor then adds **Show preview** (rendering the live route side by side as you edit) and **Copy preview link** (generating a 7-day shareable URL requiring no login). When opened with `?preview=`, `useEntry` automatically loads the draft instead of the published version.

## Rich block bodies

Adding a `json` field named `body`, `content`, or `blocks` automatically activates the block editor (headings, lists, quotes, code, images, `/` command menu) in the admin UI. Render block content on the frontend with `Body`:

```tsx title="app.tsx"
import { Body, useEntry } from "@sluurp-plugins/content/client/index.ts";

const post = useEntry("articles", "hello-world");
<article><Body blocks={post?.body} /></article>
```

## Media library

Manage uploaded site images and assets under **Media** in the admin UI with drag-and-drop uploads, alt text, captions, folders, and share-image selection. Media files are publicly readable and support on-demand image resizing:

```html
<img src="/api/files/_media/{id}/file?w=800" alt="…">
```

Assets live in the `_media` collection and can be queried via the standard REST API (`GET /api/collections/_media/records`).

## Publishing events

Publishing emits `content.published` and submitting for review emits `content.review` via Sluurp's [event system](/docs/hooks-and-events), letting agents trigger static rebuilds, cache purges, or deploy webhooks:

```ts title="agents/deploy.ts"
export const watch = { event: "content.published" };

export async function act({ event }) {
  await fetch("https://api.example.com/deploy-hook", { method: "POST", body: JSON.stringify(event.data) });
}
```

`event.data` includes `collection`, `id`, `slug`, `locale`, `address`, and `by`. Drafts awaiting review are also badged beside their collection in the admin sidebar.

## Coding agents (MCP)

Connected [MCP coding agents](/docs/mcp) can inspect content and draft entries safely:

| Tool | Purpose |
|---|---|
| `content_model` | Read content collections, schemas, locales, and preview URL patterns |
| `list_entries`, `read_entry` | Inspect published entries and drafts by ID or slug |
| `list_drafts`, `list_media` | List pending drafts and media library assets |
| `save_draft` | Save a new or updated draft (pass `review: true` to submit for review) |

Agents write under the `agent` author identity and every saved draft can be undone under **AI › Agents**. Agents cannot overwrite drafts written by a person and cannot publish directly—a human reviewer must publish. Read-only MCP keys have no access to content write tools.

## Version history

Content collections automatically enable change history starting from their first draft. Every published revision is preserved in `GET /api/collections/articles/records/{id}/history` for comparison and rollback.

## Editorial roles and custom editors

Grant non-superuser team members one of three editorial roles:

| Role | Permissions |
|---|---|
| `writer` | Create entries, edit own drafts, submit drafts for review, upload to Media |
| `editor` | All writer permissions plus editing and discarding any user's drafts |
| `publisher` | All editor permissions plus publishing and scheduling entries |

When an editor modifies a draft, the original writer attribution is preserved. Writers submit drafts for review with `"review": true`.

Build custom editorial UIs with the `drafts` helper:

```tsx title="app.tsx"
import { drafts } from "@sluurp-plugins/content/client/index.ts";

const articles = drafts(sluurp, "articles");
const { id } = await articles.save("new", { title: "Hello" });
await articles.save(id, {}, { review: true });
await articles.publish(id);
```

All calls enforce the user's role server-side, and `articles.role()` returns the caller's role.

Or embed the built-in editorial workspace directly in your app:

```tsx title="app.tsx"
import { ContentEditor } from "@sluurp-plugins/content/client/editor.tsx";

<ContentEditor client={sluurp} collection="articles" />
```

`ContentEditor` displays tabs for review queue, drafts, and published entries, and exposes role-appropriate actions (**Send for review**, **Publish**, and **Discard**).
