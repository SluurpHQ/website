---
sections: [Start, Data, Server, Frontend, Operations, Development, Pages]
---

# Sluurp

> Sluurp is a single executable that combines a backend and app server: SQLite collections with SQL-compiled access rules, REST, realtime, and sync APIs, authentication, an admin UI at `/_/`, and React apps bundled and served via embedded Bun.

Each entry below links to its Markdown source. `/llms-full.txt` contains the full text of every page in one file.

## Working with Sluurp

- **Directory-based apps:** Run any project folder with `sluurp serve --public ./my-app`. Folder names determine behavior: `routes/` for server-rendered pages, `islands/` for hydrated browser components, `functions/`, `hooks/`, `jobs/`, `agents/`, and `views/` for server code, or `index.html` for a single-page app. Define your schema in `schema.json`.
- **React and Bun:** Pages use React and are bundled by Bun with hot reload in development. `@sluurp/client` and `@sluurp/react` (`useLive`, `useSignal`) are provided automatically by the server; install other packages with `bun add`. Add UI components from shadcn and Sluurp's registry with `bunx shadcn add button @sluurp/date-picker`. Run `sluurp build` to produce a production bundle.
- **Styling:** Sluurp generates Tailwind CSS automatically from the utility classes used in your files. Theme colors use semantic CSS variables.
- **Data access:** Use `new Sluurp()` from `@sluurp/client` (`sluurp.collection("todos").list({ filter, sort })`, `.create()`, `.update()`, `.delete()`). Use `useLive` (or a Sync shape) for reactive lists. Every request is enforced by collection rules compiled into SQL. Server code uses the same API through `server`, running with the caller's permissions.
- **Server execution:** Server code runs on Bun in worker threads and accesses data through `server` as the calling user.
- **System fields:** Every record has `id` (15 alphanumeric characters, chronologically sortable), `created_at`, `updated_at`, `created_by`, and `updated_by` (a user ID, `system`, or `migration:V2`). Always sort by `-created_at`, not `-created`.
- **Migrations:** Never hardcode record IDs in migrations. Reference newly created records with placeholders (such as `"id": "$id_ana"`), which also work inside rules and filters. Look up records from earlier migrations by a unique field (such as email or name) in a JavaScript migration.
- **Swarms:** Run multiple servers as a cluster with `sluurp cluster init` on the first node and `sluurp serve --join <token>` on additional nodes. One leader node handles writes, and all nodes replicate records, files, and rooms. Put a load balancer in front and use `--dns` for node discovery (see Swarms).

## Building websites with Sluurp

- **Markdown pages:** Place `.md` files in `routes/`; `routes/docs/sync.md` maps to `/docs/sync`. Frontmatter sets `title`, `description`, and optional `section` and `order` fields for sidebar navigation. Code fences support `title="file.ts"` and are syntax-highlighted on the server.
- **TSX pages:** Place React server components in `routes/*.tsx`; components may be `async` to load data directly. Files beginning with `"use client"` export client components, and `"use server"` functions execute on the server.
- **Layouts:** Add `_layout.js` with `render(state, html)` to wrap every page in that folder and its subfolders. `state.pages` lists sibling Markdown pages and their frontmatter for generating sidebars.
- **Islands:** Place interactive React components in `islands/<name>.tsx` and embed them in Markdown with `<sluurp-island src="name">`. Only islands and `"use client"` modules ship browser JavaScript.
- **Deployment:** Run `sluurp build --public ./site` to generate `dist/` and a `.tar.gz` archive ready to run with `sluurp serve` behind a TLS reverse proxy.
- **LLM endpoints:** Every Markdown page is served as raw Markdown at its URL plus `.md`. Sluurp automatically generates `/llms.txt` and `/llms-full.txt`, prepending `routes/_llms.md` if present.
