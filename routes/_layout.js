/**
 * The document every page of the site is wrapped in: the header, the page,
 * the footer. The site is a Sluurp app itself — `.tsx` routes rendered on
 * the server, islands where something moves — so it shows what it documents.
 */

export function render(state, html) {
  const title = state.data?.title ? `${state.data.title} · Sluurp` : "Sluurp · Backend and app server in one binary";
  // The section this page is in, for its link in the header.
  const on = (prefix) => state.url === prefix || String(state.url ?? "").startsWith(`${prefix}/`);
  const description = state.data?.description ?? "SQLite database, authentication, server-rendered pages, realtime sync, and AI agents in one binary.";
  return html`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="fb:app_id" content="1093568550237539">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Sluurp">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${"https://sluurp.org" + (state.url ?? "/")}">
<meta property="og:image" content="https://sluurp.org/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Sluurp: web apps, made easy.">
<meta name="twitter:card" content="summary_large_image">
<script>
  // Light or dark as the reader chose it (the header's button), else as the system says: before
  // the first paint, so a dark page never flashes light. And the button, for every page.
  try { const t = localStorage.getItem("sluurp.site.theme"); if (t) document.documentElement.dataset.theme = t; } catch {}
  document.addEventListener("click", (e) => {
    if (!e.target.closest?.(".theme-toggle")) return;
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    // No transitions while the colours change: the page switches, it does not fade.
    const hold = document.createElement("style");
    hold.textContent = "*,*::before,*::after{transition:none!important}";
    document.head.append(hold);
    root.dataset.theme = dark ? "light" : "dark";
    void getComputedStyle(root).color;
    requestAnimationFrame(() => requestAnimationFrame(() => hold.remove()));
    try { localStorage.setItem("sluurp.site.theme", root.dataset.theme); } catch {}
    frames();
  });
  // The examples shown in frames (same site) take the page's light or dark, as it changes.
  const frames = (only) => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    for (const f of only ? [only] : document.querySelectorAll("iframe")) {
      try {
        const doc = f.contentDocument?.documentElement;
        if (!doc) continue;
        doc.classList.toggle("dark", dark);
        doc.style.colorScheme = dark ? "dark" : "light";
      } catch {}
    }
  };
  document.addEventListener("load", (e) => e.target.tagName === "IFRAME" && frames(e.target), true);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => frames());
  // A docs page's "On this page": the section being read marked, on every page the site moves to.
  const markToc = () => {
    const links = [...document.querySelectorAll(".doc-toc a[data-toc]")];
    let on = null;
    for (const a of links) {
      const t = document.getElementById(a.dataset.toc);
      if (t && (!on || t.getBoundingClientRect().top < 120)) on = a;
    }
    for (const a of links) a.toggleAttribute("aria-current", a === on);
  };
  // The content scrolls, not the window: scroll events do not bubble, so caught on the way down.
  document.addEventListener("scroll", markToc, { passive: true, capture: true });
  // A copy button on every code block, shown under the pointer. A shell prompt ($ or >) isn't copied.
  const COPY = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>';
  const DONE = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>';
  const addCopy = () => {
    // Left the docs: the next way in opens their contents again (islands/docs-shell.tsx).
    if (!location.pathname.startsWith("/docs")) try { sessionStorage.removeItem("docs.inside"); } catch {}
    for (const pre of document.querySelectorAll("pre.code:not([data-copy])")) {
      pre.setAttribute("data-copy", "");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "code-copy";
      button.setAttribute("aria-label", "Copy code");
      button.innerHTML = COPY;
      button.onclick = async () => {
        const text = pre.innerText.split("\\n").map((l) => l.replace(/^\\s*[$>] /, "")).join("\\n").trimEnd();
        try { await navigator.clipboard.writeText(text); } catch { return; }
        button.innerHTML = DONE;
        button.setAttribute("aria-label", "Copied");
        setTimeout(() => { button.innerHTML = COPY; button.setAttribute("aria-label", "Copy code"); }, 1500);
      };
      const box = document.createElement("div");
      box.className = "code-copy-box";
      pre.replaceWith(box);
      box.append(pre, button);
    }
  };
  addCopy();
  // A docs page's "Copy page": its Markdown, as the page is written, to paste into a chat or a note.
  document.addEventListener("click", async (e) => {
    const button = e.target.closest?.(".doc-copy");
    if (!button) return;
    try {
      const text = await (await fetch(button.dataset.markdown)).text();
      await navigator.clipboard.writeText(text);
    } catch { return; }
    const label = button.querySelector("span");
    button.setAttribute("data-done", "");
    if (label) label.textContent = "Copied";
    setTimeout(() => { button.removeAttribute("data-done"); if (label) label.textContent = "Copy page"; }, 1500);
  });
  new MutationObserver(addCopy).observe(document.documentElement, { childList: true, subtree: true });
  new MutationObserver(markToc).observe(document.documentElement, { childList: true, subtree: true });
</script>
<link rel="preload" href="/fonts/noto-sans/noto-sans-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/noto-sans/noto-sans-latin-600-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/noto-sans/noto-sans-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/archivo/archivo-latin-800-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/_/tw.css">
<link rel="stylesheet" href="/_/theme.css">
<link rel="stylesheet" href="/fonts/noto-sans.css">
<link rel="stylesheet" href="/fonts/archivo.css">
<link rel="stylesheet" href="/site.css">
<link rel="icon" href="/logo.svg" type="image/svg+xml">
<link rel="alternate" type="text/plain" href="/llms.txt" title="llms.txt">
<link rel="alternate" type="text/plain" href="/llms-full.txt" title="llms-full.txt">
</head>
<body sluurp-nav class="site-body bg-background text-foreground antialiased">
  <header class="site-header" sluurp-partial="header">
    <nav class="frame site-nav">
      <span class="${on("/docs") ? "site-start site-start-docs" : "site-start"}">
      <a href="/" class="site-brand">
        <svg class="logo" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg> Sluurp
      </a>
      ${on("/docs") ? html`<button type="button" class="docs-toggle" aria-label="Hide sidebar" aria-expanded="true" aria-controls="docs-side"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/></svg></button>` : ""}
      </span>
      <a href="/docs" class="${`site-link ${on("/docs") ? "site-link-on" : ""}`}" data-label="Docs">Docs</a>
      <a href="/examples" class="${`site-link site-link-wide ${on("/examples") ? "site-link-on" : ""}`}" data-label="Examples">Examples</a>
      <a href="/plugins" class="${`site-link ${on("/plugins") ? "site-link-on" : ""}`}" data-label="Plugins">Plugins</a>
      <a href="/showcase" class="${`site-link site-link-wide ${on("/showcase") ? "site-link-on" : ""}`}" data-label="Showcase">Showcase</a>
      <a href="${on("/examples") ? "https://github.com/SluurpHQ/examples" : "https://github.com/SluurpHQ/sluurp"}" class="site-icon site-end" aria-label="Source code on GitHub" data-tip="Code on GitHub"><svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.28 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z"/></svg></a>
      <button type="button" class="theme-toggle site-icon" aria-label="Toggle color theme">
        <svg class="theme-sun" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2m-7.07-2.93 1.41-1.41m11.32-11.32 1.41-1.41M2 12h2m16 0h2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41"/></svg>
        <svg class="theme-moon" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>
      </button>
    </nav>
  </header>
  <div class="site-scroll" sluurp-scroll>
  <div sluurp-partial="content">${state.content}</div>
  <footer class="site-foot">
    <div class="frame site-foot-grid">
      <div class="site-foot-brand">
        <a href="/" class="site-brand"><svg class="logo" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg> Sluurp</a>
        <p>Open source backend and app server in one binary, MIT licensed.</p>
        <a href="/" class="powered" aria-label="Powered by Sluurp: this site runs on Sluurp"><span>powered by</span><span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg>Sluurp</span></a>
      </div>
      <nav class="site-foot-col" aria-label="Product">
        <h2>Product</h2>
        <a href="/docs/getting-started">Get started</a>
        <a href="/examples">Examples</a>
        <a href="/showcase">Showcase</a>
        <a href="/plugins">Plugins</a>
        <a href="/docs/whats-new">What's new</a>
      </nav>
      <nav class="site-foot-col" aria-label="Docs">
        <h2>Docs</h2>
        <a href="/docs/components">Components</a>
        <a href="/docs/server-functions">Server functions</a>
        <a href="/docs/sync">Sync</a>
        <a href="/docs/swarms">Swarms</a>
      </nav>
      <nav class="site-foot-col" aria-label="Project and help">
        <h2>Project</h2>
        <a href="https://github.com/SluurpHQ/sluurp">GitHub</a>
        <a href="/license">License</a>
        <a href="https://github.com/SluurpHQ/sluurp/issues/new?template=bug.yml">Report a bug</a>
        <a href="https://github.com/SluurpHQ/sluurp/issues/new?template=idea.yml">Suggest a feature</a>
      </nav>
    </div>
  </footer>
  </div>
  <button type="button" class="to-top" aria-label="Back to top" onclick="document.querySelector('.site-scroll').scrollTo({ top: 0, behavior: 'smooth' })">
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
  </button>
  <script>
    // Shown once the page has scrolled a screen down.
    document.querySelector(".site-scroll").addEventListener("scroll", (e) => {
      document.querySelector(".to-top").toggleAttribute("data-on", e.target.scrollTop > innerHeight);
    }, { passive: true });
  </script>
</body>
</html>`;
}
