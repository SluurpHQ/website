---
title: Server components and islands
description: Render React and Markdown pages on the server from routes/, and ship browser JavaScript only for interactive islands and client components.
section: Server
order: 3
---

# Server components and islands

Build server-rendered React and Markdown pages under `routes/` while shipping client JavaScript only for interactive components.

Files in `routes/` render HTML on the server: `.tsx` files act as React server components, and `.md` files render from Markdown. Export a default component from any `.tsx` file under `routes/`:

```tsx title="routes/notes.tsx"
import { Badge } from "@/components/ui/badge";
import { AddNote, total } from "../components/add-note.tsx";

// Server components can be async and query data directly.
async function Newest() {
  const page = await server.collection("notes").list({ sort: "title" });
  return <ul>{page.items.map((n) => <li key={n.id}>{n.title}</li>)}</ul>;
}

export default async function Page() {
  // Call a "use server" function directly during SSR.
  const count = await total();
  return (
    <main>
      <h1>Notes</h1>
      <Badge>{count} notes</Badge>
      <Newest />
      <AddNote start={count} />
    </main>
  );
}
```

```tsx title="components/add-note.tsx"
"use client";
import { useState } from "react";

export async function total() {
  "use server";
  return server.collection("notes").count();
}

export function AddNote({ start }: { start: number }) {
  const [count, setCount] = useState(start);
  return <button onClick={async () => setCount(await total())}>{count}</button>;
}
```

