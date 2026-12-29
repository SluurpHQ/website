import type React from "react";
// A kit chart over the shop's orders.
import { Heatmap } from "../components/sluurp/chart-field.tsx";
import { Sunburst } from "../components/sluurp/chart-hierarchy.tsx";
import { BoxPlot } from "../components/sluurp/chart-plot.tsx";
import { CATEGORIES, COUNTRIES, ORDERS, SHIPPERS } from "../components/northwind.ts";

const MONTHS = [...new Set(ORDERS.map((o) => o.date.slice(0, 7)))].sort();
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const CHARTS: Record<string, () => React.ReactNode> = {
  // Sales by category and month.
  heatmap: () => <Heatmap
    rows={CATEGORIES}
    columns={MONTHS}
    values={CATEGORIES.map((c) => MONTHS.map((m) => Math.round(sum(ORDERS.filter((o) => o.category === c && o.date.startsWith(m)).map((o) => o.total)))))}
    showValues={false}
  />,
  // Where the money comes from: country, then category.
  sunburst: () => <Sunburst
    data={COUNTRIES.map((country) => ({
      name: country,
      children: CATEGORIES.map((category) => ({ name: category, value: Math.round(sum(ORDERS.filter((o) => o.country === country && o.category === category).map((o) => o.total))) })).filter((c) => c.value),
    }))}
  />,
  // Order sizes by shipper: the spread, not only the mean.
  box: () => <BoxPlot groups={SHIPPERS.map((s) => ({ name: s, values: ORDERS.filter((o) => o.shipper === s).map((o) => o.total) }))} />,
};

export default function KitChart({ chart = "heatmap" }: { chart?: string }) {
  return <div className="my-6 rounded-xl border bg-card p-4">{(CHARTS[chart] ?? CHARTS.heatmap!)()}</div>;
}
