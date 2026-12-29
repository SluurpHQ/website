---
title: Charts
description: Build charts with plain-English query sentences or sandboxed JavaScript, backed by a full suite of registry chart components.
section: Frontend
order: 3
---

# Charts

Create data visualizations with concise query sentences or sandboxed JavaScript blocks, powered by Sluurp's chart component library.

A chart block evaluates a query sentence such as `mean total by category sorted` over collection records using the viewer's permissions. When you need custom logic beyond the query syntax, write a short JavaScript block that returns tabular data or any registry chart specification:

```text title="Chart block"
count orders by category
```

Features:

- Declarative query language with measures, groupings, filters, and modifiers (parsed safely without executing code)
- Sandboxed JavaScript worker mode with a 2-second timeout for custom transformations
- Shared page-level data fetching with optional realtime sync updates
- Registry chart components from basic bars and lines to treemaps, maps, and 3D WebGL surfaces

## Chart blocks

Each chart block reads collection records under the viewer's access rules and processes them in one of two modes:

- **Query sentence** (for example, `mean total by category sorted`): parsed directly with no code execution or worker overhead.
- **JavaScript block** (for example, `return count(rows, "status")`): runs inside an isolated worker with only the fetched rows and helper functions (no DOM or session access), aborted after 2 seconds.

Sluurp detects the mode automatically: text beginning with a recognized measure and containing no code syntax runs as a query sentence.

```js title="Chart block (JavaScript)"
return groupBy(rows, "country").map(([label, list]) => ({ label, value: mean(list, "total") }));
```

## Chart query syntax

```text title="Chart block"
count orders by category
mean total from orders by category sorted
percent by status

# Stacked series (one series per status)
count by month of date and by status
count by category top 5                           # remaining items grouped as "Other"
mean total by week of date rolling 4
sum (price * quantity) by month of date
values total against date where category = Books  # scatter plot

# Point-in-time historical query
mean total by category as of 2026-06-30
```

| Clause | Supported syntax |
|---|---|
| Measures | `count`, `percent`, `sum`, `mean`, `median`, `min`, `max`, `distinct`, `values` |
| Groupings | `by field`, `by month\|week\|weekday\|year of date`, `by n every 5`; add `and by <field>` for multi-series charts |
| Filters | `where a = x and b >= 3 and roles has editor` |
| Modifiers | `top n`, `sorted` (ascending) or `sorted desc`, `cumulative`, `rolling n`, `as of 2026-06-30` |

Relation fields display their record labels automatically. Time axes span continuously from the earliest to the latest data point, preserving empty intervals: counts render as `0`, while averages render as gaps rather than misleading drops to zero.

## Live tables and shared data

Editors can toggle **Live** in a table toolbar to back the table with [Sync](/docs/sync) so edits appear across connected users in real time—ideal for kanban boards, schedules, or collaborative sign-up sheets. Live tables up to 2,000 rows cache per user in IndexedDB for instant reloads and clear on sign-out. Non-live tables load once when the page opens.

Charts on the same page deduplicate queries so each collection or filtered slice is fetched once. Per-chart options include:

- **Only rows where:** Applies a standard Sluurp filter expression (`country = "BE"`) before fetching.
- **Live:** Re-renders the chart automatically over Sync when underlying records change (off by default to keep charts steady while reading).

## Interactive playground

Enter a query or pick an example below to chart a year of sample Northwind-style orders (`category`, `country`, `shipper`, `date`, `total`, `shipped`):

<sluurp-island src="chart-playground"></sluurp-island>

## Registry chart components

Every chart type available in chart blocks is also packaged as a reusable React component built on shadcn's Recharts integration:

```sh title="Terminal"
bunx shadcn add @sluurp/chart-plot @sluurp/chart-3d
```

```tsx title="app.tsx"
import { BoxPlot } from "@/components/sluurp/chart-plot";
import { Surface } from "@/components/sluurp/chart-3d";

<BoxPlot groups={[{ name: "Books", values: [6, 7.5, 8, 5.5] }]} />
<Surface z={[[1, 2, 3], [2, 4, 3], [1, 3, 2]]} />
```

| Chart types | Component (registry item) |
|---|---|
| Area, bar, line, scatter | `Chart` (stacked, 100%, gradients, horizontal, negative, labels, interactive; `chart-basic`) |
| Pie, donut, radar, radial, gauge | `PieChart`, `RadarChart`, `RadialChart` (`chart-basic`) |
| Histogram, box plot, violin | `Histogram`, `BoxPlot` (`chart-plot`) |
| Heatmap, 2D histogram, image | `Heatmap` (`chart-field`) |
| Candlestick, OHLC, waterfall | `Candlestick`, `Waterfall` (`chart-plot`) |
| Funnel, funnel area | `Funnel` (`chart-hierarchy`) |
| Treemap, icicle, sunburst | `Treemap`, `Sunburst` (`chart-hierarchy`) |
| Sankey, parallel categories | `Sankey` (`chart-hierarchy`) |
| Contour, SPLOM, ternary, parallel coordinates, polar bars | `Contour`, `Splom`, `Ternary`, `Parallel`, `PolarBars` (`chart-field`) |
| Choropleth, pin map, street map, density map | `GeoMap`, `TileMap` (`chart-map`) |
| 3D scatter, surface, mesh | `Scatter3D`, `Surface`, `Mesh3D` (interactive WebGL orbit/zoom; `chart-3d`) |

Passing `ranges` to `Chart` adds a date-range selector (last 3 months, 30 days, 7 days) with smooth transitions. Passing `size` to scatter points turns them into bubble charts.

## Custom charts

For bespoke visualizations, build directly with [shadcn Charts](https://ui.shadcn.com/docs/components/chart) (Recharts) or render custom SVG inside `ChartSvg` from `@sluurp/chart-svg` to inherit consistent tooltips and legends.

## Returning registry charts from JavaScript blocks

JavaScript chart blocks can return any registry component spec directly—`{ chart: { type: "BoxPlot", groups } }`—automatically themed with the page's palette. Below are three live examples over the sample order data:

<sluurp-island src="kit-chart" props='{"chart":"heatmap"}' client="visible"></sluurp-island>

<sluurp-island src="kit-chart" props='{"chart":"sunburst"}' client="visible"></sluurp-island>

<sluurp-island src="kit-chart" props='{"chart":"box"}' client="visible"></sluurp-island>
