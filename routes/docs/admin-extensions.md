---
title: Admin extensions
description: Add custom screens, record cards, toolbar actions, bulk actions, and editors to the admin UI from your app's admin/ folder.
section: Deploy & operate
order: 9
---

# Admin extensions

Extend the [admin UI](/docs/admin-ui) with custom screens, record cards, toolbar buttons, bulk actions, and custom record editors by dropping files into `admin/`.

No manifest or manual registration is required—Sluurp mounts each extension point automatically based on the file's exports:

```tsx title="admin/orders.tsx"
import * as React from "react";
import { ShoppingCartIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { api, notify } from "@/session";
import { Page } from "@/screens/parts";

export const title = "Orders";
export const icon = ShoppingCartIcon;
export const collections = ["customers"];

// Custom sidebar screen
export default function Orders() {
  const [open, setOpen] = React.useState<number | null>(null);
  React.useEffect(() => {
    api().send("/collections/orders/records", { query: { perPage: 1, filter: "status = 'open'" } }).then((p) => setOpen(p.totalItems));
  }, []);
  return <Page>{open ?? "…"} open orders</Page>;
}

// Button in the collection toolbar
export const Tool = ({ refresh }) => <Button variant="secondary" onClick={refresh}>Sync</Button>;

// Card rendered at the bottom of a record view
export const Block = ({ record }) => <p>Customer since {record.created_at.slice(0, 4)}</p>;

// Item in the record's More actions menu (opens in a dialog)
export const Action = ({ record, close }) => (
  <Button onClick={() => { notify(`Invoice sent to ${record.email}`); close(); }}>Send invoice</Button>
);
```

Features:

- Custom full-page screens in the admin sidebar
- Per-record detail cards, single-record actions, and multi-select bulk actions
- Collection toolbar buttons and header strips above record lists
- Full custom record editors replacing the default sheet
- Dynamic sidebar badges, counters, and collection display labels

## Export reference

A single file can export any combination of these hooks:

| Export | Extension point |
|---|---|
| `default` | Full screen listed under **Extensions** in the sidebar (persisted across reloads) |
| `Block` | Card appended to matching record detail views, titled with `title` |
| `Action` | Entry in a record's **More actions** menu, rendered inside a dialog |
| `Bulk` | Button on the multi-select bar, rendered inside a dialog |
| `Tool` | Button in a collection's toolbar beside **New record** |
| `Strip` | Banner or strip rendered above a collection's record list (such as pending drafts) |
| `Editor` | Custom record editor replacing the default side sheet (for example, draft/publish editors) |
| `badges` | Async function returning per-collection badge counts (`{ posts: 3 }`), refreshed alongside record counts |
| `count` | Async function returning a numeric badge shown beside the extension's own sidebar entry |
| `Preferences` | Custom section added to each administrator's **Preferences** screen |
| `HeaderTool` | Button added to the right side of every admin screen header (such as the AI assistant) |
| `sidebar` | `{ takes, pick, active, drag }`: lets an extension customize sidebar collection items while its screen is active |
| `labels` | Async function mapping internal collection names to friendly sidebar labels (`{ _page_x1: "Trips" }`) |
| `title` | Display title across sidebar, cards, and menus (defaults to formatted filename: `sales-report` → `"Sales report"`) |
| `icon` | Lucide icon component shown in sidebar and menus |
| `collections` | Target collections for `Block`, `Action`, `Bulk`, `Tool`, `Strip`, and `Editor`: array of names or `(name) => boolean` predicate (defaults to all collections) |
| `frame` | When `true`, wraps the default screen with the standard admin header bar and padding; omit to render your own chrome |

## Props passed to components

- `Block` and `Action`: `{ collection, record }` (`Action` also receives `close()`).
- `Tool`: `{ collection, refresh }`, where `refresh()` reloads the collection table.
- `Strip`: `{ collection, open }`, where `open(record)` opens a record.
- `Editor`: `{ collection, record, prefill, onClose, onChanged }` (`record` is `null` when creating).
- `Bulk`: `{ collection, ids, close }`; the table automatically refreshes after a bulk action closes.

## Importing admin internals and TypeScript setup

Extensions run inside the admin React bundle and can import admin UI primitives (`@/components/ui/…`, `@/components/sluurp/…`), `@/session` (`api()`, `notify`, `complain`), and `@/screens/parts` (`Page`, etc.). Note that internal admin modules may evolve across Sluurp releases.

To give your editor full autocomplete and type checking for admin imports, add a dedicated `admin/tsconfig.json` extending the types Sluurp generates in `.sluurp/admin`:

```json title="admin/tsconfig.json"
{
  "extends": "../.sluurp/admin/tsconfig.json",
  "include": ["**/*.ts", "**/*.tsx"]
}
```

Exclude `admin` from your root `tsconfig.json` (`"exclude": ["admin"]`), and type-check extensions independently with `sluurp bun check -p admin`.

## Security and error isolation

- Extensions support `.tsx`, `.ts`, `.jsx`, and `.js` and compile with the same pipeline as app code.
- Extensions run directly in the administrator's browser session without a sandbox. Treat them as trusted code, and never embed server secrets—call a [server function](/docs/server-functions) for privileged operations.
- Runtime errors inside an extension are caught by an error boundary so the rest of the admin UI keeps working.
