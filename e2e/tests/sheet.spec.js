import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, boot } from "../support/server.js";

/**
 * Row-level reactivity, in a spreadsheet (the sheet example): cells are rows,
 * kept current in every open browser over the sync socket, each in a signal
 * of its own. The server changes a number, then a formula: every browser
 * shows the new values, and works out again the cells that read the row
 * that changed — and those that read them, all the way along — and no others.
 */

const APP = join(EXAMPLES, "sheet/app");
const files = {};
const copy = (dir) => {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) copy(path);
    else files[relative(APP, path).replaceAll("\\", "/")] = readFileSync(path, "utf8");
  }
};
copy(APP);

let app;
test.beforeAll(async () => {
  app = await boot({ seed: readFileSync(join(EXAMPLES, "sheet/seed.json"), "utf8"), files });
});
test.afterAll(async () => app?.stop());
// Each test's people leave with it: a page left open is still somebody on the sheet.
test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close().catch(() => {});
});

/** Somebody's pointer, as drawn on this page: its name, in the cursors' own layer. */
const pointer = (page, name) => page.locator('body > [aria-hidden="true"]').getByText(name, { exact: true });
const cell = (page, ref) => page.locator(`td[data-ref="${ref}"] output`);
const counts = (page) => page.evaluate(() => ({ ...window.evaluations }));

test("a change to one row is worked out again in every browser, and only where it is read", async ({ browser, request }) => {
  const pages = [];
  for (let i = 0; i < 2; i++) {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A3")).toHaveText("5");
    await expect(cell(page, "C1")).toHaveText("10");
    await expect(cell(page, "B2")).toHaveText("20");
    await expect(cell(page, "C2")).toHaveText("42");
    pages.push(page);
  }
  const before = await Promise.all(pages.map(counts));

  // A number, changed on the server: A1 is read by A3, and C1 reads both.
  await request.patch(`${app.url}/api/collections/cells/records/demoa1000000000`, { data: { formula: "7" } });
  for (const page of pages) {
    await expect(cell(page, "A1")).toHaveText("7");
    await expect(cell(page, "A3")).toHaveText("10");
    await expect(cell(page, "C1")).toHaveText("20");
  }
  const after = await Promise.all(pages.map(counts));
  for (const [i, page] of pages.entries()) {
    const worked = Object.keys(after[i]).filter((ref) => after[i][ref] !== before[i][ref]).sort();
    expect(worked, `browser ${i + 1}`).toEqual(["A1", "A3", "C1"]);
    await expect(cell(page, "B2")).toHaveText("20");
  }

  // A formula, changed on the server: B2, and what reads it — B3, which
  // C2 reads in turn — worked out again; A1's cells, which B2 now reads
  // but which did not change, are not.
  await request.patch(`${app.url}/api/collections/cells/records/demob2000000000`, { data: { formula: "=B1*3+A1" } });
  for (const page of pages) {
    await expect(cell(page, "B2")).toHaveText("37");
    await expect(cell(page, "B3")).toHaveText("38");
    await expect(cell(page, "C2")).toHaveText("76");
  }
  const last = await Promise.all(pages.map(counts));
  for (const i of pages.keys()) {
    expect(Object.keys(last[i]).filter((ref) => last[i][ref] !== after[i][ref]).sort(), `browser ${i + 1}`).toEqual(["B2", "B3", "C2"]);
  }

  // And back along the new link: A1, changed again, now reaches B2 and on.
  const again = await Promise.all(pages.map(counts));
  await request.patch(`${app.url}/api/collections/cells/records/demoa1000000000`, { data: { formula: "8" } });
  for (const page of pages) await expect(cell(page, "C2")).toHaveText("78");
  const later = await Promise.all(pages.map(counts));
  for (const i of pages.keys()) {
    expect(Object.keys(later[i]).filter((ref) => later[i][ref] !== again[i][ref]).sort(), `browser ${i + 1}`).toEqual(["A1", "A3", "B2", "B3", "C1", "C2"]);
  }

  // Typed in one browser: the other has it.
  await pages[0].locator('td[data-ref="D1"]').dblclick();
  await pages[0].getByLabel("D1").fill("=C1+B2");
  await pages[0].getByLabel("D1").press("Enter");
  for (const page of pages) await expect(cell(page, "D1")).toHaveText("60");
});

