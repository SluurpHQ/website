---
title: Acknowledgments
description: The open-source projects Sluurp is built on and the tools that inspired its design.
section: About
order: 1
---

# Acknowledgments

Sluurp ships as a single binary, built on years of open-source software and ideas from the wider developer community. Thank you to the authors and maintainers of these projects.

## Core and server

**Language and HTTP stack:** [Rust](https://www.rust-lang.org), [Tokio](https://tokio.rs) for async concurrency, [Axum](https://github.com/tokio-rs/axum), [Hyper](https://hyper.rs), [Tower](https://github.com/tower-rs/tower), and [reqwest](https://github.com/seanmonstar/reqwest) for HTTP, [Rustls](https://github.com/rustls/rustls) and [ring](https://github.com/briansmith/ring) for TLS and cryptography, the [RustCrypto](https://github.com/RustCrypto) crates (AES, SHA, P-256, Argon2, and more), and [Serde](https://serde.rs) for serialization.

**JavaScript and TypeScript:** [Bun](https://bun.sh) executes server code, bundles React apps with hot reload, and provides `sluurp bun` and `sluurp bunx`. Sluurp's Rust core runs inside Bun as a Node-API addon built with [napi-rs](https://napi.rs). [Oxc](https://oxc.rs) parses, transforms, and analyzes source files, [Rolldown](https://rolldown.rs) bundles npm packages, and [Wasmtime](https://wasmtime.dev) executes WebAssembly.

**Storage:** [SQLite](https://sqlite.org) via [rusqlite](https://github.com/rusqlite/rusqlite) backs every project. [sqlite-vector](https://github.com/sqliteai/sqlite-vector) handles vector search, and [Apache Arrow](https://arrow.apache.org) passes tabular data to plugins.

**Swarms:** [openraft](https://github.com/databendlabs/openraft) provides consensus, [LTX](https://github.com/superfly/ltx) handles page-level replication and backups, and [rcgen](https://github.com/rustls/rcgen) generates cluster TLS certificates. The clustering design draws on [dqlite](https://dqlite.io), [LiteFS](https://github.com/superfly/litefs), [Litestream](https://litestream.io), [celld](https://celld.dev), [CockroachDB](https://www.cockroachlabs.com), and [Docker Swarm](https://docs.docker.com/engine/swarm/).

**CSS:** [Tailwind CSS](https://tailwindcss.com). Sluurp's built-in stylesheet generator is a Rust implementation of Tailwind v4 verified against Tailwind's own test suite.

**Additional Rust libraries:** [Lettre](https://lettre.rs) for SMTP mail, [git2](https://github.com/rust-lang/git2-rs) for Git integration, [pulldown-cmark](https://github.com/pulldown-cmark/pulldown-cmark) for Markdown, the [image](https://github.com/image-rs/image) crate for image processing, [Wry](https://github.com/tauri-apps/wry) and [Tao](https://github.com/tauri-apps/tao) for desktop windows, [notify](https://github.com/notify-rs/notify) for file watching, [tracing](https://github.com/tokio-rs/tracing) for structured logging, and [clap](https://github.com/clap-rs/clap) for CLI parsing.

## Browser runtime and UI

**UI Kit:** Built with [React](https://react.dev) and [Base UI](https://base-ui.com), following the component APIs and interaction patterns of [shadcn/ui](https://ui.shadcn.com) and [Radix](https://www.radix-ui.com), with [Lucide](https://lucide.dev) icons. Also informed by [Vaul](https://vaul.emilkowal.ski), [Sonner](https://sonner.emilkowal.ski), [Embla](https://www.embla-carousel.com), and Apple's [Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines).

**Reactivity and rendering:** Applications use [React](https://react.dev), while Sluurp's reactive data and signals (`@sluurp/react`) build on ideas from [SolidJS](https://www.solidjs.com) and [Preact](https://preactjs.com) signals. Server components follow [React Server Components](https://react.dev/reference/rsc/server-components), and file-based routes and islands draw from [Fresh](https://fresh.deno.dev). Live editable examples in the docs compile in the browser with [Sucrase](https://github.com/alangpierce/sucrase).

**Charts, documents, and typography:** [d3](https://d3js.org), [Recharts](https://recharts.org), [pdfmake](https://pdfmake.github.io/docs/), [Temml](https://temml.org) for math rendering, [Pretext](https://github.com/chenglou/pretext) for text layout, [Rough.js](https://roughjs.com), [Hyphen](https://github.com/ytiurin/hyphen), [Natural Earth](https://www.naturalearthdata.com) via [world-atlas](https://github.com/topojson/world-atlas), and [Fontsource](https://fontsource.org).

## Design inspirations

- [PocketBase](https://pocketbase.io), [Supabase](https://supabase.com), and [Firebase](https://firebase.google.com) for unified application backends.
- [Deno](https://deno.com), [Vite](https://vite.dev), and [Express](https://expressjs.com) for developer ergonomics, routing, and module serving.
- [Storybook](https://storybook.js.org) for isolated component stories.
- [Shopify](https://shopify.dev) admin UI extensions for plugin extension points.
- [Elasticsearch](https://www.elastic.co/elasticsearch) and Kibana Query Language for search API compatibility.
- [Stripe](https://stripe.com) for payments design and clear developer documentation.
- [Bun](https://bun.sh) for documentation layout and clarity.
- [typia](https://typia.io) for runtime validation derived from TypeScript types.
- [AdGuard](https://adguard.com) filter syntax for outbound network rules.
- [GSAP](https://gsap.com), [Lottie](https://airbnb.io/lottie/), [Rive](https://rive.app), and [Spline](https://spline.design) for motion tooling.
- [Figma](https://www.figma.com), [Webflow](https://webflow.com), [Notion](https://www.notion.so), and [Linear](https://linear.app) for interaction design.
- [llama.cpp](https://github.com/ggml-org/llama.cpp) for embedding model behavior (such as [Nomic](https://www.nomic.ai) models).

## Testing

[Playwright](https://playwright.dev) runs end-to-end browser tests, and [axe-core](https://github.com/dequelabs/axe-core) audits every screen for accessibility.

If we rely on your project and missed crediting it here, let us know and we will add it.
