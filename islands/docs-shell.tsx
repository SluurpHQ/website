// The docs' sidebar, collapsible: the header's button folds it away, and
// whether it is folded is kept in the browser for the next page.

const KEY = "sluurp.docs.sidebar";
const width = 272;

const PANEL_LEFT = `<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M9 3v18"/>`;

function kept(): boolean {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}").folded === true;
  } catch {
    return false;
  }
}

export default function DocsShell(_props: unknown, shell: HTMLElement) {
  const side = shell.querySelector<HTMLElement>(".docs-side");
  if (!side) return;
  let folded = kept();
  // Coming into the docs from elsewhere (Read the docs, Get started): the contents open, whatever was folded last time.
  try {
    if (!sessionStorage.getItem("docs.inside")) folded = false;
    sessionStorage.setItem("docs.inside", "1");
  } catch {
    /* not kept: as last time */
  }
  const save = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ folded }));
    } catch {
      /* not kept: this page still works */
    }
  };
  const apply = () => {
    shell.style.setProperty("--docs-side", folded ? "0px" : `${width / 16}rem`);
    // The header too, whose links line up with the page's title.
    document.documentElement.style.setProperty("--docs-side", folded ? "0px" : `${width / 16}rem`);
    shell.toggleAttribute("data-folded", folded);
    toggle.setAttribute("aria-expanded", String(!folded));
    toggle.setAttribute("aria-label", folded ? "Show sidebar" : "Hide sidebar");
  };

  // The header's button (see the site's layout), to fold and unfold.
  const toggle = document.querySelector<HTMLButtonElement>(".site-header .docs-toggle") ?? document.createElement("button");
  // Assigned, not added: the header stays as pages change around it, and
  // each docs page wakes this island again.
  toggle.onclick = () => {
    folded = !folded;
    apply();
    save();
  };

  side.id = "docs-side";
  apply();

  // Where the contents were scrolled to, kept for the next page: the sidebar is drawn anew with each
  // page (an island inside the page's partial), and should not jump back to the top on every click.
  const list = side.querySelector<HTMLElement>(".docs-side-box .docs-nav-list");
  if (list) {
    try {
      const at = Number(sessionStorage.getItem(`${KEY}.scroll`));
      if (at) list.scrollTop = at;
    } catch {
      /* not kept: it starts at the top */
    }
    list.addEventListener("scroll", () => {
      try {
        sessionStorage.setItem(`${KEY}.scroll`, String(list.scrollTop));
      } catch {
        /* not kept */
      }
    }, { passive: true });
    // The page's own link in view, when a jump from elsewhere left it out of sight.
    const current = list.querySelector<HTMLElement>("[aria-current='page']");
    if (current) {
      const r = current.getBoundingClientRect(), box = list.getBoundingClientRect();
      if (r.top < box.top || r.bottom > box.bottom) current.scrollIntoView({ block: "center" });
    }
  }
}
