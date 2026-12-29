// The landing page: rendered on the server by React; the install line and the swarm diagram hydrate in the browser.
import { Code } from "../components/code.tsx";
import Install from "../islands/install.tsx";
import SwarmStack from "../islands/swarm-stack.tsx";
import { AppWindowIcon, ArrowRightIcon, BotIcon, BoxIcon, DatabaseIcon, FolderIcon, RefreshCcwIcon, RotateCcwClockIcon, ServerIcon, ShieldCheckIcon, SquareFunctionIcon, ZapIcon } from "lucide-react";

/** Lucide's icons, by the names the page uses. */
const ICONS = {
  app: AppWindowIcon,
  fn: SquareFunctionIcon,
  folder: FolderIcon,
  database: DatabaseIcon,
  box: BoxIcon,
  shield: ShieldCheckIcon,
  server: ServerIcon,
  zap: ZapIcon,
  history: RotateCcwClockIcon,
  sync: RefreshCcwIcon,
  bot: BotIcon,
};

function Icon({ name, className = "feature-icon" }: { name: keyof typeof ICONS; className?: string }) {
  const Drawn = ICONS[name];
  return <Drawn className={className} strokeWidth={1.8} aria-hidden />;
}

const FEATURES: { icon: keyof typeof ICONS; name: string; text: string; href: string; link: string }[] = [
  { icon: "box", name: "Single binary", text: "Database, authentication, file storage, email, background jobs, and an admin UI ship in one executable. Deploy by copying the binary.", href: "/docs/getting-started", link: "Get started" },
  { icon: "shield", name: "Access rules in SQL", text: "Define collection rules once and Sluurp compiles them into every SQL query. There are no manual permission checks to forget.", href: "/docs/rules", link: "Rules" },
  { icon: "server", name: "Server-rendered pages", text: "Render React components and Markdown on the server so pages load fast, and ship client JavaScript only for interactive islands.", href: "/docs/server-components", link: "Server components" },
  { icon: "fn", name: "Direct server functions", text: "Mark a function with \"use server\" and call it directly from your UI—no hand-written endpoints or fetch boilerplate.", href: "/docs/server-functions", link: "Server functions" },
  { icon: "history", name: "Built-in history", text: "Sluurp records every change along with who made it and why, giving you undo, audit logs, and historical queries out of the box.", href: "/docs/history", link: "History" },
  { icon: "sync", name: "Realtime sync", text: "Keep lists in sync across open clients over one WebSocket, with optimistic updates, optional local caching, and live cursors.", href: "/docs/sync", link: "Sync" },
  { icon: "bot", name: "Reactive agents", text: "Drop a TypeScript file in agents/ to respond whenever your data changes—send emails, run workflows, or call an AI model.", href: "/docs/agents", link: "Agents" },
  { icon: "zap", name: "Instant hot reload", text: "See edits as soon as you save, with zero build configuration. Add browser packages from npm with a single command.", href: "/docs/hot-reload", link: "Hot reload" },
];

/** Built-in capabilities grouped by area, linking to their docs pages. */
const AREAS: { name: string; items: [string, string][] }[] = [
  { name: "Data", items: [["Collections", "/docs/collections"], ["Rules", "/docs/rules"], ["Authentication", "/docs/auth"], ["Files", "/docs/files"], ["Migrations", "/docs/migrations"], ["History", "/docs/history"], ["Search", "/docs/search"], ["Encryption", "/docs/encryption"]] },
  { name: "Realtime", items: [["Realtime", "/docs/realtime"], ["Sync", "/docs/sync"], ["Live views", "/docs/live-views"]] },
  { name: "API & clients", items: [["REST", "/docs/api"], ["Browser client", "/docs/client"], ["OpenAPI", "/docs/openapi"], ["Elasticsearch", "/docs/elasticsearch"]] },
  { name: "Server", items: [["Functions", "/docs/server-functions"], ["Components", "/docs/server-components"], ["Hooks", "/docs/hooks-and-events"], ["Jobs", "/docs/jobs"], ["Queues", "/docs/queues-and-workflows"], ["Mail", "/docs/mail"], ["Payments", "/docs/payments"]] },
  { name: "AI", items: [["Agents", "/docs/agents"], ["AI models", "/docs/ai"], ["MCP", "/docs/mcp"]] },
  { name: "Deploy & operate", items: [["Deploying", "/docs/deploying"], ["Swarms", "/docs/swarms"], ["Backups", "/docs/deploying#backups"], ["Security", "/docs/security"], ["Admin UI", "/docs/admin-ui"]] },
];

