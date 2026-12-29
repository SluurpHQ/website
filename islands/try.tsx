// A docs example you can run and edit, as a Markdown fence marked `try` writes it:
//
//     ```tsx try
//     export default function App() { return <h1>Hello</h1>; }
//     ```
//
// The code on top, editable, and its result under it, drawn again a moment after each change, in this page's React
// and theme. It's compiled here, in the browser, as it's typed (Sucrase): no wait. Its imports are the modules this
// island already has (React, the site's components), so an example reaches nothing else, and code from a link never runs.
import * as React from "react";
import { useEffect, useRef, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import * as jsxRuntime from "react/jsx-runtime";
import * as jsxDevRuntime from "react/jsx-dev-runtime";
import { RotateCcwIcon } from "lucide-react";
import { transform } from "sucrase";
import * as cnModule from "cn";
import { CodeView } from "../components/sluurp/code-view.tsx";
import * as badge from "../components/ui/badge.tsx";
import * as button from "../components/ui/button.tsx";
import * as card from "../components/ui/card.tsx";
import * as checkbox from "../components/ui/checkbox.tsx";
import * as input from "../components/ui/input.tsx";
import * as label from "../components/ui/label.tsx";
import * as progress from "../components/ui/progress.tsx";
import * as radioGroup from "../components/ui/radio-group.tsx";
import * as select from "../components/ui/select.tsx";
import * as slider from "../components/ui/slider.tsx";
import * as switchUi from "../components/ui/switch.tsx";
import * as tabs from "../components/ui/tabs.tsx";
import * as textarea from "../components/ui/textarea.tsx";
import * as toggleGroup from "../components/ui/toggle-group.tsx";
import * as chartBasic from "../components/sluurp/chart-basic.tsx";
import * as datePicker from "../components/sluurp/date-picker.tsx";

/** What an example may import, by the names it writes. */
const MODULES: Record<string, unknown> = {
  react: React,
  "react/jsx-runtime": jsxRuntime,
  "react/jsx-dev-runtime": jsxDevRuntime,
  cn: cnModule,
  "@/components/ui/badge": badge,
  "@/components/ui/button": button,
  "@/components/ui/card": card,
  "@/components/ui/checkbox": checkbox,
  "@/components/ui/input": input,
  "@/components/ui/label": label,
  "@/components/ui/progress": progress,
  "@/components/ui/radio-group": radioGroup,
  "@/components/ui/select": select,
  "@/components/ui/slider": slider,
  "@/components/ui/switch": switchUi,
  "@/components/ui/tabs": tabs,
  "@/components/ui/textarea": textarea,
  "@/components/ui/toggle-group": toggleGroup,
  "@/components/sluurp/chart-basic": chartBasic,
  "@/components/sluurp/date-picker": datePicker,
};

/** The example compiled (TypeScript, JSX, its imports as require), and run: its default export handed back. */
function run(code: string): unknown {
  const js = transform(code, { transforms: ["typescript", "jsx", "imports"], jsxRuntime: "automatic", production: true }).code;
  const exports: { default?: unknown } = {};
  new Function("require", "exports", js)(need, exports);
  return exports.default;
}

/**
 * The classes an example uses that the page's stylesheet has not got (typed in, say), asked of the server as they come
 * (/_/tw-classes.css) and added once: Tailwind for the example as for the page.
 */
const asked = new Set<string>();
const styled = (el: HTMLElement) => {
  const fresh = [...new Set([...el.querySelectorAll("[class]")].flatMap((n) => (n.getAttribute("class") ?? "").split(/s+/)))].filter((c) => c && !asked.has(c));
  if (!fresh.length) return;
  for (const c of fresh) asked.add(c);
  for (let i = 0; i < fresh.length; i += 64) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `/_/tw-classes.css?c=${encodeURIComponent(fresh.slice(i, i + 64).join(" "))}`;
    document.head.append(link);
  }
};