test("each browser sees the others' pointers over the sheet, by name", async ({ browser }) => {
  const open = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/?name=${name}`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [ada, bo] = [await open("Ada"), await open("Bo")];
  const box = await ada.locator('td[data-ref="B2"]').boundingBox();
  // Moved over and about, as a hand does.
  for (let i = 0; i < 5; i++) await ada.mouse.move(box.x + 10 + i * 5, box.y + 10);
  await expect(pointer(bo, "Ada")).toBeVisible();
  const other = await bo.locator('td[data-ref="C1"]').boundingBox();
  for (let i = 0; i < 5; i++) await bo.mouse.move(other.x + 10 + i * 5, other.y + 10);
  await expect(pointer(ada, "Bo")).toBeVisible();

  // Off the grid, to its right: no longer shown, the pointer's own again.
  const table = await ada.locator("table").boundingBox();
  for (let i = 0; i < 5; i++) await ada.mouse.move(table.x + table.width + 40 + i * 5, table.y + 20);
  // Faded out where it left, not moved about the page.
  await expect.poll(() => bo.evaluate(() => {
    let el = [...document.querySelectorAll('body > [aria-hidden="true"] *')].find((d) => d.textContent === "Ada" && !d.children.length);
    while (el && !el.style.opacity) el = el.parentElement;
    return el?.style.opacity;
  })).toBe("0");
});

test("cells, areas, columns and rows are selected, with a blue outline, and a cell is edited where it is", async ({ page }) => {
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  const td = (ref) => page.locator(`td[data-ref="${ref}"]`);
  const selected = () => page.locator('td[aria-selected="true"]').evaluateAll((els) => els.map((e) => e.dataset.ref).sort());
  const marked = () => page.locator("th.picked").evaluateAll((els) => els.map((e) => e.dataset.col ?? e.dataset.row));

  await td("B2").click();
  expect(await selected()).toEqual(["B2"]);
  // Dragged from A1 to B3: the area between.
  await td("A1").hover();
  await page.mouse.down();
  await td("B3").hover();
  await page.mouse.up();
  expect(await selected()).toEqual(["A1", "A2", "A3", "B1", "B2", "B3"]);
  // Cells chosen: no letter or number marked for them.
  expect(await marked()).toEqual([]);
  // The outline is round the area: from A1's corner to B3's.
  const [box, a1, b3] = await Promise.all([page.locator(".mine").boundingBox(), td("A1").boundingBox(), td("B3").boundingBox()]);
  // Within a pixel: borders are drawn on the half pixel.
  expect(Math.abs(box.x - a1.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.y - a1.y)).toBeLessThanOrEqual(1);
  expect(Math.abs(box.x + box.width - (b3.x + b3.width))).toBeLessThanOrEqual(1);
  expect(await page.locator(".mine").evaluate((e) => getComputedStyle(e).borderTopWidth)).toBe("1px");

  // A column: its cells, and its letter alone marked.
  await page.locator('th[data-col="C"]').click();
  expect(await selected()).toEqual(["C1", "C2", "C3", "C4", "C5"]);
  expect(await marked()).toEqual(["C"]);
  // Shift and another letter: the columns between.
  await page.locator('th[data-col="D"]').click({ modifiers: ["Shift"] });
  expect((await selected()).length).toBe(10);
  expect(await marked()).toEqual(["C", "D"]);
  // A row: its cells, and its number alone.
  await page.locator('th[data-row="3"]').click();
  expect(await selected()).toEqual(["A3", "B3", "C3", "D3"]);
  expect(await marked()).toEqual(["3"]);

  // The arrows move it, Shift and an arrow grow it.
  await td("A1").click();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Shift+ArrowDown");
  expect(await selected()).toEqual(["B1", "B2"]);

  // Edited where it is: the column no wider than before.
  const before = (await td("B1").boundingBox()).width;
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("Enter");
  await expect(page.getByLabel("B1")).toBeFocused();
  expect((await td("B1").boundingBox()).width).toBe(before);
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("B1")).toHaveCount(0);
});

test("a column is made wider or narrower by its letter's edge, and back by a double-click; the numbers' column is not", async ({ page }) => {
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  const td = (ref) => page.locator(`td[data-ref="${ref}"]`);
  const before = (await td("B1").boundingBox()).width;
  const edge = await page.getByLabel("Width of column B").boundingBox();
  await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
  await page.mouse.down();
  await page.mouse.move(edge.x + edge.width / 2 + 60, edge.y + edge.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect.poll(async () => Math.round(((await td("B1").boundingBox())?.width ?? 0) - before)).toBe(60);
  // Not a column chosen on the way.
  expect(await page.locator("th.picked").count()).toBe(0);
  // Kept: the same width after a reload.
  await page.reload();
  await expect(cell(page, "A1")).not.toHaveText("");
  await expect.poll(async () => Math.round(((await td("B1").boundingBox())?.width ?? 0) - before)).toBe(60);
  // Back as it was.
  // Just after a reload, a double-click can come before the sheet is listening: tried until it takes.
  await expect(async () => {
    await page.getByLabel("Width of column B").dblclick();
    expect(Math.round((await td("B1").boundingBox())?.width ?? -1)).toBe(Math.round(before));
  }).toPass();
  // The row numbers' column has no edge to drag.
  expect(await page.locator("tbody th .widen, thead th:first-child .widen").count()).toBe(0);
});

test("Ctrl+B, or Cmd+B, makes the chosen cells bold on every screen, and not again", async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  const bold = (page, ref) => page.locator(`td[data-ref="${ref}"]`).evaluate((td) => td.classList.contains("bold"));
  // A2 and an empty cell beside it, A4: both chosen.
  await one.locator('td[data-ref="A2"]').click();
  await one.locator('td[data-ref="A4"]').click({ modifiers: ["Shift"] });
  await one.keyboard.press("Control+b");
  for (const page of [one, two]) {
    for (const ref of ["A2", "A3", "A4"]) await expect.poll(() => bold(page, ref)).toBe(true);
    await expect(page.locator("td.bold output").first()).toHaveCSS("font-weight", "600");
  }
  // No header is bold: they are not cells.
  expect(await one.locator("th.bold").count()).toBe(0);
  // Again: all of them were bold, so none is.
  await one.keyboard.press("Meta+b");
  for (const page of [one, two]) for (const ref of ["A2", "A3", "A4"]) await expect.poll(() => bold(page, ref)).toBe(false);
});

test("a pointer left still fades, steadily, until it is gone", async ({ browser }) => {
  const open = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/?name=${name}`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [ada, bo] = [await open("Ada"), await open("Bo")];
  // The curve: whole for three seconds, then less, then nothing by fifteen.
  const curve = await bo.evaluate(async () => {
    const { fading } = await import("sluurp/cursors");
    return [0, 3000, 9000, 15000, 60000].map((ms) => Math.round(fading(ms) * 100) / 100);
  });
  expect(curve).toEqual([1, 1, 0.5, 0, 0]);
  const box = await ada.locator('td[data-ref="B2"]').boundingBox();
  for (let i = 0; i < 5; i++) await ada.mouse.move(box.x + 10 + i * 5, box.y + 10);
  await expect(pointer(bo, "Ada")).toBeVisible();
  const opacity = () => bo.evaluate(() => {
    let el = [...document.querySelectorAll('body > [aria-hidden="true"] *')].find((d) => d.textContent === "Ada" && !d.children.length);
    while (el && !el.style.opacity) el = el.parentElement;
    return Number(el?.style.opacity ?? 1);
  });
  // Left still: fading after its three seconds.
  await expect.poll(opacity, { timeout: 8000 }).toBeLessThan(0.95);
  expect(await opacity()).toBeGreaterThan(0);
});

