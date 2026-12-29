---
title: State
description: "Store reactive values with useState, update state from its previous value, compute derived values, and group related fields."
section: Learn
order: 2
---

# State

State holds values that a component remembers between renders. Calling a state setter updates the value and re-renders the UI that depends on it.

**In this lesson:**

- Creating and updating state with `useState`
- Updating state based on its previous value
- Computing derived values without duplicating state
- Grouping related fields into an object

## Creating state

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [count, setCount] = useState(0);
  return (
    <Button onClick={() => setCount((n) => n + 1)}>
      Clicked {count} {count === 1 ? "time" : "times"}
    </Button>
  );
}
```

Click the button to increment the counter. `useState(0)` returns a pair: the current value and a setter function.

```tsx
const [count, setCount] = useState(0);

count;                  // 0 (value for the current render)
setCount(5);            // replace with a new value
setCount((n) => n + 1); // update based on the latest value
```

Pass a direct value when the new state does not depend on the previous value (`setName("")`). Pass an updater function when it does (`setCount((n) => n + 1)`, `setOpen((o) => !o)`, `setTodos((list) => [...list, todo])`). An updater function always receives the latest queued value, so multiple updates in the same event batch cleanly.

## Multiple state variables

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [open, setOpen] = useState(true);
  const [count, setCount] = useState(3);
  return (
    <div className="grid gap-3">
      <p className={open ? "text-foreground" : "text-muted-foreground line-through"}>
        {count} of 10 tickets left
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" disabled={!open || count === 0} onClick={() => setCount((n) => n - 1)}>Sell one</Button>
        <Button variant="secondary" onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Open"} sales</Button>
      </div>
    </div>
  );
}
```

## Derived values

Compute values that can be calculated from existing state directly during render rather than storing duplicate state variables that can drift out of sync.

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [count, setCount] = useState(0);
  const double = count * 2;
  const big = count > 9;
  return (
    <Button className={big ? "text-lg" : ""} onClick={() => setCount((c) => c + 1)}>
      {count} × 2 = {double}
    </Button>
  );
}
```

If a calculation is expensive—such as filtering and sorting a large dataset—wrap it in `useMemo(() => …, [list, query])` to cache the result until its dependencies change.

## Updating objects and arrays

Related values often belong together in a single object. Always pass a new object or array reference to the setter—mutating an existing object in place will not trigger a re-render.

```tsx try
import { useState } from "react";
import { Input } from "@/components/ui/input";

export default function App() {
  const [person, setPerson] = useState({ first: "Ada", last: "Lovelace" });
  return (
    <div className="grid gap-2">
      <Input aria-label="First name" value={person.first} onChange={(e) => setPerson({ ...person, first: e.target.value })} />
      <Input aria-label="Last name" value={person.last} onChange={(e) => setPerson({ ...person, last: e.target.value })} />
      <p className="text-sm text-muted-foreground">Hello, {person.first} {person.last}.</p>
    </div>
  );
}
```

`{ ...person, first: … }` creates a shallow copy with one updated property. Arrays follow the same immutable pattern: `[...list, item]` to append, and `list.filter((x) => x.id !== id)` to remove.

Next: render elements conditionally in [Showing and hiding](/docs/learn/conditions).
