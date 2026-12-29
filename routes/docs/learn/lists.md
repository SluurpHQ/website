---
title: Lists
description: "Render arrays with map, assign stable keys, update lists immutably in state, and handle empty states."
section: Learn
order: 4
---

# Lists

Use `Array.prototype.map` to render a list of elements in JSX, and give each item a stable `key` prop so React can track items across updates.

**In this lesson:**

- Rendering arrays with `map`
- Choosing stable keys
- Adding, updating, and removing items in state
- Showing an empty state

## Rendering a list

```tsx try
const PEOPLE = [
  { id: "ada", name: "Ada Lovelace", role: "Mathematician" },
  { id: "grace", name: "Grace Hopper", role: "Rear admiral" },
  { id: "alan", name: "Alan Turing", role: "Codebreaker" },
];

export default function App() {
  return (
    <ul className="grid gap-1">
      {PEOPLE.map((p) => (
        <li key={p.id} className="flex justify-between rounded-md bg-muted px-3 py-2">
          <span className="font-medium">{p.name}</span>
          <span className="text-sm text-muted-foreground">{p.role}</span>
        </li>
      ))}
    </ul>
  );
}
```

## Keys

The `key` prop tells React which rendered element corresponds to which data item. When items are added, removed, or reordered, stable keys keep DOM state (like text inputs, focus, or animations) attached to the right item. Use a unique identifier from your data—such as `id`, a slug, or a code. Only use the array index as a key if the list never reorders or changes.

## Dynamic lists in state

Store mutable lists in state and replace the array with a new copy on every update:

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function App() {
  const [todos, setTodos] = useState([{ id: 1, title: "Buy milk" }]);
  const [title, setTitle] = useState("");
  const add = (e) => {
    e.preventDefault();
    if (!title.trim()) return;
    setTodos((list) => [...list, { id: Date.now(), title: title.trim() }]);
    setTitle("");
  };
  return (
    <div className="grid gap-3">
      <form className="flex gap-2" onSubmit={add}>
        <Input aria-label="New todo" placeholder="Add a task..." value={title} onChange={(e) => setTitle(e.target.value)} />
        <Button type="submit">Add</Button>
      </form>
      {todos.length === 0 && <p className="text-sm text-muted-foreground">No tasks left.</p>}
      <ul className="grid gap-1">
        {todos.map((t) => (
          <li key={t.id} className="flex items-center justify-between rounded-md bg-muted px-3 py-1.5">
            {t.title}
            <Button variant="ghost" size="sm" onClick={() => setTodos((list) => list.filter((x) => x.id !== t.id))}>Done</Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
```

- **Add an item:** `[...list, item]`
- **Remove an item:** `list.filter((x) => x.id !== id)`
- **Update an item:** `list.map((x) => (x.id === id ? { ...x, done: true } : x))`
- **Empty state:** Render a helpful message when `list.length === 0`.

To back a list with a Sluurp database collection synced across tabs, see [Loading data](/docs/learn/loading-data).

Next: handle user input in [Events and forms](/docs/learn/events-and-forms).
