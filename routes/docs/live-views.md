---
title: Live views
description: Build server-driven interactive UI views in views/ that keep state on the server and push minimal diffs to the browser.
section: Realtime
order: 3
---

# Live views

Server-rendered interactive views whose state lives on the server: browsers send user events and receive only the dynamic values that changed.

A live view is a module inside `views/` that owns its state on the server and renders HTML via a tagged template. Each user interaction sends an event over the socket and streams back just the changed template slots—often only a few bytes:

```js title="views/counter.js"
export const rule = "@request.auth.id != null";

export function mount(ctx) {
  return { count: 0 };
}

export function render(state, html) {
  return html`<button sluurp-click="bump">Clicked ${state.count} times</button>`;
}

export function handle(event, payload, state, ctx) {
  if (event === "bump") return { ...state, count: state.count + 1 };
  return state;
}
```

- `rule`: access expression written in the [rules language](/docs/rules) controlling who can mount the view.
- `mount`: returns the initial state; `ctx` includes the authenticated user.
- `render`: returns markup using the `html` tagged template helper.
- `handle`: processes an incoming UI event and returns the next state.

Live views work best when the server should remain the single source of truth—such as point-of-sale registers, dashboards, or checkout flows. They are not designed for collaborative simultaneous text editing, where concurrent edits follow last-write-wins semantics.

## Mounting a live view

Mount a view onto any DOM element from client code:

```ts title="app.ts"
import { mount } from "@sluurp/client/live";
await mount("#counter", "counter");
```

Bind DOM events to server handlers with `sluurp-*` attributes:

```html title="HTML"
<button sluurp-click="bump">+1</button>
<input sluurp-input="search" name="q">
<form sluurp-submit="save">…</form>
```

Event payloads automatically include the element's value, serialized form fields, and any `sluurp-value-*` attributes. Add `sluurp-ignore` to any container whose DOM children are managed by a third-party client widget so Sluurp leaves them untouched during patches.

## Minimal wire payloads

Because JavaScript splits tagged `html` templates into static string arrays and dynamic value slots, Sluurp diffs only the dynamic values between renders and sends the slots that changed—incrementing a counter from `41` to `42` transmits just `42`.

Live views share authentication state with the [browser client](/docs/client), so handlers see the same signed-in user as REST requests.
