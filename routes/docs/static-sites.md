---
title: Static sites
description: Export a Sluurp app as static HTML, CSS, and JavaScript files for GitHub Pages, object storage, or any static web host.
section: Deploy & operate
order: 5
---

# Static sites

Export a Sluurp app as static HTML, CSS, and JavaScript files ready for GitHub Pages, S3/R2 buckets, CDNs, or any static file host.

`sluurp static` pre-renders every reachable page into static files while preserving client-side interactivity for browser islands:

```sh title="Terminal"
sluurp static --public app --out dist
```

Features:

- Pre-renders every route reachable from `/` along with scripts, styles, fonts, and images
- Preserves interactive islands in the browser
- Supports custom `--base` path prefixes for subpath hosting (such as GitHub Pages)
- Static files hostable on any CDN or static host without a running Sluurp server

During export, Sluurp starts your app locally and crawls every link reachable from `/`. Each page writes to `<path>/index.html`, and static assets retain their original paths. When finished, the CLI prints any broken links it encountered.

## CLI options

- `--public`: app directory to export (same syntax as `sluurp serve`; repeat with `NAME=DIR` to export mounted apps under `/NAME/`).
- `--out`: output directory (defaults to `dist`).
- `--base`: URL path prefix when hosted in a subdirectory (for example, `--base /<repo>/` for a GitHub Pages project site).

```sh title="Terminal"
sluurp static --public app --out dist --base /my-site/
```

## Supported features

Static exports support everything that renders at build time or runs purely in the browser: server-rendered pages, folder layouts, Markdown pages, frontmatter expressions, and interactive islands. Server-backed features—including the REST API, Sync, authentication, and `"use server"` functions—are omitted because no Sluurp server runs behind the exported files.

Compiled `.ts` and `.tsx` modules are emitted as `.js`, and Sluurp includes a `.nojekyll` file so GitHub Pages serves Sluurp's `/_/` asset directory properly.

## Licensing

Sites exported via `sluurp static` can be hosted on any static host without a running Sluurp server. Both static exports and live Sluurp servers are free to use commercially under the [MIT License](/license).