const need = (name: string) => {
  if (!(name in MODULES)) throw new Error(`"${name}" is not available to import in live examples.`);
  return MODULES[name];
};

/** What a drawn example throws, said under it rather than taking the page down. */
class Caught extends React.Component<{ onError: (e: string) => void; children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(e: unknown) {
    this.props.onError(String((e as Error)?.message ?? e));
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

const BAR = "flex h-7 items-center justify-between gap-2 border-b px-3 text-sm font-semibold text-white";
const BAR_STYLE = { background: "linear-gradient(180deg, #63636e, #71717a)" };

export default function Try({ code: start = "" }: { code?: string }) {
  const [code, setCode] = useState(start);
  const [error, setError] = useState("");
  // How tall the code is: dragged at the edge under it (unset: as tall as it needs, up to 28rem).
  const [tall, setTall] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const root = useRef<Root | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  const runs = useRef(0);

  // Each change drawn at once: compiled here, no server asked. A version that doesn't compile yet (half typed) leaves
  // the last good result where it is, and says why under it.
  useEffect(() => {
    try {
      const App = run(code);
      if (typeof App !== "function") return setError("The example must export a default component function.");
      setError("");
      root.current ??= createRoot(host.current!);
      root.current.render(
        <Caught key={++runs.current} onError={setError}>
          {React.createElement(App as React.FC)}
        </Caught>,
      );

    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    }
  }, [code]);

  // Its classes styled as they appear: drawn, or changed by what is done in it.
  useEffect(() => {
    const el = host.current!;
    const watch = new MutationObserver(() => styled(el));
    watch.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    // The inner root goes after this commit: unmounting it inside one throws in removeChild.
    return () => {
      watch.disconnect();
      const r = root.current;
      root.current = null;
      if (r) queueMicrotask(() => r.unmount());
    };
  }, []);

  // The edge under the code, dragged: more or less of it shown; a double-click, as tall as it needs.
  const drag = (e: React.PointerEvent<HTMLDivElement>) => {
    const from = pane.current?.getBoundingClientRect().height ?? 200;
    const y0 = e.clientY;
    const move = (m: PointerEvent) => setTall(Math.round(Math.min(720, Math.max(96, from + m.clientY - y0))));
    const up = () => (removeEventListener("pointermove", move), removeEventListener("pointerup", up));
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  };

  return (
    <div className="not-prose my-4">
      <div className="flex min-w-0 flex-col overflow-hidden rounded-lg">
        <div className={BAR} style={BAR_STYLE}>
          <span>Code</span>
          {code !== start && (
            <button type="button" aria-label="Reset code" className="-mr-2 grid size-6 place-items-center rounded-md hover:bg-white/15" onClick={() => setCode(start)}>
              <RotateCcwIcon className="size-3.5" aria-hidden />
            </button>
          )}
        </div>
        <div ref={pane} style={tall ? { height: tall } : { maxHeight: "28rem" }} className="flex min-h-0 flex-col overflow-auto">
          <CodeView code={code} editable numbers onChange={setCode} aria-label="Example code" className="min-h-0 flex-1 bg-zinc-50 text-[0.75rem] dark:bg-zinc-900" />
        </div>
        <div role="separator" aria-orientation="horizontal" aria-label="Resize code editor" onPointerDown={drag} onDoubleClick={() => setTall(null)} className="h-1.5 cursor-row-resize bg-zinc-200 hover:bg-zinc-300 dark:bg-zinc-800 dark:hover:bg-zinc-700" />
        <div className={BAR} style={BAR_STYLE}>Result</div>
        <div className="bg-gradient-to-b from-zinc-100 to-transparent p-4 dark:from-zinc-900">
          <div ref={host} />
        </div>
        {error && <pre role="alert" className="m-0 whitespace-pre-wrap border-t bg-destructive/5 p-3 font-mono text-xs text-destructive">{error}</pre>}
      </div>
    </div>
  );
}
