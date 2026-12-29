---
title: Compared with other tools
description: How Sluurp compares with web frameworks, backend-as-a-service platforms, static site generators, and Vite.
section: Get started
order: 6
---

# Compared with other tools

How Sluurp compares with web frameworks, backends, static site generators, and Vite—including where each alternative is stronger and what ideas Sluurp borrows.

Sluurp combines a backend, web framework, static site generator, and dev server in one binary. Dedicated tools exist for each of these roles; this page outlines the trade-offs.

## Web frameworks

| | Next.js | Astro | Fresh | SolidStart | Sluurp |
|---|---|---|---|---|---|
| Runtime | Node | Node and others | Deno | Node and others | Embedded Bun (single binary) |
| Server-rendered pages | Yes | Yes | Yes | Yes | Yes (`routes/*.tsx`, Markdown) |
| Selective client JS | Server components | Islands | Islands | Full-app hydration | Islands |
| UI library | React | Any | Preact | Solid | React or Solid via [Twist](/docs/twist) |
| Server functions (`"use server"`) | Yes | Actions | No | Yes | Yes |
| Progressive form actions | Yes | Yes | Yes | Yes | Yes |
| Single-flight mutations | Yes | No | No | Yes | Yes |
| Hover preloading | Yes | Yes (opt-in) | No | Yes | Yes |
| Built-in DB, auth, files, jobs | Bring your own | Bring your own | Bring your own | Bring your own | Built in |
| Build step | Required | Required | None | Required | None |

**Where alternatives are stronger:** Next.js has the largest React ecosystem, hosting integration, and community support. Astro supports every major UI framework and offers mature content tooling. Because Sluurp implements React and Solid APIs on its own signals runtime, third-party libraries that rely on React internals may not work.

**Ideas Sluurp borrows:**

- From **Astro and Fresh:** Islands architecture so pages ship JavaScript only where needed, Markdown pages with frontmatter, and directory-based layouts.
- From **SolidStart:** Fine-grained signals, `"use server"` functions, single-flight form actions, request deduplication, and intent-based preloading.
- From **Next.js:** File-based routing with `[param]` segments and async server components that load data directly.

## Backends

| | Supabase | PocketBase | Firebase | Sluurp |
|---|---|---|---|---|
| Database | PostgreSQL | SQLite | Document store | SQLite |
| Deployment | Multiple services | Single binary | Managed cloud | Single binary |
| Access control | SQL row-level security | Rule expressions | Security rules | Rule expressions compiled to SQL |
| Server code | Edge functions (Deno) | JavaScript hooks | Cloud Functions | Functions, hooks, jobs, and agents on Bun |
| Realtime sync | Yes | Yes | Yes | Yes, with client-side subset queries |
| Record change history | No | No | No | Yes (`AS OF` queries) |
| Frontend & admin | Studio | Admin UI | Console | Admin UI, UI kit, server pages |
| Self-hosted | Yes (multi-container) | Yes | No | Yes |

**Where alternatives are stronger:** Supabase provides PostgreSQL along with its extension ecosystem, read replicas, and vertical scaling. Firebase offers Google-managed infrastructure without server operations. PocketBase has a smaller footprint and a longer production track record. Sluurp is currently in alpha.

**Ideas Sluurp borrows:**

- From **PocketBase:** Single-binary distribution, embedded SQLite, expressive access rules, and a built-in admin UI.
- From **Supabase:** Row-level access checks enforced inside database queries and a typed client API.

## Static site generators

| | Jekyll | Hugo | Docusaurus | Starlight | Sluurp |
|---|---|---|---|---|---|
| Implementation | Ruby | Go | Node / React | Node / Astro | Rust and TypeScript |
| Content formats | Markdown, Liquid | Markdown, Go templates | MDX | Markdown, MDX | Markdown, TSX |
| Embedded components | Includes | Shortcodes | React | Astro / multi-framework | Islands |
| Search | Plugins | Plugins | Algolia / plugin | Built in (Pagefind) | Built in |
| Sitemap and feeds | Plugins | Built in | Plugins | Sitemap built in | Built in |
| Drafts, redirects, 404 | Yes | Yes | Yes | Yes | Yes |
| Versioned docs, i18n | Plugins | i18n built in | Both built in | i18n built in | i18n built in |
| Dynamic routes alongside static | No | No | No | No | Yes |
| Static HTML export | Static only | Static only | Static only | Static only | `sluurp static` |

**Where alternatives are stronger:** Hugo builds thousands of pages per second and has a large theme ecosystem. Docusaurus offers built-in versioned documentation and extensive plugins. Starlight provides a highly polished documentation theme. Sluurp's static docs tooling powers this site, but it is newer and less mature.

**What Sluurp adds:** A documentation site built with Sluurp can include authentication, a database, interactive forms, and live pages when hosted on Sluurp. Markdown pages support [frontmatter expressions](/docs/server-components#markdown-pages), and Sluurp automatically generates `/llms.txt` and `/llms-full.txt`.

## Vite

| | Vite | Sluurp |
|---|---|---|
| Dev server | Yes | Yes (same binary as production) |
| Hot reload | Module replacement (HMR) | Module replacement plus in-place server page updates |
| TypeScript & JSX | esbuild or SWC | Bun |
| CSS | PostCSS; Tailwind plugin | Built-in Tailwind generator |
| Production build | Rollup or Rolldown | Bun bundler on startup or `sluurp build` |
| Plugin ecosystem | Hundreds of plugins | [Plugins](/docs/plugins) for app features and file types |
| Prerequisites | Node.js and npm | Single binary |

**Where Vite is stronger:** Vite supports virtually every frontend framework, file loader, and build integration in the JavaScript ecosystem.

**Ideas Sluurp borrows:** Sub-second dev server startup, unbundled module serving during development with production bundling at deploy time, concise startup output, and state-preserving hot updates.
