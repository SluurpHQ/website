---
title: Components
description: Install shadcn/ui components and Sluurp's own registry components directly into your project as editable source files.
section: Frontend
order: 1
---

# Components

Add shadcn/ui components and Sluurp's component registry directly into your project as editable source files.

Sluurp apps use standard [shadcn/ui](https://ui.shadcn.com) primitives alongside higher-level components from Sluurp's own registry. Because components copy into your codebase as plain TSX files, you can inspect and customize every line. Add shadcn components with:

```sh title="Terminal"
bunx shadcn add button dialog select
```

Features:

- Full shadcn/ui compatibility with source code owned by your project
- Sluurp registry covering tables, spreadsheets, date pickers, charts, forms, chat, and AI panels
- Automatic npm dependency installation into `package.json`
- Shared workflow for installing UI components required by plugins

## Installing Sluurp registry components

Register the `@sluurp` registry once in `components.json`:

```json title="components.json"
{
  "registries": { "@sluurp": "https://sluurp.org/r/{name}.json" }
}
```

Then install components with the shadcn CLI:

```sh title="Terminal"
bunx shadcn add @sluurp/spreadsheet @sluurp/date-picker
```

Components install into `components/sluurp/`, helper modules into `lib/`, and required npm packages into `package.json`. Import them directly:

```tsx title="app.tsx"
import { DatePicker } from "@/components/sluurp/date-picker";
```

## Available components

- **Data entry & display:** `smart-table`, `spreadsheet` and `sheet-store`, `records`, `stacked-list`, `pager`, `search-input`, `tag-input`, `complete-input`, `autocomplete`, `number-input`, `scrub-slider`
- **Dates & scheduling:** `date-picker`, `time-picker`, `month-switcher`, `scheduler`, `time-ago`, `timeline-steps`
- **Charts:** `chart-basic` (bar, line, area, scatter, pie, radar), `chart-plot` (histogram, box plot, waterfall, candlestick), `chart-field` (heatmap, contour), `chart-hierarchy` (treemap, sunburst, sankey, funnel), `chart-map`, `chart-3d` (see [Charts](/docs/charts))
- **Forms & content:** `form`, `form-dialog`, `questionnaire`, `settings`, `auth-card`, `markdown`, `code-view`, `heading`, `text`, `description-list`, `fact`, `stat`, `steps`
- **Collaboration & messaging:** `chat-panel`, `composer`, `feed`, `notification-bell`, `notification-stack`, `review-panel`
- **AI interfaces:** `agent-sidebar`, `agent-chat`, `agent-ask-field`, `agent-tool-steps`
- **Theming, media & motion:** `theme-picker`, `palette-editor`, `color-picker`, `emoji-picker`, `picture-picker`, `image`, `lightbox`, `illustration`, `liquid-glass`, `marquee`, `scroll-reveal`, `motion-scenes`, `timeline-view`, and `lib/tween`
- **Mobile patterns:** `swipe-row`, `pull-to-refresh`, `tab-bar`, `sidebar-resizer`
- **Typography:** `typeset` (prose styling and fonts for rich text content)
- **PDF generation:** `pdf` (client-side PDF generation powered by pdfmake)

Browse the complete manifest at [sluurp.org/r/registry.json](https://sluurp.org/r/registry.json).

## Plugin components

Plugins import UI primitives using the same paths (`@/components/ui/button`). When installing a plugin with frontend UI, add its required registry components to your app. For example, the Pages editor uses:

```sh title="Terminal"
bunx shadcn add @sluurp/typeset @sluurp/emoji-picker @sluurp/tip combobox popover skeleton
```

## Interactive preview

Every control below is rendered live from the component registry using this site's theme:

<sluurp-island src="kit-showcase" client="visible"></sluurp-island>

Or edit the example below to try components live:

```tsx try
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Example() {
  const [count, setCount] = useState(0);
  return (
    <div className="flex items-center gap-3">
      <Button onClick={() => setCount((n) => n + 1)}>Add a box</Button>
      <Badge variant="secondary">{count} boxes</Badge>
    </div>
  );
}
```
