// The chart language, live: a sentence typed, read and drawn
// over a year of a shop's orders. An island in a Markdown page — the page is HTML
// from the server, and only this wakes in the browser.
import { useState } from "react";
import { Chart } from "../components/sluurp/chart-basic.tsx";
import { Input } from "../components/ui/input.tsx";
import { parseQuery, runQuery } from "@sluurp-plugins/blocks/client/chart-query.ts";
import { ORDERS } from "../components/northwind.ts";

const TRY = ["sum total by category sorted", "count by month of date and by shipped", "percent by country", "mean total by shipper"];

function Drawn({ text }: { text: string }) {
  let out: unknown;
  try {
    out = runQuery(parseQuery(text), ORDERS, new Map(), 9);
  } catch (e) {
    return <p className="mt-4 text-sm text-destructive">{(e as Error).message}</p>;
  }
  if (!Array.isArray(out)) return <p className="mt-4 text-3xl font-semibold">{typeof out === "number" ? out : "—"}</p>;
  const series = [...new Set(out.flatMap((d: Record<string, unknown>) => Object.keys(d).filter((k) => k !== "label")))];
  return (
    <div className="mt-4">
      <Chart data={out} x="label" stacked={series.length > 1} config={Object.fromEntries(series.map((s) => [s, { label: s }]))} height={200} />
    </div>
  );
}

export default function ChartPlayground() {
  const [text, setText] = useState(TRY[0]!);
  return (
    <div className="not-prose my-6 rounded-xl border p-4">
      <Input value={text} onChange={(e) => setText(e.target.value)} aria-label="Chart query" />
      <div className="mt-2 flex flex-wrap gap-1.5">
        {TRY.map((t) => (
          <button key={t} type="button" className="rounded-full border px-2.5 py-0.5 text-xs text-muted-foreground hover:text-foreground" onClick={() => setText(t)}>
            {t}
          </button>
        ))}
      </div>
      <Drawn text={text} />
    </div>
  );
}