test("what others choose shows in their colour; words are quoted from inside the sheet alone, fields included", async ({ browser }) => {
  const open = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/?name=${name}`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [ada, bo] = [await open("Ada"), await open("Bo")];
  const td = (page, ref) => page.locator(`td[data-ref="${ref}"]`);

  // Ada chooses B2 to C3: Bo sees it, round those cells, in Ada's colour, with her name.
  await td(ada, "B2").hover();
  await ada.mouse.down();
  await td(ada, "C3").hover();
  await ada.mouse.up();
  const theirs = bo.locator(".theirs", { hasText: "Ada" });
  await expect(theirs).toBeVisible();
  const [b2, c3] = await Promise.all([td(bo, "B2").boundingBox(), td(bo, "C3").boundingBox()]);
  // Round those cells, once drawn there: from B2's left to C3's right.
  await expect.poll(() => theirs.evaluate((e, [left, right]) => { const r = e.getBoundingClientRect(); return Math.abs(r.x - left) <= 1 && Math.abs(r.right - right) <= 1; }, [b2.x, c3.x + c3.width]))
    .toBe(true);
  const colour = await theirs.evaluate((e) => getComputedStyle(e).borderTopColor);
  const hers = await pointer(bo, "Ada").evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(colour).toBe(hers);

  const quoted = () => bo.evaluate(() => [...document.querySelectorAll(".words")].map((w) => w.textContent).join("|"));
  // Words chosen below the sheet: not quoted to anybody.
  await ada.locator("p").selectText();
  const grid = await td(ada, "B2").boundingBox();
  await ada.mouse.move(grid.x + 20, grid.y + 10);
  await bo.waitForTimeout(400);
  expect(await quoted()).not.toContain("Click a cell");
  // Words chosen in a cell being changed: quoted beside her pointer.
  await td(ada, "B3").dblclick();
  await ada.getByLabel("B3").selectText();
  await expect.poll(quoted).toContain("=B2+1");
  // Saved: the field she typed in is gone, and so is its ring on Bo's screen.
  await ada.keyboard.press("Enter");
  await expect.poll(() => bo.evaluate(() => [...document.querySelectorAll('body > [aria-hidden="true"] > div')].filter((d) => getComputedStyle(d).borderRadius !== "0px" && getComputedStyle(d).borderStyle !== "none" && d.style.display !== "none" && d.getBoundingClientRect().width > 0).length)).toBe(0);
});

test("two who chose the same cells share one outline, named together", async ({ browser }) => {
  const open = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/?name=${name}`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [ada, bo, cy] = [await open("Ada"), await open("Bo"), await open("Cy")];
  await ada.locator('td[data-ref="D4"]').click();
  await bo.locator('td[data-ref="D4"]').click();
  const shared = cy.locator(".theirs", { has: cy.locator("b", { hasText: "Ada" }) });
  await expect(shared).toHaveCount(1);
  await expect(shared.locator(".run").first().locator("b")).toHaveCount(2);
  // Each name in its own colour: the colour of that person's pointer.
  for (const who of ["Ada", "Bo"]) {
    const theirs = await pointer(cy, who).evaluate((e) => getComputedStyle(e).backgroundColor);
    await expect.poll(() => shared.locator(".run").first().locator("b", { hasText: who }).evaluate((e) => getComputedStyle(e).backgroundColor), { message: who }).toBe(theirs);
  }
});

