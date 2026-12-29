---
title: Examples
description: Example Sluurp apps with live demos and source code on GitHub.
---

<div class="frame"><div class="prose mx-auto max-w-3xl px-5 py-10 md:px-10 md:py-14">

# Examples

<p class="lead">Each example is a self-contained folder you can run with <code>sluurp serve --public</code>. Sluurp applies the schema automatically on startup. Source code is in <a href="https://github.com/SluurpHQ/examples">SluurpHQ/examples</a>.</p>

```sh
git clone https://github.com/SluurpHQ/examples
sluurp serve --public examples/todos/app
```

`--public DIR` serves a folder as the root app at `/` (routes, islands, schema, hooks, and agents). Pass `NAME=DIR` to mount additional apps at `/NAME/` on the same server.


## Docs site

[`docs-site/app`](https://github.com/SluurpHQ/examples/tree/main/docs-site) is a landing page and documentation site built with the same architecture as sluurp.org. The landing page is a server-rendered `.tsx` route, while docs pages are Markdown with a sidebar generated from frontmatter by a folder layout. Code blocks are syntax-highlighted on the server, and client JavaScript loads only for the single interactive island. You can export the whole site as static files with [`sluurp static`](/docs/static-sites):

```sh
sluurp static --public docs-site/app --out dist
```


## Todos Collab

[`todos/app`](https://github.com/SluurpHQ/examples/tree/main/todos) is a collaborative to-do list with live cursors. It uses roughly 50 lines of React and defines its schema in `schema.json`. `useLive` keeps the list in sync across clients, and `liveCursors` renders each user's pointer.

The live app is embedded below. Open this page in a second window to see edits and cursors update in real time.

<iframe src="/todos/?resets=10" title="Todos Collab" loading="lazy" class="my-6 block h-[28rem] w-full overflow-hidden rounded-xl border"></iframe>


## Sheet

[`sheet/app`](https://github.com/SluurpHQ/examples/tree/main/sheet) is a multiplayer spreadsheet in a single React component, built with the registry's `Spreadsheet` component (`bunx shadcn add @sluurp/spreadsheet`). Each cell is stored as a collection record and synced to connected browsers via [Sync](/docs/sync). Editing a cell or formula recalculates only its dependent cells. Other users' cursors, selections, and active cells appear in their assigned colors, and a cell is locked while another user edits it.

Open this page in two windows and edit a cell:

<iframe src="/sheet/?sheet=website&resets=10" title="Sheet" loading="lazy" class="my-6 block h-[26rem] w-full overflow-hidden rounded-xl border"></iframe>

When running locally, append `?name=Ada` to each window's URL to distinguish pointers.


## React Bits component

[`react-bits/app`](https://github.com/SluurpHQ/examples/tree/main/react-bits) embeds [Micro Slats](https://reactbits.dev/backgrounds/micro-slats) from React Bits without modification. One command installs both the component and its WebGL dependency:

```sh
bunx shadcn add https://reactbits.dev/r/MicroSlats-TS-TW
```

The page binds its color and gap controls to registry UI components alongside a small stateful React counter. See [Components](/docs/components) for details.

<iframe src="/react-bits/" title="React Bits Micro Slats in a Sluurp page" loading="lazy" class="my-6 block aspect-video w-full overflow-hidden rounded-xl border"></iframe>


## Server components

[`server-components/app`](https://github.com/SluurpHQ/examples/tree/main/server-components) demonstrates a server-rendered `.tsx` route: an `async` server component, a `"use server"` function called directly from the UI, and two islands—one that calls the server function from the browser, and another that hydrates when scrolled into view.


## Blog

[`blog/app`](https://github.com/SluurpHQ/examples/tree/main/blog) is a multilingual blog built with the [content](/docs/content) plugin. It includes linked English and French translations, tags, per-language Atom feeds, and a sitemap. A single migration defines the collection, content model, and sample posts; two server-rendered routes (`routes/[locale]/index.tsx` and `routes/[locale]/[slug].tsx`) output full HTML for search engines and link previews. Posts are drafted, reviewed, and published in the admin UI or in-app using `ContentEditor`.

```sh
sluurp serve --public blog/app
```

</div></div>