/** What Sluurp is: your app, on Sluurp, itself on Bun, on SQLite and your files; several servers as a swarm if you like. */
function Stack() {
  const card = (name: unknown, icon: unknown, parts: [string, string][], kind = "") => (
    <div className={`stack-layer ${kind}`}>
      <b className="flex items-center justify-center gap-2">{icon}{name}</b>
      <span className="flex flex-wrap justify-center gap-1.5">{parts.map(([p, href]) => <a key={p} className="stack-chip" href={href}>{p}</a>)}</span>
      {/* What Sluurp runs on: Bun's engine runs your server code, its bundler your pages, its manager your packages. */}
      {kind === "stack-main" && (
        <a className="stack-base" href="/docs/bun">
          <span className="stack-base-name inline-flex items-center gap-1">
            {/* Bun's mark, in one colour (Simple Icons, CC0). */}
            <svg viewBox="0 0 24 24" className="size-3.5" fill="currentColor" aria-hidden="true"><path d="M12 22.596c6.628 0 12-4.338 12-9.688 0-3.318-2.057-6.248-5.219-7.986-1.286-.715-2.297-1.357-3.139-1.89C14.058 2.025 13.08 1.404 12 1.404c-1.097 0-2.334.785-3.966 1.821a49.92 49.92 0 0 1-2.816 1.697C2.057 6.66 0 9.59 0 12.908c0 5.35 5.372 9.687 12 9.687v.001ZM10.599 4.715c.334-.759.503-1.58.498-2.409 0-.145.202-.187.23-.029.658 2.783-.902 4.162-2.057 4.624-.124.048-.199-.121-.103-.209a5.763 5.763 0 0 0 1.432-1.977Zm2.058-.102a5.82 5.82 0 0 0-.782-2.306v-.016c-.069-.123.086-.263.185-.172 1.962 2.111 1.307 4.067.556 5.051-.082.103-.23-.003-.189-.126a5.85 5.85 0 0 0 .23-2.431Zm1.776-.561a5.727 5.727 0 0 0-1.612-1.806v-.014c-.112-.085-.024-.274.114-.218 2.595 1.087 2.774 3.18 2.459 4.407a.116.116 0 0 1-.049.071.11.11 0 0 1-.153-.026.122.122 0 0 1-.022-.083 5.891 5.891 0 0 0-.737-2.331Zm-5.087.561c-.617.546-1.282.76-2.063 1-.117 0-.195-.078-.156-.181 1.752-.909 2.376-1.649 2.999-2.778 0 0 .155-.118.188.085 0 .304-.349 1.329-.968 1.874Zm4.945 11.237a2.957 2.957 0 0 1-.937 1.553c-.346.346-.8.565-1.286.62a2.178 2.178 0 0 1-1.327-.62 2.955 2.955 0 0 1-.925-1.553.244.244 0 0 1 .064-.198.234.234 0 0 1 .193-.069h3.965a.226.226 0 0 1 .19.07c.05.053.073.125.063.197Zm-5.458-2.176a1.862 1.862 0 0 1-2.384-.245 1.98 1.98 0 0 1-.233-2.447c.207-.319.503-.566.848-.713a1.84 1.84 0 0 1 1.092-.11c.366.075.703.261.967.531a1.98 1.98 0 0 1 .408 2.114 1.931 1.931 0 0 1-.698.869v.001Zm8.495.005a1.86 1.86 0 0 1-2.381-.253 1.964 1.964 0 0 1-.547-1.366c0-.384.11-.76.32-1.079.207-.319.503-.567.849-.713a1.844 1.844 0 0 1 1.093-.108c.367.076.704.262.968.534a1.98 1.98 0 0 1 .4 2.117 1.932 1.932 0 0 1-.702.868Z" /></svg>
            on Bun
          </span>
          <span className="stack-base-parts">JavaScript engine · bundler · packages</span>
        </a>
      )}
    </div>
  );
  const layer = (name: unknown, icon: unknown, parts: [string, string][], kind = "") => kind === "" ? card(name, icon, parts) : (
    <div className="stack-copies">
      <span className="stack-copy" aria-hidden="true"><b>{icon}{kind === "stack-main" ? "Follower" : name === "Files" ? "Disk" : "Replica"} 2</b></span>
      <span className="stack-copy" aria-hidden="true"><b>{icon}{kind === "stack-main" ? "Follower" : name === "Files" ? "Disk" : "Replica"} 1</b></span>
      {card(name, icon, parts, kind)}
    </div>
  );
  return (
    <div className="stack" aria-label="Your app, on Sluurp, built on Bun, with SQLite and your files; optionally a swarm of servers">
      {card("Your app", <Icon name="app" className="stack-icon" />, [
        ["routes", "/docs/server-components#routes"],
        ["islands", "/docs/server-components#islands"],
        ["pages", "/docs/pages"],
        ["functions", "/docs/server-functions"],
      ], "stack-app")}
      <span className="stack-link" aria-hidden="true" />
      <div className="stack-nodes" aria-label="Sluurp, on one server or a swarm of several">
        <span className="stack-mode" aria-hidden="true">Swarm Mode</span>
        <div className="stack-node">
      {layer(<span className="stack-role"><span>Sluurp</span><span>Leader</span></span>, <img src="/logo.svg" alt="" className="stack-icon" />, [
        ["REST", "/docs/api"],
        ["rules", "/docs/rules"],
        ["auth", "/docs/auth"],
        ["sync", "/docs/sync"],
        ["history", "/docs/history"],
        ["agents", "/docs/agents"],
        ["hot reload", "/docs/hot-reload"],
        ["admin", "/docs/admin-ui"],
      ], "stack-main")}
      <span className="stack-fork" aria-hidden="true"><span /><span /></span>
      <div className="stack-pair">
        {layer("SQLite", <Icon name="database" className="stack-icon" />, [["one db per project", "/docs/why-sqlite"]], "stack-store")}
        {layer("Files", <Icon name="folder" className="stack-icon" />, [["on disk", "/docs/files"], ["or S3", "/docs/files"]], "stack-store")}
      </div>
        </div>
      </div>
      <SwarmStack />
    </div>
  );
}

