import { expect, test } from "@playwright/test";
import { join } from "node:path";
import { EXAMPLES, SUPERUSER, start } from "../support/server.js";

/**
 * Server components (`src/server_jsx.rs`), with the example in
 * the server-components example: a `.tsx` page rendered on the server with
 * the kit, an `async` component, the same `sluurp` SDK the browser uses, a
 * "use server" function run in place — and an island in it that the browser
 * takes over, whose button calls that function through /api/rpc.
 */

let server;
test.beforeAll(async () => {
  server = await start({ app: join(EXAMPLES, "server-components/app") });
  const admin = await (await fetch(`${server.url}/api/collections/_superusers/auth-with-password`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ identity: SUPERUSER.email, password: SUPERUSER.password }),
  })).json();
  const as = { "content-type": "application/json", Authorization: `Bearer ${admin.token}` };
  await fetch(`${server.url}/api/collections`, {
    method: "POST",
    headers: as,
    body: JSON.stringify({ name: "notes", schema: [{ name: "title", type: "text" }], rules: { list: "", view: "", create: "" } }),
  });
  for (const title of ["Beta", "Alpha"]) {
    await fetch(`${server.url}/api/collections/notes/records`, { method: "POST", headers: as, body: JSON.stringify({ title }) });
  }
});
test.afterAll(async () => server?.stop());

test("a .tsx page is HTML from the server, made with the browser's own components", async () => {
  const html = await (await fetch(`${server.url}/notes?title=${encodeURIComponent("<Notes & more> for everyone")}`, { headers: { Accept: "text/html" } })).text();
  // The component, its class list, and the query escaped.
  expect(html).toContain('<h1 class="title long">&lt;Notes &amp; more&gt; for everyone</h1>');
  // The kit's Card and Badge, as the browser would draw them.
  expect(html).toMatch(/<div data-slot="card" class="[^"]*rounded-xl[^"]*p-4"/);
  expect(html).toContain(">2 notes</div>");
  // An async component, with data through the same SDK the browser uses.
  expect(html).toContain('<ul class="notes"><li>Alpha</li><li>Beta</li></ul>');
  // The island: its props, its children kept for the browser, drawn now.
  // Props as sluurp/serial: the Date stays a Date.
  expect(html).toMatch(/<sluurp-react data-c="[\w-]+#AddNote"[^>]*data-props="[^"]*\{&quot;t&quot;:5,&quot;i&quot;:\d+,&quot;s&quot;:&quot;2026-09-01T00:00:00.000Z&quot;\}/);
  expect(html).toContain('<template data-slot="children"><em>Written on the server.</em></template>');
  expect(html).toContain('data-where="server"');
});

test("the island is taken over by the browser, and its server function answers", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.url}/notes`);
  const island = page.locator("sluurp-island[src=add-note]");
  await expect(island).toHaveAttribute("data-hydrated", "");
  await expect(island.locator("section")).toHaveAttribute("data-where", "browser");
  await expect(island.getByText("Written on the server.")).toBeVisible();
  const rpc = page.waitForResponse((r) => r.url().endsWith("/api/rpc") && r.ok());
  await island.getByRole("button", { name: "Add a note" }).click();
  await rpc;
  await expect(island.locator("output")).toHaveText("3");
  // A Date prop, and a Date both ways through the call, a Set back.
  await expect(island.locator("[data-since]")).toHaveText("2026-09-01");
  await expect(island.locator("[data-said]")).toHaveText("true 2026-09-25 true");
  expect(errors).toEqual([]);
});

test("what was typed, focused and scrolled before an island came alive is still there after", async ({ page }) => {
  await page.goto(`${server.url}/notes`);
  const island = page.locator("sluurp-island[src=search-box]");
  // Below the fold: not hydrated yet. Typed into and scrolled, without looking.
  await expect(island).not.toHaveAttribute("data-hydrated", "");
  await island.evaluate((el) => {
    const input = el.querySelector("input");
    input.focus({ preventScroll: true });
    input.value = "chalk";
    input.setSelectionRange(2, 2);
    el.querySelector(".list").scrollTop = 150;
  });
  await island.scrollIntoViewIfNeeded();
  await expect(island).toHaveAttribute("data-hydrated", "");
  const after = await island.evaluate((el) => {
    const input = el.querySelector("input");
    return {
      value: input.value,
      focused: document.activeElement === input,
      caret: input.selectionStart,
      scrolled: el.querySelector(".list").scrollTop,
    };
  });
  expect(after).toEqual({ value: "chalk", focused: true, caret: 2, scrolled: 150 });
  // And the island's own state heard of it.
  await expect(island.locator("output")).toHaveText("5 letters");
});

test("a call the server made while drawing the page is handed to the browser, not made again", async ({ page }) => {
  const html = await (await fetch(`${server.url}/notes`, { headers: { Accept: "text/html" } })).text();
  expect(html).toMatch(/<script type="application\/json" id="sluurp-calls">[^<]*islands\/add-note\.tsx\|total\|/);
  const called = [];
  page.on("request", (r) => r.url().endsWith("/api/rpc") && called.push(JSON.parse(r.postData() ?? "{}").name));
  await page.goto(`${server.url}/notes`);
  await expect(page.locator("sluurp-island[src=live-notes]")).toHaveAttribute("data-hydrated", "");
  await expect(page.locator(".live-notes li").first()).toBeVisible();
  expect(called).not.toContain("recent");
  // Noted for Birds Eye: which function, handed on with the page, what it answered.
  const noted = await page.evaluate(() => (window.__sluurpCalls ?? []).map((c) => `${c.path.split("/").pop()} ${c.name} ${c.handed} ${Array.isArray(c.result)}`));
  expect(noted).toContain("live-notes.tsx recent true true");
});

test("a server function's live rows stay current over the page's sync connection", async ({ page }) => {
  await page.goto(`${server.url}/notes`);
  const island = page.locator("sluurp-island[src=add-note]");
  await expect(island).toHaveAttribute("data-hydrated", "");
  // The live rows arrive after the island wakes: counted once they have.
  await expect(page.locator(".live-notes li").first()).toBeVisible();
  const before = await page.locator(".live-notes li").count();
  await island.getByRole("button", { name: "Add a note" }).click();
  await expect(page.locator(".live-notes li")).toHaveCount(before + 1);
});

test("a server page's links and forms are taken over by default, and work without it", async () => {
  const html = await (await fetch(`${server.url}/notes`, { headers: { Accept: "text/html" } })).text();
  expect(html).toContain("<body sluurp-nav>");
  expect(html).toContain('<div sluurp-partial="page" style="display:contents">');
  expect(html).toMatch(/<script type="module" src="[^"]*sluurp-nav[^"]*"><\/script>/);
});

