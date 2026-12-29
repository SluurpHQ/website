---
title: Showing and hiding
description: "Render JSX conditionally using &&, ternary expressions, lookup objects, early returns, and the hidden attribute."
section: Learn
order: 3
---

# Showing and hiding

Conditional rendering in JSX uses standard JavaScript expressions to show, swap, or hide elements based on state or props.

**In this lesson:**

- Showing an element only when a condition is true
- Switching between two elements with a ternary expression
- Selecting from multiple views
- Preserving or resetting state when hiding elements

## Showing an element conditionally

Use `{condition && <Component />}` to render an element when a condition is true and render nothing when it is false.

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [open, setOpen] = useState(false);
  return (
    <div className="grid gap-3">
      <Button variant="secondary" onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Show"} details</Button>
      {open && <p>Ships in two days, free over €50.</p>}
    </div>
  );
}
```

Be careful with numeric conditions: `{count && <p>…</p>}` renders the literal character `0` when `count` is `0`. Write `{count > 0 && <p>…</p>}` instead.

## Switching between two branches

Use a ternary expression (`condition ? a : b`) to toggle between two elements:

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [signedIn, setSignedIn] = useState(false);
  return (
    <div className="flex items-center gap-3">
      {signedIn ? <p>Welcome back, Ada.</p> : <p>You are not signed in.</p>}
      <Button variant="outline" onClick={() => setSignedIn((s) => !s)}>{signedIn ? "Sign out" : "Sign in"}</Button>
    </div>
  );
}
```

## Choosing from multiple options

When choosing among three or more views, use a lookup object with a fallback:

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

const PANELS = {
  posts: <p>Latest posts.</p>,
  people: <p>Everyone on the team.</p>,
};

export default function App() {
  const [tab, setTab] = useState("posts");
  return (
    <div className="grid gap-3">
      <div className="flex gap-1">
        {["posts", "people", "settings"].map((name) => (
          <Button key={name} variant={tab === name ? "secondary" : "ghost"} onClick={() => setTab(name)}>{name}</Button>
        ))}
      </div>
      {PANELS[tab] ?? <p>Nothing here yet.</p>}
    </div>
  );
}
```

Inside a component body, an early `return` is also clean and readable: `if (!user) return <SignIn />;`.

## Unmounting vs. hiding state

When a conditional expression removes a component from JSX, React unmounts it and discards its local state—any unsaved input resets when it mounts again. To preserve that state, either lift it to a parent component (see [State](/docs/learn/state)) or keep the element mounted with `<div hidden={!open}>`.

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function App() {
  const [open, setOpen] = useState(true);
  return (
    <div className="grid gap-3">
      <Button variant="secondary" onClick={() => setOpen((o) => !o)}>{open ? "Hide" : "Show"} both</Button>
      {open && <Input placeholder="Unmounted: resets" />}
      <div hidden={!open}><Input placeholder="Hidden: preserves input" /></div>
    </div>
  );
}
```

Type into both inputs, click Hide, and click Show again to compare the two behaviors.

Next: render dynamic collections in [Lists](/docs/learn/lists).
