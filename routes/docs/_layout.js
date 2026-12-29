/**
 * Around every page in /docs: a sidebar made from the Markdown pages beside this file (each one's `section` and
 * `order` from its frontmatter), grouped in reading order, each group led by its icon; the page in one column,
 * with where it is above its title and a button that copies it as Markdown; the next page at its foot. A new page
 * is a new file; nothing here changes.
 */

/** The groups, in reading order, each with its icon (Lucide's, drawn as paths). */
const SECTIONS = [
  ["About", '<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'],
  ["Get started", '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>'],
  ["Learn", '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>'],
  ["Data", '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>'],
  ["Realtime", '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>'],
  ["API & clients", '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>'],
  ["Server", '<rect width="20" height="8" x="2" y="2" rx="2"/><rect width="20" height="8" x="2" y="14" rx="2"/><path d="M6 6h.01"/><path d="M6 18h.01"/>'],
  ["AI", '<path d="M12 8V4H8"/><rect width="16" height="12" x="4" y="8" rx="2"/><path d="M2 14h2"/><path d="M20 14h2"/><path d="M15 13v2"/><path d="M9 13v2"/>'],
  ["Frontend", '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/>'],
  ["Plugins", '<path d="M12 22v-5"/><path d="M9 8V2"/><path d="M15 8V2"/><path d="M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z"/>'],
  ["Deploy & operate", '<path d="M4 14a1 1 0 0 1-.78-1.63l9.9-10.2a.5.5 0 0 1 .86.46l-1.92 6.02A1 1 0 0 0 13 10h7a1 1 0 0 1 .78 1.63l-9.9 10.2a.5.5 0 0 1-.86-.46l1.92-6.02A1 1 0 0 0 11 14z"/>'],
  ["Testing", '<path d="M21.801 10A10 10 0 1 1 17 3.335"/><path d="m9 11 3 3L22 4"/>'],
];

const icon = (paths, size = 15) => `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

export function render(state, html) {
  const pages = (state.pages ?? []).map((p) => (p.url === "/docs" ? { ...p, title: "Welcome to Sluurp" } : p));
  const known = SECTIONS.map(([name]) => name);
  const sections = [...SECTIONS, ...[...new Set(pages.map((p) => p.section ?? "More"))].filter((n) => !known.includes(n)).map((n) => [n, ""])]
    .map(([name, paths]) => ({ name, paths, pages: pages.filter((p) => (p.section ?? "More") === name).sort((a, b) => (Number(a.order) || 99) - (Number(b.order) || 99)) }))
    .filter((s) => s.pages.length);
  const ordered = sections.flatMap((s) => s.pages);
  const at = ordered.findIndex((p) => p.url === state.url);
  const here = ordered[at];
  const before = at > 0 ? ordered[at - 1] : null;
  const next = at >= 0 ? ordered[at + 1] : ordered[0];
  // Search across every page (islands/docs-search.tsx): a button drawn here, the palette on Ctrl/⌘+K.
  const search = html`<sluurp-island src="docs-search" class="block">
    <button type="button" class="docs-search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>
      <span>Search docs…</span>
      <kbd>Ctrl K</kbd>
    </button>
  </sluurp-island>`;
  const sidebar = html`<nav class="docs-nav" aria-label="Docs"><div class="docs-search-bar">${search}</div><div class="docs-nav-list">${sections.map((s) => html`
    <div class="docs-group">
      <p class="docs-group-name">${s.paths ? html.raw(icon(s.paths)) : ""}${s.name}</p>
      <ul>${s.pages.map((p) => html`
        <li><a href="${p.url}" class="${`doc-link ${p.url === state.url ? "doc-link-on" : ""}`}"${p.url === state.url ? html` aria-current="page"` : ""}>${p.title}</a></li>`)}
      </ul>
    </div>`)}
  </div></nav>`;
  // On this page: its sections, from the headings it has, beside it on wide screens; the one being read is marked
  // as the page scrolls (the site's script).
  // The page's HTML, however the layout is handed it: a string, the core's raw ({ __raw }), or Bun's html`` (.html).
  const source = typeof state.content === "string" ? state.content : String(state.content?.__raw ?? state.content?.html ?? "");
  const headings = [...String(source).matchAll(/<h2[^>]*\sid="([^"]+)"[^>]*>([\s\S]*?)<\/h2>/g)]
    .map(([, id, inner]) => ({ id, text: inner.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim() }))
    .filter((h) => h.text);
  const toc = headings.length >= 2 ? html`<aside class="doc-toc" aria-label="On this page"><div>
      <p>On this page</p>
      <ul>${headings.map((h) => html`<li><a href="${"#" + h.id}" data-toc="${h.id}">${h.text}</a></li>`)}</ul>
    </div></aside>` : "";
  const markdown = `${state.url.replace(/\/$/, "")}.md`;
  // An island (islands/docs-shell.tsx) that makes the sidebar foldable; everything in it is drawn here, on the server.
  return html`<sluurp-island src="docs-shell" class="docs">
  <aside class="docs-side">
    <div class="docs-side-box">${sidebar}</div>
    <details class="docs-side-fold twistie">
      <summary>Contents</summary>
      <div>${sidebar}</div>
    </details>
  </aside>
  <div class="doc-column min-w-0">
    <div class="doc-main">
    <article class="prose doc-article" data-page="${state.url}">
      <div class="doc-top">
        <p class="doc-crumbs"><a href="/docs">Docs</a>${here?.section ? html`<span aria-hidden="true">›</span><span>${here.section}</span>` : ""}</p>
        <button type="button" class="doc-copy" data-markdown="${markdown}">
          ${html.raw(icon('<rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>', 14))}
          <span>Copy page</span>
        </button>
      </div>
      ${state.content}
      <p class="doc-foot"><a href="${markdown}">View as Markdown</a></p>
    </article>
    ${toc}
    </div>
    ${before || next ? html`<nav class="doc-pager" aria-label="Previous and next">
      ${before ? html`<a href="${before.url}"><small>Previous</small><span>${before.title}</span></a>` : html`<span></span>`}
      ${next ? html`<a href="${next.url}" class="doc-pager-next"><small>Next</small><span>${next.title}</span></a>` : html`<span></span>`}
    </nav>` : ""}
  </div>
</sluurp-island>`;
}
