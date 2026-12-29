---
title: Twist
description: Sluurp's built-in UI runtime supporting both React 19 and Solid 2 APIs on a fine-grained signals core.
section: Frontend
order: 1.5
---

# Twist

Sluurp's built-in component runtime supporting both React and Solid APIs on a shared fine-grained signals engine.

Twist is the UI runtime bundled inside Sluurp. Write standard React components—Sluurp resolves `react`, `react-dom`, and `react-dom/client` imports to Twist automatically. Instead of diffing a virtual DOM, components run once and only the specific DOM nodes reading a changed signal update.

```tsx title="counter.tsx"
import { useState } from "react";

export function Counter() {
  const [count, setCount] = useState(0);
  return <button onClick={() => setCount(count + 1)}>Clicked {count} times</button>;
}
```

Features:

- Full React 19 API: hooks, Suspense, transitions, context, refs, and portals
- Server-side rendering, streaming, and hydration for [server components](/docs/server-components) and islands
- Fine-grained signal updates without virtual DOM diffing
- Solid 2 API support alongside React components in the same component tree
- Shared runtime across your pages, islands, and the Sluurp admin UI

## Zero-install React support

You do not need to install React's runtime manually: Sluurp maps React imports to Twist in development, production builds, and server-side rendering. Third-party React libraries—such as shadcn components, Base UI, and chart packages—work out of the box because they import `react` the same way your code does.

Twist also provides TypeScript definitions for both React (via `@types/react` 19.3) and Solid (including JSX types). A new project's `tsconfig.json` defaults to React while including Solid's type declarations:

```json title="tsconfig.json"
{
  "compilerOptions": {
    "jsx": "react-jsx",
    "jsxImportSource": "react",
    "types": ["bun", "@sluurp/twist/solid-types"]
  }
}
```

To write a Solid component inside a React project, add a JSX pragma at the top of the file:

```tsx title="counter.tsx"
/** @jsxImportSource @solidjs/web */
import { createSignal } from "solid-js";

export function Counter() {
  const [count, setCount] = createSignal(0);
  return <button onClick={() => setCount(count() + 1)}>{count()}</button>;
}
```

For a Solid-only application, set the JSX import source globally in `tsconfig.json`:

```json title="tsconfig.json"
{
  "compilerOptions": {
    "jsx": "preserve",
    "jsxImportSource": "@solidjs/web",
    "types": ["bun", "@sluurp/twist/solid-types"]
  }
}
```

`@sluurp/client` and `@sluurp/react` are bundled with Sluurp the same way (see [Browser client](/docs/client)).

## Fine-grained signals

Every piece of state is backed by a signal, and components, memos, and effects track only the signals they read. When a signal changes, Twist updates only its direct subscribers. Updating one row in a 10,000-row table touches only that row, reducing the need for manual `useMemo` and `React.memo` wrappers.

You can also use signals directly outside components via `@sluurp/twist/signals`:

```ts title="cart.ts"
import { computed, signal } from "@sluurp/twist/signals";

export const items = signal<{ price: number }[]>([]);
export const total = computed(() => items().reduce((sum, item) => sum + item.price, 0));
```

Read external signals inside React components with `useSignal` from `@sluurp/react`:

```tsx title="total.tsx"
import { useSignal } from "@sluurp/react";
import { total } from "./cart";

export function Total() {
  const [sum] = useSignal(total);
  return <p>Total: {sum}</p>;
}
```

[Sync](/docs/sync) and [live views](/docs/live-views) store reactive collection data in these same signals.

## Solid components

Twist implements the Solid 2 API—including `createSignal`, `createMemo`, stores, `<For>`, `<Show>`, and `<Loading>`. Files that import `solid-js` or `@solidjs/web` compile to fine-grained Solid templates. React and Solid components can render one another inside the same tree; the interoperability bridge loads only on pages that mix both.

Solid API support tracks the Solid 2 release candidate and may adjust as Solid 2 evolves.

## Compatibility

Twist is verified against both React's and Solid's official test suites:

- **React 19:** all 4,065 tests pass
- **Solid 2:** all 8,906 tests pass

Tests targeting Solid's private internals or build artifacts are excluded, along with a small number of intentional behavioral differences documented in the repository.

Twist is currently in beta (v0.5) and can also be used standalone with Vite—see [SluurpHQ/twist on GitHub](https://github.com/SluurpHQ/twist).
