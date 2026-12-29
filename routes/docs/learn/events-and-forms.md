---
title: Events and forms
description: "Handle DOM events with on* props, bind form controls to React state, and submit forms cleanly."
section: Learn
order: 5
---

# Events and forms

React attaches event listeners using camelCase `on*` props, and controlled form inputs keep their displayed values synchronized with component state.

**In this lesson:**

- Handling clicks and keyboard events
- Building controlled text inputs
- Working with switches, checkboxes, and radio groups
- Submitting forms with `onSubmit`

## Event handlers

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";

export default function App() {
  const [message, setMessage] = useState("Nothing yet.");
  return (
    <div className="grid gap-3" onKeyDown={(e) => setMessage(`You pressed ${e.key}.`)} tabIndex={0}>
      <div className="flex gap-2">
        <Button onClick={() => setMessage("You clicked.")}>Click</Button>
        <Button variant="outline" onDoubleClick={() => setMessage("You double-clicked.")}>Double-click</Button>
      </div>
      <p className="text-sm text-muted-foreground">{message} (Focus here and press a key.)</p>
    </div>
  );
}
```

Event handlers receive an event object with properties like `e.key`, `e.target`, and `e.preventDefault()`. Always pass a function reference (`onClick={() => save()}`) rather than invoking it directly (`onClick={save()}` would run immediately during render).

## Controlled inputs

Pass `value` and `onChange` to keep an input synced with state:

```tsx try
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function App() {
  const [name, setName] = useState("");
  return (
    <div className="grid gap-2">
      <Label htmlFor="name">Your name</Label>
      <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
      <p className="text-sm text-muted-foreground">{name ? `Hello, ${name}.` : "Type your name."}</p>
    </div>
  );
}
```

## Switches, checkboxes, and radio groups

Registry controls use `checked`/`onCheckedChange` for booleans and `value`/`onValueChange` for selections:

```tsx try
import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

export default function App() {
  const [email, setEmail] = useState(true);
  const [wrap, setWrap] = useState(false);
  const [plan, setPlan] = useState("monthly");
  return (
    <div className="grid gap-3">
      <Label className="flex items-center gap-2"><Switch checked={email} onCheckedChange={setEmail} /> Email me when it ships</Label>
      <Label className="flex items-center gap-2"><Checkbox checked={wrap} onCheckedChange={setWrap} /> Gift wrap</Label>
      <RadioGroup value={plan} onValueChange={setPlan}>
        <Label className="flex items-center gap-2"><RadioGroupItem value="monthly" /> Pay monthly</Label>
        <Label className="flex items-center gap-2"><RadioGroupItem value="yearly" /> Pay yearly</Label>
      </RadioGroup>
      <p className="text-sm text-muted-foreground">{email ? "Emailed" : "Not emailed"}, {wrap ? "wrapped" : "not wrapped"}, billed {plan}.</p>
    </div>
  );
}
```

## Submitting forms

Attach `onSubmit` to a `<form>` element so both clicking the submit button and pressing Enter trigger the same handler. Call `e.preventDefault()` to prevent a full page reload.

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function App() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState("");
  const handleSubmit = (e) => {
    e.preventDefault();
    setSent(`Subscribed ${email}.`);
  };
  return (
    <form className="grid gap-2" onSubmit={handleSubmit}>
      <Input type="email" required aria-label="Email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Button type="submit">Subscribe</Button>
      {sent && <p role="status" className="text-sm">{sent}</p>}
    </form>
  );
}
```

In a real Sluurp app, submit form data to the backend using a [`"use server"` function](/docs/server-functions) or the [browser client](/docs/client): `await sluurp.collection("subscribers").create({ email })`.

Next: pass data and nested markup into reusable components in [Props and children](/docs/learn/props).