function More({ href, children }: { href: string; children: string }) {
  return <a href={href} className="more">{children}<ArrowRightIcon className="size-3.5" strokeWidth={2.4} aria-hidden /></a>;
}

export default function Landing() {
  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-text">
          <a href="/docs/whats-new" className="news"><span>New</span>Swarms now replicate SQLite pages with end-to-end verification</a>
          <h1>Sluurp is a <em>complete backend</em> &amp; app server in one binary.</h1>
          <p className="hero-lead">
            Get a SQLite database, authentication, file storage, realtime sync, background jobs, AI agents, and an admin UI out of the box.
            Build your pages and server logic alongside it, or connect it to an existing frontend.
          </p>
          <p className="hero-label">Install Sluurp v0.3</p>
          <Install />
          <More href="/docs/getting-started">Follow the quickstart</More>
        </div>
        <div className="hero-side">
          <Stack />
        </div>
      </section>

      <section className="band">
        <h2>Everything an app needs, built in</h2>
        <p className="band-lead">Setting up a backend usually means wiring together multiple services and maintaining glue code. Sluurp starts with all of it ready.</p>
        <div className="cards">
          {FEATURES.map((f) => (
            <a key={f.href} href={f.href} className="card">
              <Icon name={f.icon} />
              <h3>{f.name}</h3>
              <p>{f.text}</p>
              <span className="card-more">{f.link}<ArrowRightIcon className="size-3.5" strokeWidth={2.4} aria-hidden /></span>
            </a>
          ))}
        </div>
      </section>

      <section className="split">
        <div>
          <h2>Keep server logic next to your UI</h2>
          <p>
            Write a page, its data loading, and its server functions in the same file. Server code never ships to the
            browser, and your components call it like a normal TypeScript function.
          </p>
          <More href="/docs/server-functions">How server functions work</More>
        </div>
        <div className="code-col">
          <Code title="routes/todos.tsx">{`
export async function addTodo(title: string) {
  "use server";
  "allow: @request.auth.id != null";
  return server.collection("todos").create({ title });
}

export default async function Todos() {
  const todos = new Sluurp().collection("todos");
  const { items } = await todos.list();
  return <ul>{items.map((t) => <li>{t.title}</li>)}</ul>;
}
`}</Code>
        </div>
      </section>

      <section className="split split-flip">
        <div>
          <h2>Write reactive agents as plain files</h2>
          <p>
            An agent watches a collection and runs whenever records change. Use it to answer support messages,
            generate summaries, or send emails. Agents run on the server under your app's rules, and work with or
            without an AI model.
          </p>
          <More href="/docs/agents">How agents work</More>
        </div>
        <div className="code-col">
          <Code title="agents/tutor.ts" lang="ts">{`
export const watch = { collection: "study_events" };

export async function act({ change, server, ai, agent }) {
  const said = change.record;
  // skip its own messages
  if (said.author === \`agent:\${agent}\`) return;
  const ask = "Ask one short question.";
  const q = await ai(ask, said.text, schema);
  // no AI model configured: fall back to a default question
  const text = q?.question ?? "What do you know?";
  server.collection("study_events").create({ text });
}
`}</Code>
        </div>
      </section>

      <section className="band">
        <h2>Built-in capabilities</h2>
        <p className="band-lead">Every feature below ships inside the Sluurp binary, with no external services to run.</p>
        <div className="areas">
          {AREAS.map((a) => (
            <div key={a.name} className="area">
              <h3>{a.name}</h3>
              <ul>{a.items.map(([name, href]) => <li key={href}><a href={href}>{name}</a></li>)}</ul>
            </div>
          ))}
        </div>
      </section>

      <section className="closing">
        <h2>Try Sluurp in any project folder</h2>
        <p>One binary, one folder, and no extra services to configure.</p>
        <div className="closing-install"><Install /></div>
        <div className="closing-links">
          <a href="/docs/getting-started" className="button-dark">Get started</a>
          <a href="/docs" className="button-light">Read the docs</a>
        </div>
      </section>
    </main>
  );
}
