---
title: Browser client
description: Built-in TypeScript SDK (@sluurp/client and @sluurp/react) for collections, authentication, file uploads, and realtime sync.
section: API & clients
order: 2
---

# Browser client

Built-in browser SDK (`@sluurp/client` and `@sluurp/react`) for working with collections, authentication, files, and realtime data.

`@sluurp/client` wraps Sluurp's [REST API](/docs/api) and manages authentication state, while `@sluurp/react` provides React hooks such as `useLive` and `useSignal`. Both modules are served directly by Sluurp with no npm installation required, so your frontend always matches your server version:

```ts title="app.ts"
import { Sluurp } from "@sluurp/client";

const sluurp = new Sluurp();
const todos = sluurp.collection("todos");

const { items } = await todos.list({ filter: "done = false", sort: "-created_at" });
const todo = await todos.create({ title: "Milk" });
await todos.update(todo.id, { done: true }, { reason: "bought" });
```

`new Sluurp()` targets the current origin by default. Pass a base URL to connect to a different server (`new Sluurp("https://app.example.com")`), or pass `{ project }` to target a non-default project.

Because `@sluurp/client` evolves alongside the binary, it is not published separately on npm. External frontends can either be served directly by Sluurp (see [Several apps on one server](/docs/apps#several-apps-on-one-server)) or talk to the [REST API](/docs/api) directly.

## Collections

Methods on `sluurp.collection(name)`:

| Method | Description |
|---|---|
| `list({ page, perPage, sort, filter, asOf })` | Fetch one page: `{ items, page, perPage, totalItems, totalPages }` |
| `listAll(options)` | Fetch all matching records as a single array (backed by [synced reads](/docs/sync#synced-reads) after the initial request) |
| `getOne(id)`, `getFirst(filter)` | Fetch a single record |
| `create(data)`, `update(id, data)`, `delete(id)` | Write records; each accepts `{ reason }` for audit history |
| `history(id)`, `version(id, seq)`, `restore(id, seq)` | Inspect or restore past revisions when history is enabled |
| `changes(since)` | Fetch ordered changes after a sequence number |

## Files

| Method | Description |
|---|---|
| `upload(id, field, file)` | Upload a `File` or `Blob` to a record's file field |
| `createWithFile(data, field, file)` | Create a record and upload a file in one request |
| `fileUrl(id, field, { w, h, fit, format })` | Build a resized image URL for `<img>` |
| `srcset(id, field, [400, 800, 1200])` | Build a responsive `srcset` string for multiple widths |
| `fileObjectUrl(id, field)`, `fileText(id, field)` | Fetch an authenticated private file as an object URL or text |

## Authentication

On an auth collection (typically `users`):

```ts title="app.ts"
const users = sluurp.collection("users");
await users.authWithPassword(email, password);

sluurp.authStore.isValid;   // boolean authentication state
sluurp.authStore.record;    // currently signed-in user record
sluurp.logout();
```

Auth collections also expose `signUp`, `requestPasswordReset`, `requestSigninLink`, `verifyTwoFactor`, `authRefresh`, and `oauthUrl("google")` paired with `captureOAuthToken(sluurp)` on the redirect callback page.

Sessions persist in `localStorage` and are shared across tabs on the same origin. Assign a handler to `sluurp.onAuthFailure` to react when the server rejects an expired or revoked token.

## Permission checks

```ts title="app.ts"
const may = await sluurp.permissions();
may.can("orders", "update");        // true if permitted on at least some rows
may.certainly("orders", "delete");  // true if permitted on all rows
```

`permissions()` evaluates collection [rules](/docs/rules) on the server so your UI only displays actions the user can actually perform.

## Error handling

Failed requests throw a `SluurpError` exposing `status`, `message`, `body`, and convenience flags `isAuthError` (`401`) and `isForbidden` (`403`).

## Realtime subscriptions

`sluurp.socket({ subscribe: ["messages"] })` opens a WebSocket streaming collection changes filtered by the caller's rules:

- `on(type, listener)` registers an event listener.
- `join(topic)` and `leave(topic)` manage room presence.
- `emit(topic, event, data)` sends ephemeral room broadcasts without writing to the database.

For reactive lists that stay updated automatically, use [Sync](/docs/sync).

## Instant cached rendering (`kept`)

`sluurp.kept()` immediately renders the last cached response from the browser before refreshing from the server:

```js title="app.js"
sluurp.kept("todos", () => sluurp.collection("todos").list(), (r) => todos.set(r.items));
```

On reload, the UI renders cached data on the first frame instead of waiting for the network, then updates if the server returns newer data. Cache entries are scoped per user and cleared on `logout()`.

## Plugins and custom requests

Installed plugins attach their own namespaces to the client when imported:

- `sluurp.ai` from `plugin:ai` ([AI](/docs/ai))
- `sluurp.pages` from `plugin:pages` ([Pages](/docs/pages))
- `sluurp.billing` from `plugin:billing` and `sluurp.social` from `plugin:social`
- `sluurp.conversation(id)` and `sluurp.conversations` from `plugin:conversations`
- `sluurp.payments` from `plugin:payments` ([Payments](/docs/payments))

To call any custom endpoint with authentication and app headers attached automatically, use `sluurp.send(path, { method, body, query })`.
