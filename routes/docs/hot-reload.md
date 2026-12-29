---
title: Hot reload
description: Instant in-place updates for React components, CSS, Markdown, and server routes during development while preserving UI state.
section: Frontend
order: 6
---

# Hot reload

See edits reflected immediately in the browser while preserving component state—no extra watcher or build tool required.

`sluurp serve` watches your project directory automatically. Saving a file updates every open browser tab in place so counters keep their values, dialogs stay open, and form inputs preserve typed text:

```sh title="Terminal"
sluurp serve --public ./app
```

Features:

- React Fast Refresh preserving local component state
- Instant CSS hot-swapping without page reload
- Live server-rendered patching for Markdown pages, layouts, and server routes
- Interactive error overlay with stack traces and editor links

## Update behavior by file type

- **React components:** Updated via Bun's hot module replacement (React Fast Refresh), preserving component state.
- **Stylesheets:** Swapped in place without triggering a full re-render or reload.
- **Markdown pages, layouts, and server routes:** Re-rendered on the server and patched directly into the DOM without losing scroll position.
- **Server code (`functions/`, `hooks/`, `jobs/`):** Reloaded automatically on the next invocation.

## Error overlay

Compile errors and uncaught runtime exceptions—from either frontend or server code—appear in an in-page development overlay showing the exact source line, stack trace, and a link to open the file in your editor. Non-fatal errors (such as failed API requests or `console.error` calls) increment a discreet corner badge instead. Saving a fix clears the overlay automatically.

## Production mode

Hot reload runs only during development. Passing `--no-hot-reload` or running a pre-built `sluurp build` bundle disables file watching and omits all development client scripts.