test("a label longer than its outline runs past, as in Winamp", async ({ browser }) => {
  const open = async (name) => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/?name=${name}`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two, watcher] = [await open("Alexandrina"), await open("Bartholomew"), await open("Cy")];
  // Column A made narrow on the watcher's screen: the names do not fit over it.
  const edge = await watcher.getByLabel("Width of column A").boundingBox();
  await watcher.mouse.move(edge.x + 4, edge.y + 4);
  await watcher.mouse.down();
  await watcher.mouse.move(edge.x - 60, edge.y + 4, { steps: 4 });
  await watcher.mouse.up();
  await one.locator('td[data-ref="A5"]').click();
  await two.locator('td[data-ref="A5"]').click();
  const label = watcher.locator(".theirs .names", { hasText: "Alexandrina" });
  await expect(label).toHaveAttribute("data-running", "");
  // No wider than the outline it is on (both read at once, as drawn).
  const fits = await watcher.evaluate(() => {
    const names = [...document.querySelectorAll(".theirs .names")].find((n) => n.textContent.includes("Alexandrina"));
    return names ? names.getBoundingClientRect().width <= names.closest(".theirs").getBoundingClientRect().width + 1 : false;
  });
  expect(fits).toBe(true);
});

test("Delete clears what the chosen cells hold, on every screen, and keeps them bold", async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  // B1 bold first: kept after it is cleared.
  await one.locator('td[data-ref="B1"]').click();
  await one.keyboard.press("Control+b");
  await one.locator('td[data-ref="B1"]').click();
  await one.locator('td[data-ref="C1"]').click({ modifiers: ["Shift"] });
  await one.keyboard.press("Delete");
  for (const page of [one, two]) {
    await expect(cell(page, "B1")).toHaveText("");
    await expect(cell(page, "C1")).toHaveText("");
  }
  expect(await two.locator('td[data-ref="B1"]').evaluate((td) => td.classList.contains("bold"))).toBe(true);
});

test("cells are copied, cut and pasted: formulas moved to where they land, one cell filling many, text from anywhere", async ({ browser, request }) => {
  const open = async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  const td = (ref) => one.locator(`td[data-ref="${ref}"]`);
  const at = (ref) => `${app.url}/api/collections/cells/records/demo${ref.toLowerCase()}`.padEnd(`${app.url}/api/collections/cells/records/`.length + 15, "0");
  for (const [ref, formula] of [["D1", "5"], ["D2", "=D1*2"]]) {
    const got = await request.patch(at(ref), { data: { formula } });
    if (!got.ok()) await request.post(`${app.url}/api/collections/cells/records`, { data: { id: `demo${ref.toLowerCase()}`.padEnd(15, "0"), sheet: "demo", ref, formula } });
  }
  await expect(cell(one, "D2")).toHaveText("10");
  // A clipboard of the page's own, as the browser's copy and paste carry.
  const clip = { data: {} };
  // A clipboard the sheet writes to and reads from as it does the browser's:
  // a script may not read the browser's own back, in Firefox.
  const send = (page, kind) => page.evaluate(({ kind, data }) => {
    const held = { ...data };
    const event = new Event(kind, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { setData: (t, v) => (held[t] = v), getData: (t) => held[t] ?? "" } });
    document.querySelector("[data-sheet]").dispatchEvent(event);
    return held;
  }, { kind, data: kind === "paste" ? clip.data : {} });

  // Copied from D1:D2, pasted at C4: the formula moved with it.
  await td("D1").click();
  await td("D2").click({ modifiers: ["Shift"] });
  clip.data = await send(one, "copy");
  expect(clip.data["text/plain"]).toBe("5\n10");
  await td("C4").click();
  await send(one, "paste");
  for (const page of [one, two]) {
    await expect(cell(page, "C4")).toHaveText("5");
    await expect(cell(page, "C5")).toHaveText("10");
  }
  await td("C5").dblclick();
  await expect(one.getByLabel("C5")).toHaveValue("=C4*2");
  await one.keyboard.press("Escape");

  // One cell over two: both filled.
  await td("C4").click();
  clip.data = await send(one, "copy");
  await td("A4").click();
  await td("B4").click({ modifiers: ["Shift"] });
  await send(one, "paste");
  await expect(cell(two, "A4")).toHaveText("5");
  await expect(cell(two, "B4")).toHaveText("5");

  // Cut: copied, and cleared where it was.
  await td("A4").click();
  clip.data = await send(one, "cut");
  await expect(cell(two, "A4")).toHaveText("");

  // Text from anywhere else: its values, a tab between cells.
  clip.data = { "text/plain": "7\t8" };
  await td("A5").click();
  await send(one, "paste");
  await expect(cell(two, "A5")).toHaveText("7");
  await expect(cell(two, "B5")).toHaveText("8");
});

test("a sheet kept in a plain store, told what changed, works out again only what reads it", async ({ page }) => {
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  const got = await page.evaluate(async () => {
    const { Spreadsheet, externalStore } = await import("sluurp/kit/spreadsheet.js");
    const { mount } = await import("sluurp/ui");
    // A Map, nothing reactive about it, and a way to say what changed.
    const values = new Map([["A1", { formula: "2" }], ["A2", { formula: "=A1*10" }], ["B1", { formula: "=5+5" }]]);
    const listeners = new Set();
    const change = (ref, formula) => {
      values.set(ref, { formula });
      listeners.forEach((l) => l(ref));
    };
    const store = externalStore({
      get: (ref) => values.get(ref),
      write: (ref, patch) => change(ref, patch.formula ?? values.get(ref)?.formula ?? ""),
      subscribe: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
    });
    const counts = {};
    const host = document.createElement("div");
    host.id = "plain";
    document.body.append(host);
    mount(host, () => Spreadsheet({ store, columns: 2, rows: 2, onEvaluate: (ref) => (counts[ref] = (counts[ref] ?? 0) + 1) }));
    const shown = (ref) => host.querySelector(`td[data-ref="${ref}"] output`)?.textContent;
    const settle = () => new Promise((r) => setTimeout(r, 50));
    await settle();
    const before = { ...counts };
    const first = [shown("A1"), shown("A2"), shown("B1")];
    change("A1", "7");
    await settle();
    const worked = Object.keys(counts).filter((ref) => counts[ref] !== before[ref]).sort();
    return { first, after: [shown("A1"), shown("A2"), shown("B1")], worked };
  });
  expect(got.first).toEqual(["2", "20", "10"]);
  expect(got.after).toEqual(["7", "70", "10"]);
  expect(got.worked).toEqual(["A1", "A2"]);
});

test("a cell's look is a rule of its own, from its menu, reading any cells, on every screen", async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  // A1 and A2 known: 2 and 3.
  for (const [ref, value] of [["A1", "2"], ["A2", "3"]]) {
    await one.locator(`td[data-ref="${ref}"]`).dblclick();
    await one.getByLabel(ref).fill(value);
    await one.getByLabel(ref).press("Enter");
  }
  // Its menu, on a right-click: its look, as a rule reading other cells.
  await one.locator('td[data-ref="D5"]').click({ button: "right" });
  await one.getByRole("menuitem", { name: "Look…" }).click();
  await one.getByLabel("Look", { exact: true }).fill('=IF(SUM(A1:A2)>10, "red", "green text:green")');
  await one.getByRole("button", { name: "Save" }).click();
  for (const page of [one, two]) await expect(page.locator('td[data-ref="D5"]')).toHaveClass(/bg-green-100/);
  await expect(two.locator('td[data-ref="D5"]')).toHaveClass(/text-green-700/);
  // What it reads, changed: the look follows, everywhere.
  await one.locator('td[data-ref="A1"]').dblclick();
  await one.getByLabel("A1").fill("20");
  await one.getByLabel("A1").press("Enter");
  for (const page of [one, two]) await expect(page.locator('td[data-ref="D5"]')).toHaveClass(/bg-red-100/);
  const red = await two.locator('td[data-ref="D5"]').evaluate((e) => getComputedStyle(e).backgroundColor);
  expect(red).not.toBe("rgba(0, 0, 0, 0)");
  // Removed: as it was.
  await one.locator('td[data-ref="D5"]').click({ button: "right" });
  await one.getByRole("menuitem", { name: "Look…" }).click();
  await one.getByRole("button", { name: "Remove" }).click();
  await expect(two.locator('td[data-ref="D5"]')).not.toHaveClass(/bg-red-100/);
});

test("a look reads its own cell as THIS, as Excel's cell-value rules do", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  await page.locator('td[data-ref="D4"]').dblclick();
  await page.getByLabel("D4").fill("5");
  await page.getByLabel("D4").press("Enter");
  await page.locator('td[data-ref="D4"]').click({ button: "right" });
  await page.getByRole("menuitem", { name: "Look…" }).click();
  await page.getByLabel("Look", { exact: true }).fill('=IF(THIS>10, "red", "")');
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.locator('td[data-ref="D4"]')).not.toHaveClass(/bg-red-100/);
  await page.locator('td[data-ref="D4"]').dblclick();
  await page.getByLabel("D4").fill("12");
  await page.getByLabel("D4").press("Enter");
  await expect(page.locator('td[data-ref="D4"]')).toHaveClass(/bg-red-100/);
});

test("a $ keeps its part of a reference where it is when pasted, as a spreadsheet's copy does", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  const td = (ref) => page.locator(`td[data-ref="${ref}"]`);
  // A1 known, whatever the tests before left there.
  await td("A1").dblclick();
  await page.getByLabel("A1").fill("2");
  await page.getByLabel("A1").press("Enter");
  await td("C1").dblclick();
  await page.getByLabel("C1").fill("=$A$1+A1+$A1+A$1");
  await page.getByLabel("C1").press("Enter");
  await td("C1").dblclick();
  await expect(page.getByLabel("C1")).toHaveValue("=$A$1+A1+$A1+A$1");
  await page.keyboard.press("Escape");
  await expect(cell(page, "C1")).toHaveText("8");
  const clip = { data: {} };
  const send = (kind) => page.evaluate(({ kind, data }) => {
    const held = { ...data };
    const event = new Event(kind, { bubbles: true, cancelable: true });
    Object.defineProperty(event, "clipboardData", { value: { setData: (t, v) => (held[t] = v), getData: (t) => held[t] ?? "" } });
    document.querySelector("[data-sheet]").dispatchEvent(event);
    return held;
  }, { kind, data: kind === "paste" ? clip.data : {} });
  await td("C1").click();
  clip.data = await send("copy");
  // One row down and one column right: only the parts without $ move.
  await td("D2").click();
  await send("paste");
  await td("D2").dblclick();
  await expect(page.getByLabel("D2")).toHaveValue("=$A$1+B2+$A2+B$1");
});

test("a look may be any Tailwind classes, hover and all, styled though the app never wrote them", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${app.url}/`);
  await expect(cell(page, "A1")).not.toHaveText("");
  const td = page.locator('td[data-ref="B3"]');
  await td.click({ button: "right" });
  await page.getByRole("menuitem", { name: "Look…" }).click();
  await page.getByLabel("Look", { exact: true }).fill('=IF(THIS>0, "bg-orange-500 text-white hover:underline", "")');
  await page.getByRole("button", { name: "Save" }).click();
  await expect(td).toHaveClass(/bg-orange-500/);
  await expect(td).toHaveClass(/hover:underline/);
  await expect.poll(() => td.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe("rgb(249, 115, 22)");
});