- **Server components** run exclusively on the server and can be `async`. `server` runs with the requesting user's credentials so collection rules apply automatically.
- **Client components** live in files starting with `"use client"`. Sluurp renders their initial HTML on the server and hydrates them in the browser. Props preserve rich types (`Date`, `Map`, etc.), and JSX props serialize as HTML.
- **`"use server"` functions** inside client files execute directly during SSR and over `/api/rpc` from the browser, without exposing their source code to clients. See [Server functions](/docs/server-functions).
- See the [server-components example](https://github.com/SluurpHQ/examples/tree/main/server-components) for a complete working app.

Features:

- File-based routing with dynamic `[param]` segments, catch-alls, nested layouts, and HTTP endpoints
- Markdown pages with live frontmatter expressions
- Raw Markdown served at `<url>.md` plus automatic `/llms.txt` and `/llms-full.txt`
- Interactive islands mounted selectively in the browser
- App versioning and rendered changelogs driven by a single `CHANGELOG.md`

## Routes

| File | URL |
|---|---|
| `routes/index.tsx` | `/` |
| `routes/docs/sync.md` | `/docs/sync` |
| `routes/posts/[slug].tsx` | `/posts/anything` (`params.slug`) |
| `routes/files/[...rest].tsx` | `/files/a/b/c` |
| `routes/_layout.js` | Root layout wrapping every route |
| `routes/docs/_layout.js` | Nested layout for routes under `docs/` |
| `routes/contact.ts` exporting `POST` | HTTP endpoint: `POST(req, { params, url, input })` |

Route components receive `{ url, params, query }`. Pages are public by default; export `rule` (`export const rule = "@request.auth.id != null"`) to restrict access. The document title defaults to the first `<h1>`.

## Markdown pages

```md title="routes/docs/sync.md"
---
title: Sync
section: Data
order: 3
---

# Sync

A shape is a filtered live view of a collection…

<sluurp-island src="chart-playground"></sluurp-island>
```

Frontmatter fields are available directly inside Markdown prose via `{{ … }}` expressions evaluated at request time. Expressions support dotted keys (`bench.score`), numeric literals, arithmetic (`+ - * / %`), parentheses, and `round(x, places)`, `ceil`, `floor`, `min`, `max`, and `abs`. Integers automatically receive thousands separators:

```md
---
score: 2048
---

The score is {{ score }}; a machine twice as fast scores about {{ round(score * 2, -2) }}.
```

This renders as: *"The score is 2,048; a machine twice as fast scores about 4,100."* Updating the frontmatter automatically updates every calculated value in the page. Code blocks, inline code, and unresolvable expressions are left untouched so you can document `{{` syntax safely.

A folder's `_layout.js` receives all sibling Markdown pages along with their URLs and frontmatter—this is how sluurp.org builds its documentation sidebar. Embed islands anywhere in Markdown using `<sluurp-island>`.

### Code blocks

Fenced code blocks accept optional metadata attributes after the language identifier:

- **`title="app.tsx"`** displays a filename header above the block.
- **`label="React"`** displays an arbitrary label, useful for side-by-side comparisons.
- **`src="../app/todo.tsx"`** includes a real source file from your repo so code snippets stay in sync with working code.

To display code blocks side by side, wrap them in `<div class="compare">` with blank lines inside the opening and closing tags, and style `.compare` as a CSS grid.

### Pages for LLMs

Every Markdown route is also served in raw Markdown at `<url>.md` (such as `/docs/sync.md`). Sluurp automatically generates [`/llms.txt`](/llms.txt) (an index grouped by `section`) and [`/llms-full.txt`](/llms-full.txt) (all page contents concatenated). Place a `routes/_llms.md` file to prepend a custom title, summary, and `sections` ordering. A static `llms.txt` file overrides the generated output.

## Faster navigation

Enable client-side partial navigation without full page reloads by adding `sluurp-nav` to a container and naming swappable regions with `sluurp-partial`:

```html title="routes/_layout.js"
<body sluurp-nav>
  <nav>…links…</nav>
  <main sluurp-partial="content">…the page…</main>
</body>
```

Clicking a same-origin link inside `sluurp-nav` fetches the target page, extracts its matching `sluurp-partial` elements, and swaps them in place. Elements outside the partial—such as headers, navigation bars, audio players, or persistent forms—keep their DOM state, scroll position, and input values across navigations.

- Islands inside a swapped partial remount; islands outside partials stay mounted.
- Target pages prefetch automatically on pointer hover, touch start, or keyboard focus. Add `data-preload="false"` to disable prefetching on specific links. Prefetching is skipped when the browser's data-saver preference is enabled.
- Add `sluurp-view-transition` to wrap swaps in `document.startViewTransition` for animated page transitions.
- Add `sluurp-nav="false"` on a subtree to force standard browser navigation for specific links or widgets.
- External links, downloads, `target="_blank"`, and modifier-key clicks behave normally. If a partial fetch fails, Sluurp falls back to standard full-page navigation.

## Islands

Place interactive React components in `islands/`. When embedded in a Markdown page or layout via `<sluurp-island src="chart-playground">`, the island mounts in the browser at that element. When imported directly by a `.tsx` route, the island renders on the server first and hydrates in the browser.

## Versions and changelogs

Maintain a `CHANGELOG.md` alongside your app following [Keep a Changelog](https://keepachangelog.com). Sluurp reads the latest version heading as your app's single source of truth:

```md title="CHANGELOG.md"
# Changelog

## [Unreleased]
### Added
- Dark mode for reports

## [1.2.0] - 2026-09-29
### Added
- **Exports** to CSV
### Fixed
- Dates in March
```

Sluurp exposes this metadata across components, templates, and HTTP:

- **Components:** Install `@sluurp/changelog` (`bunx shadcn add @sluurp/changelog`) for `<Version />` (a compact version badge) and `<Changelog />` (a formatted release list supporting `limit` and `released` props).
- **Layouts & Markdown:** Layouts receive `state.app.version`; Markdown pages can interpolate `{{ app.version }}` or embed the full changelog with `{{ app.changelog }}`.
- **HTTP API:** `GET /api/app/changelog` returns `{ version, entries }` with structured sections and items.

Sluurp exposes its own changelog the same way via `sluurp.version`, `{{ sluurp.changelog }}`, `GET /api/sluurp/changelog`, and `<Version of="sluurp" />`—powering this site's version badge and [What's new](/docs/whats-new).
