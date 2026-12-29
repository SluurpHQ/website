---
title: Loading data
description: "Fetch asynchronous data with useEffect, subscribe to live Sluurp collections with useLive, and clean up effects on unmount."
section: Learn
order: 7
---

# Loading data

Asynchronous data from a server arrives after the initial render. Show a loading state while waiting, subscribe to live updates when using Sluurp collections, and clean up side effects when a component unmounts.

**In this lesson:**

- Fetching asynchronous data with `useEffect`
- Subscribing to live database collections with `useLive`
- Running setup and cleanup logic on mount and unmount

## Fetching asynchronous data

`useEffect` runs after a component renders. Start async requests inside `useEffect`, store the result in state, and show a loading state until the response arrives.

```tsx try
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

// Simulates an async API call with a short delay.
const fetchWeather = (city) => new Promise((done) => setTimeout(() => done({ city, degrees: 12 + city.length }), 600));

export default function App() {
  const [city, setCity] = useState("Brussels");
  const [weather, setWeather] = useState(null);
  useEffect(() => {
    let active = true;
    setWeather(null);
    fetchWeather(city).then((w) => active && setWeather(w));
    // Ignore stale responses if the city changed before the request finished.
    return () => { active = false; };
  }, [city]);
  return (
    <div className="grid gap-3">
      <div className="flex gap-2">
        {["Brussels", "Lisbon", "Oslo"].map((c) => (
          <Button key={c} variant={c === city ? "secondary" : "ghost"} onClick={() => setCity(c)}>{c}</Button>
        ))}
      </div>
      {weather ? <p>{weather.city}: {weather.degrees} °C</p> : <p className="text-muted-foreground">Loading…</p>}
    </div>
  );
}
```

- **Dependency array:** `[city]` tells React to re-run the effect whenever `city` changes.
- **Cleanup function:** Returning a cleanup function cancels stale work before the next effect runs or when the component unmounts.

## Live database queries

In a Sluurp app, `useLive` from `@sluurp/react` subscribes directly to a collection and updates automatically whenever records change in any browser tab:

```tsx title="components/todos.tsx"
"use client";
import { useLive } from "@sluurp/react";

export function Todos() {
  const { rows, ready } = useLive("todos", { sort: "created_at" });
  if (!ready) return <p>Loading…</p>;
  return (
    <ul>
      {rows.map((t) => <li key={t.id}>{t.title}</li>)}
    </ul>
  );
}
```

Server-rendered pages in `routes/` can also load data directly on the server before sending HTML: `const { items } = await server.collection("todos").list()`. See [Server components and islands](/docs/server-components) and [Sync](/docs/sync).

## Mount and unmount effects

Passing an empty dependency array (`[]`) runs an effect once when the component mounts, and runs its cleanup function when the component unmounts—useful for intervals, timers, or event listeners:

```tsx try
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

function Clock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <p className="font-mono tabular-nums">{now.toLocaleTimeString()}</p>;
}

export default function App() {
  const [shown, setShown] = useState(true);
  return (
    <div className="grid gap-3">
      <Button variant="secondary" onClick={() => setShown((s) => !s)}>{shown ? "Hide" : "Show"} clock</Button>
      {shown && <Clock />}
    </div>
  );
}
```

That wraps up the Learn tutorial. Next, scaffold an app with [`sluurp create`](/docs/getting-started) or read about [collections](/docs/collections) and [access rules](/docs/rules).