test("two people type into different cells at once, and the cell being typed in keeps its font", async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  const font = (page, selector) => page.locator(selector).evaluate((el) => { const s = getComputedStyle(el); return [s.fontFamily, s.fontSize, s.fontWeight].join("|"); });
  const shown = await font(one, 'td[data-ref="B2"] output');
  await one.locator('td[data-ref="B2"]').dblclick();
  await two.locator('td[data-ref="C2"]').dblclick();
  expect(await font(one, 'td[data-ref="B2"] input')).toBe(shown);
  await one.locator('td[data-ref="B2"] input').fill("41");
  await two.locator('td[data-ref="C2"] input').fill("42");
  await one.locator('td[data-ref="B2"] input').press("Enter");
  await two.locator('td[data-ref="C2"] input').press("Enter");
  for (const page of [one, two]) {
    await expect(cell(page, "B2")).toHaveText("41");
    await expect(cell(page, "C2")).toHaveText("42");
  }
});

test("a cell being typed in, or its look set, is locked to the others, and freed when its holder leaves", async ({ browser }) => {
  const open = async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  const d3 = (page) => page.locator('td[data-ref="D3"]');

  // Typed in by one: locked to the other, who can neither type in it nor clear it.
  await d3(one).dblclick();
  await expect(d3(two)).toHaveAttribute("aria-readonly", "true");
  await d3(two).dblclick();
  await expect(d3(two).locator("input")).toHaveCount(0);
  await d3(one).locator("input").fill("7");
  await d3(one).locator("input").press("Enter");
  await expect(d3(two)).not.toHaveAttribute("aria-readonly", "true");
  await expect(cell(two, "D3")).toHaveText("7");

  // Its look being set: locked too.
  await d3(one).click({ button: "right" });
  await one.getByRole("menuitem", { name: "Look…" }).click();
  await expect(d3(two)).toHaveAttribute("aria-readonly", "true");
  await d3(two).click();
  await two.keyboard.press("Delete");
  await expect(cell(one, "D3")).toHaveText("7");

  // Its holder gone: free again.
  await one.context().close();
  await expect(d3(two)).not.toHaveAttribute("aria-readonly", "true");
  await d3(two).dblclick();
  await expect(d3(two).locator("input")).toBeVisible();
});

