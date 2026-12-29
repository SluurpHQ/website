---
title: Dev mode and production
description: Differences between running Sluurp in development mode versus production mode with --no-hot-reload.
section: Deploy & operate
order: 2
---

# Dev mode and production

Sluurp uses the same binary and project directory in both development and production; toggling hot reload switches between them.

```sh title="Terminal"
sluurp serve --public app                    # development mode (hot reload enabled)
sluurp serve --public app --no-hot-reload    # production mode
```

Production deployments—including the official Docker image and guides under [Deploying](/docs/deploying)—always pass `--no-hot-reload`.

## Development mode

- **Hot reload:** React Fast Refresh swaps components while keeping state, server pages patch in place, and CSS updates without reload (see [Hot reload](/docs/hot-reload)).
- **Error overlay:** Syntax, compile, and runtime errors render directly over the page at the exact line and disappear automatically once fixed.
- **Source maps:** Served alongside modules so browser DevTools display your original `.tsx` source.
- **Design & AI write tools:** Storyboard's Source tab and MCP agents can edit component files directly, and UI Kit warnings flag leaked timers or listeners.
- **Test auto-run:** Saving a test file re-runs it automatically in the admin [Tests](/docs/testing) screen.
- **Optional auto-login:** `--admin-auto-login` signs localhost requests into the admin UI as the first superuser without a password and logs a startup warning.

> [!NOTE]
> Never enable `--admin-auto-login` on a server accessible over the network.

None of these development hooks ship in production: with `--no-hot-reload`, file watchers are off, development scripts are omitted, and file-writing tools are disabled.

## Production mode

- **Zero file watching:** No watcher threads run and no hot-reload client script is injected.
- **Content-hashed bundles:** Libraries and modules bundle on startup (or via `sluurp build`) with content-hashed URLs for long-term browser caching.
- **Code splitting:** Bun splits dynamic `import()` and `React.lazy` chunks so browsers download routes and widgets on demand.
- **Minified output:** Release bundles strip comments and whitespace.
- **Open source licensing:** Sluurp is released under the [MIT License](/license) for both personal and commercial use.

## Automated testing

`sluurp test` launches your app against an isolated temporary database, runs browser tests headlessly, and exits cleanly—suitable for both local runs and CI pipelines. See [Testing](/docs/testing).
