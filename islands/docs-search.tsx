// Search across every docs page, from the sidebar's button or Ctrl/⌘+K.
// The index is /llms-full.txt — every page's Markdown in one file, which
// the site already makes — fetched the first time the palette opens, so a
// page costs nothing until somebody searches. It works on a static export
// too, where there is no server to ask.
import { createRoot } from "react-dom/client";
import { ChevronRightIcon } from "lucide-react";
import { signal } from "@sluurp/twist/signals";
import { useSignal } from "@sluurp/react";
import { Command, CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

type Section = { url: string; page: string; heading: string; text: string };

/** The id a heading gets on its page (as `markdown_pages::slug` makes it). */
function slug(text: string): string {
  let out = "";
  for (const c of text.toLowerCase()) {
    if (/[\p{L}\p{N}]/u.test(c)) out += c;
    else if (out && !out.endsWith("-")) out += "-";
  }
  return out.replace(/-+$/, "");
}

/** Markdown as words: no markup, tags, fences' punctuation. */
const plain = (md: string) =>
  md
    .replace(/<[^>]+>/g, " ")
    .replace(/[`*_#>|]/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();

/** Every page, cut at its headings: one entry per section. */
function sectionsOf(full: string): Section[] {
  const out: Section[] = [];
  for (const block of full.split(/<page url="/).slice(1)) {
    const url = block.slice(0, block.indexOf('"'));
    const body = block.slice(block.indexOf(">") + 1).replace(/<\/page>[\s\S]*$/, "");
    // CRLF too: a page saved on Windows keeps its \r, which `.` in a pattern does not match.
    const lines = body.split(/\r?\n/);
    let page = "";
    let heading = "";
    let text: string[] = [];
    let fenced = false;
    const flush = () => {
      if (page) out.push({ url: heading && heading !== page ? `${url}#${slug(heading)}` : url, page, heading: heading === page ? "" : heading, text: plain(text.join(" ")) });
      text = [];
    };
    for (const line of lines) {
      if (line.startsWith("```")) fenced = !fenced;
      const h = !fenced && line.match(/^(#{1,3})\s+(.*)$/);
      if (h) {
        flush();
        heading = plain(h[2]);
        if (h[1] === "#") page = heading;
      } else {
        text.push(line);
      }
    }
    flush();
  }
  return out;
}

/** Sections holding every word typed: titles first, then headings, then text. */
function search(sections: Section[], query: string): Section[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return sections.filter((s) => !s.heading);
  const scored: { s: Section; score: number }[] = [];
  for (const s of sections) {
    const title = s.page.toLowerCase();
    const heading = s.heading.toLowerCase();
    const text = s.text.toLowerCase();
    if (!words.every((w) => title.includes(w) || heading.includes(w) || text.includes(w))) continue;
    let score = 0;
    for (const w of words) score += heading.includes(w) ? 3 : title.includes(w) ? 2 : 1;
    if (!s.heading) score += 0.5;
    scored.push({ s, score });
  }
  return scored.sort((a, b) => b.score - a.score).slice(0, 30).map((x) => x.s);
}

/** A few words around the first match, for the row under its title. */
function snippet(text: string, query: string): string {
  const first = query.toLowerCase().split(/\s+/).find(Boolean);
  const at = first ? text.toLowerCase().indexOf(first) : -1;
  if (at < 0) return text.slice(0, 90);
  const from = Math.max(0, at - 30);
  return `${from ? "…" : ""}${text.slice(from, from + 110)}…`;
}

/** One palette for the page: the sidebar is drawn twice (wide and narrow screens), each with this button. */
let shared: { open: () => void; prefetch: () => void } | null = null;

export default function DocsSearch(_props: unknown, island?: HTMLElement) {
  if (typeof document === "undefined") return;
  const button = island?.querySelector<HTMLButtonElement>("button");
  const kbd = button?.querySelector("kbd");
  if (kbd && /Mac|iPhone|iPad/.test(navigator.platform)) kbd.textContent = "⌘+K";
  shared ??= make();
  if (button) {
    button.onclick = () => shared?.open();
    // Fetched on the way to a click, so the palette opens with everything in it.
    button.onpointerenter = button.onfocus = () => shared?.prefetch();
  }
}

/** Each page's group, as the sidebar labels it (the first group has no label: "Start"). */
function groups(): Map<string, string> {
  const map = new Map<string, string>();
  for (const box of document.querySelectorAll<HTMLElement>(".docs-side .docs-nav-list > div")) {
    const name = box.querySelector("p")?.textContent?.trim() || "Start";
    for (const a of box.querySelectorAll<HTMLAnchorElement>("a.doc-link")) {
      const url = a.getAttribute("href");
      if (url && !map.has(url)) map.set(url, name);
    }
  }
  return map;
}

/** The pages as the sidebar lists them: what the palette shows and searches until the full text is in. */
function titles(): Section[] {
  const seen = new Set<string>();
  return [...document.querySelectorAll<HTMLAnchorElement>(".docs-side nav a.doc-link")]
    .map((a) => ({ url: a.getAttribute("href") ?? "", page: a.textContent?.trim() ?? "", heading: "", text: "" }))
    .filter((s) => s.url && !seen.has(s.url) && seen.add(s.url));
}

function make() {
  const sections = signal<Section[] | null>(null);
  const query = signal("");
  const open = signal(false);
  let loading: Promise<void> | null = null;
  const load = () =>
    (loading ??= fetch("/llms-full.txt")
      .then((r) => r.text())
      .then((t) => sections.set(sectionsOf(t)))
      .catch(() => sections.set([])));

  /** Rows under their group's label: groups in the order their best row comes, rows in rank within each. */
  const listed = (all: Section[], q: string) => {
    const group = groups();
    const byGroup = new Map<string, Section[]>();
    for (const s of search(all, q)) {
      const name = group.get(s.url.split("#")[0]) ?? "More";
      byGroup.set(name, [...(byGroup.get(name) ?? []), s]);
    }
    // Nothing typed: the groups in the sidebar's order.
    const order = [...new Set(group.values())];
    return q.trim() ? [...byGroup] : [...byGroup].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  };

  function Palette() {
    const [isOpen, setOpen] = useSignal(open);
    const [q, setQ] = useSignal(query);
    const [all] = useSignal(sections);
    // Numbered down the list as shown, across the groups.
    let n = 0;
    return (
      <CommandDialog open={isOpen} onOpenChange={setOpen} title="Search documentation" description="Search across all documentation pages" className="docs-palette">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Search docs…" value={q} onValueChange={setQ} />
          <CommandList>
            <CommandEmpty>No results found.</CommandEmpty>
            {listed(all ?? titles(), q).map(([name, rows]) => (
              <CommandGroup key={name} heading={name}>
                {rows.map((s) => {
                  n++;
                  return (
                    <CommandItem key={s.url} value={s.url} onSelect={() => (location.href = s.url)}>
                      <span className="flex min-w-0 flex-col">
                        <span className="flex min-w-0 items-center gap-1">
                          <span className="w-6 shrink-0 tabular-nums text-muted-foreground">{n}.</span>
                          <span className={s.heading ? "shrink-0 text-muted-foreground" : "truncate"}>{s.page}</span>
                          {s.heading ? (
                            <>
                              <ChevronRightIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                              <span className="truncate">{s.heading}</span>
                            </>
                          ) : null}
                        </span>
                        {q.trim() ? <span className="truncate pl-7 text-xs text-muted-foreground">{snippet(s.text, q)}</span> : null}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </CommandDialog>
    );
  }

  // Opened by Ctrl/⌘+K or the sidebar's button; the index is fetched on the first.
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      load();
      open.set(!open());
    }
  });
  const host = document.createElement("div");
  document.body.append(host);
  createRoot(host).render(<Palette />);
  // Once the page has settled: a later visit asks again, and the server answers "not modified".
  (globalThis.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 2000)))(() => load());
  return {
    prefetch: load,
    open: () => {
      load();
      open.set(true);
    },
  };
}