test("two who start typing in the same cell at once: the first keeps it, and columns stay put meanwhile", async ({ browser }) => {
  const open = async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(cell(page, "A1")).not.toHaveText("");
    return page;
  };
  const [one, two] = [await open(), await open()];
  const c5 = (page) => page.locator('td[data-ref="C5"]');

  // Both at once, before either has heard of the other.
  await Promise.all([c5(one).dblclick(), c5(two).dblclick()]);
  await expect.poll(async () => (await c5(one).locator("input").count()) + (await c5(two).locator("input").count()), { timeout: 5000 }).toBe(1);
  const [typing, other] = (await c5(one).locator("input").count()) ? [one, two] : [two, one];
  await expect(c5(other)).toHaveAttribute("aria-readonly", "true");

  // A column inserted meanwhile would move the cell from under them: refused while it is held.
  const before = await cell(other, "D5").textContent();
  await other.locator("th").filter({ hasText: /^C$/ }).click({ button: "right" });
  await other.getByRole("menuitem", { name: "Insert column left" }).click();
  await expect(cell(typing, "D5")).toHaveText(before ?? "");

  await c5(typing).locator("input").fill("first");
  await c5(typing).locator("input").press("Enter");
  for (const page of [one, two]) await expect(cell(page, "C5")).toHaveText("first");
});
