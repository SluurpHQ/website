---
title: Props and children
description: "Pass data and nested elements into components using props, default values, children, and rest-prop forwarding."
section: Learn
order: 6
---

# Props and children

Components receive configuration through props and nested markup through the special `children` prop.

**In this lesson:**

- Passing props and defining default values
- Composing layouts with `children`
- Forwarding extra props to inner elements

## Props

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

function Meter({ value, max = 10, label }) {
  return (
    <div className="grid gap-1">
      <span className="text-sm">{label}: {value} of {max}</span>
      <div className="h-2 rounded-full bg-muted">
        <div className="h-2 rounded-full bg-primary" style={{ width: `${(value / max) * 100}%` }} />
      </div>
    </div>
  );
}

export default function App() {
  const [sold, setSold] = useState(3);
  return (
    <div className="grid gap-3">
      <Meter label="Tickets sold" value={sold} />
      <Button variant="secondary" onClick={() => setSold((n) => Math.min(10, n + 1))}>Sell one</Button>
    </div>
  );
}
```

- **Reactive updates:** When `sold` changes, `App` re-renders and passes the updated `value` prop to `Meter`.
- **Default values:** Defaults such as `max = 10` apply only when a prop is omitted or `undefined` (not when `null` is passed).
- **Read-only props:** Never mutate props inside a child component. Keep mutable state in the owning parent and pass a callback prop (such as `onChange={setSold}`) when a child needs to trigger updates.

## Children

Any JSX placed between a component's opening and closing tags is passed as the `children` prop:

```tsx try
function Card({ title, children }) {
  return (
    <section className="grid gap-2 rounded-xl border p-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  );
}

export default function App() {
  return (
    <Card title="Opening hours">
      <p>Tuesday to Sunday, from 7 am.</p>
      <p className="text-sm text-muted-foreground">Closed on public holidays.</p>
    </Card>
  );
}
```

## Forwarding remaining props

Wrapper components can destructure the props they handle directly and spread the rest (`...rest`) onto the underlying element so callers can pass standard HTML attributes freely:

```tsx try
import { cn } from "cn";

function Field({ label, className, ...rest }) {
  return (
    <label className="grid gap-1 text-sm">
      {label}
      <input className={cn("rounded-md border px-3 py-1.5", className)} {...rest} />
    </label>
  );
}

export default function App() {
  return (
    <div className="grid gap-3">
      <Field label="Email" type="email" placeholder="you@example.com" />
      <Field label="Code" maxLength={6} className="font-mono tracking-widest" />
    </div>
  );
}
```

`type`, `placeholder`, and `maxLength` are forwarded directly to `<input>` without `Field` needing to declare each attribute explicitly.

Next: fetch asynchronous and realtime backend data in [Loading data](/docs/learn/loading-data).
