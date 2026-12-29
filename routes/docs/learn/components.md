---
title: Your first component
description: "Write your first React component, compose components, style with Tailwind CSS, and pass props using live editable examples."
section: Learn
order: 1
---

# Your first component

Sluurp apps are built from React components—JavaScript functions that return JSX markup. Every code example in this guide runs live as you edit it.

**In this lesson:**

- Writing and composing components
- Key differences between JSX and HTML
- Styling with Tailwind CSS and `cn`
- Passing data with props

## A component is a function

```tsx try
export default function App() {
  return <h1 className="text-2xl font-semibold">Hello, world</h1>;
}
```

Edit the heading text above to see the preview update immediately. Three rules to remember:

- Component names start with a capital letter (`App`, `Card`, `PostList`) so JSX distinguishes them from built-in HTML elements like `<h1>`.
- Components return JSX—HTML-like syntax embedded in TypeScript or JavaScript. Bun compiles it automatically on the fly.
- `export default` marks the component rendered by this live example. In a real app, you export components from individual files and import them wherever needed.

## Composing components

Render one component inside another just like an HTML tag. Use a self-closing tag when a component has no children, such as `<Avatar />`.

```tsx try
function Avatar() {
  return <div className="grid size-10 place-items-center rounded-full bg-sky-100 font-medium text-sky-700">AL</div>;
}

export default function App() {
  return (
    <div className="flex items-center gap-3">
      <Avatar />
      <div>
        <p className="font-medium">Ada Lovelace</p>
        <p className="text-sm text-muted-foreground">Mathematician</p>
      </div>
    </div>
  );
}
```

## JSX syntax rules

- **Single root element:** Return one top-level element from a component. Wrap sibling elements in a `<div>` or a fragment (`<>…</>`).
- **Close every tag:** Self-closing elements require a trailing slash: `<img />`, `<br />`, `<input />`.
- **JavaScript inside curly braces:** Embed expressions inside `{…}`—for example, `<p>{1 + 1}</p>` renders `2` and `<img src={user.photo} />` binds a variable.
- **DOM property names:** Use `className` instead of `class`, and `htmlFor` instead of `for`.
- **Event handlers:** Attach events with camelCase `on` attributes such as `onClick={() => …}`. See [Events and forms](/docs/learn/events-and-forms).

## Styling

Tailwind utility classes work out of the box with no build configuration: Sluurp generates the CSS automatically for every class your code references. The [component registry](/docs/components) provides ready-made buttons, inputs, dialogs, and more styled with the same theme tokens.

```tsx try
import { Button } from "@/components/ui/button";

export default function App() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button>Save</Button>
      <Button variant="outline">Cancel</Button>
      <Button variant="ghost">Later</Button>
    </div>
  );
}
```

### Merging classes with `cn`

`cn` combines Tailwind class strings safely in two ways:

- **Conditional joining:** Pass strings, booleans, arrays, or objects. Falsy values are ignored, and object keys are included only when their value is truthy.
- **Conflict resolution:** When two utilities target the same CSS property, the later class wins—for example, `cn("px-2", "px-4")` returns `"px-4"`, avoiding CSS cascade ambiguity.

```ts
import { cn } from "cn";

cn("rounded-md px-3", "font-medium");                  // "rounded-md px-3 font-medium"
cn("px-3", isActive && "bg-primary text-white");       // includes second string only when isActive is true
cn("px-3", { "opacity-50": disabled, ring: focused }); // includes truthy keys
cn("p-4 text-sm", "p-2");                              // "text-sm p-2" (later padding wins)
cn("px-2 hover:px-4", "px-6");                         // "hover:px-4 px-6" (variants stay separate)
```

This lets reusable components accept a `className` prop that cleanly overrides their default styles:

```tsx try
import { useState } from "react";
import { cn } from "cn";

function Tag({ className, children }) {
  return <span className={cn("rounded-full bg-muted px-3 py-1 text-sm", className)}>{children}</span>;
}

export default function App() {
  const [on, setOn] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Tag>Default</Tag>
      <Tag className="bg-sky-100 text-sky-800">Colored</Tag>
      <Tag className="px-12">Wider</Tag>
      <button className={cn("px-3 py-1 text-sm", on ? "bg-emerald-600 text-white" : "bg-muted")} onClick={() => setOn(!on)}>
        {on ? "On" : "Off"}
      </button>
    </div>
  );
}
```

Here, `bg-sky-100` overrides `bg-muted` and `px-12` overrides `px-3` while keeping the other classes intact. Registry components follow the same pattern, so `<Button className="w-full">` expands a button to full width without breaking its theme. See [Styling and Tailwind](/docs/styling).

## Props

Components accept inputs as props passed via JSX attributes. React passes them together as the function's first argument, which you typically destructure:

```tsx try
function Greeting({ name, excited = false }) {
  return <p className="text-lg">Hello, {name}{excited ? "!" : "."}</p>;
}

export default function App() {
  return (
    <div>
      <Greeting name="Ada" />
      <Greeting name="Grace" excited />
    </div>
  );
}
```

- `excited = false` sets a default value when the prop is omitted.
- Writing `excited` without a value is shorthand for `excited={true}`.

See [Props and children](/docs/learn/props) for more patterns.

## Organizing component files

In a Sluurp app, place reusable components in `.tsx` files and import them into your routes:

```tsx title="components/greeting.tsx"
export function Greeting({ name }) {
  return <p>Hello, {name}.</p>;
}
```

```tsx title="routes/index.tsx"
import { Greeting } from "@/components/greeting";

export default () => <Greeting name="Ada" />;
```

Files under `routes/` render on the server by default. Add `"use client"` at the top of a file for components that manage interactive state in the browser. See [Server components and islands](/docs/server-components).

Next: make components interactive in [State](/docs/learn/state).
