import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, boot } from "../support/server.js";

/**
 * The Spreadsheet's shape, changed as a spreadsheet's is: columns inserted,
 * deleted, moved by dragging, hidden and shown; rows added — every formula
 * pointed at where its cells went, on every screen. And a cell shown by a
 * renderer of the app's own: a progress bar of its value.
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
test.beforeEach(async () => {
  app = await boot({ seed: readFileSync(join(EXAMPLES, "sheet/seed.json"), "utf8"), files });
});
test.afterEach(async ({ browser }) => {
  for (const context of browser.contexts()) await context.close().catch(() => {});
  await app?.stop();
});

const open = async (browser) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto(`${app.url}/`);
  await expect(page.locator('td[data-ref="A3"] output')).toHaveText("5");
  return page;
};
const shown = (page, ref) => page.locator(`td[data-ref="${ref}"] output`);
const menu = async (page, target, item) => {
  await page.locator(target).click({ button: "right" });
  await page.getByRole("menuitem", { name: item }).click();
  // Gone before the next: a menu still closing is not opened again.
  await expect(page.getByRole("menu")).toHaveCount(0);
};

test("a column inserted, and deleted: cells and formulas go with it, on every screen", async ({ browser }) => {
  const [one, two] = [await open(browser), await open(browser)];
  // B: 10, =B1*2, =B2+1. C1 sums A1:A3.
  await menu(one, 'th[data-col="B"]', "Insert column left");
  for (const page of [one, two]) {
    await expect(shown(page, "C1")).toHaveText("10");
    await expect(shown(page, "C2")).toHaveText("20");
    await expect(shown(page, "C3")).toHaveText("21");
    await expect(shown(page, "B1")).toHaveText("");
    await expect(shown(page, "D1")).toHaveText("10");
    await expect(page.locator('th[data-col="E"]')).toHaveCount(1);
  }
  await shown(one, "C2").dblclick();
  await expect(one.getByLabel("C2")).toHaveValue("=C1*2");
  await one.keyboard.press("Escape");
  // Gone again: back as it was.
  await menu(one, 'th[data-col="B"]', "Delete column");
  for (const page of [one, two]) {
    await expect(shown(page, "B2")).toHaveText("20");
    await expect(page.locator('th[data-col="E"]')).toHaveCount(0);
  }
});

test("a column deleted that a formula read: the formula says so", async ({ browser }) => {
  const one = await open(browser);
  await menu(one, 'th[data-col="A"]', "Delete column");
  // A was 2, 3, =A1+A2; C1 summed them, and is B1 now, reading nothing there.
  await expect(shown(one, "B1")).toHaveText("#REF!");
  await shown(one, "B1").dblclick();
  await expect(one.getByLabel("B1")).toHaveValue("=SUM(#REF!:#REF!)");
});

test("a row added; a column hidden and shown", async ({ browser }) => {
  const one = await open(browser);
  await one.locator("[data-sheet]").hover();
  await one.getByRole("button", { name: "Add row" }).click();
  await expect(one.locator('th[data-row="6"]')).toHaveCount(1);
  await menu(one, 'th[data-col="B"]', "Hide column");
  await expect(one.locator('th[data-col="B"]')).toHaveCount(0);
  // What reads it still does: hidden is not gone.
  await expect(shown(one, "C2")).toHaveText("42");
  await menu(one, 'th[data-col="A"]', "Show hidden columns");
  await expect(one.locator('th[data-col="B"]')).toHaveCount(1);
});

test("a column dragged elsewhere by its letter: its cells, and what reads them, with it", async ({ browser }) => {
  const [one, two] = [await open(browser), await open(browser)];
  const a = one.locator('th[data-col="A"]');
  await a.click();
  // Dragged by its letter onto C: after C.
  await a.hover();
  await one.mouse.down();
  await one.locator('th[data-col="B"]').hover();
  await one.locator('th[data-col="C"]').hover();
  await one.mouse.up();
  for (const page of [one, two]) {
    // Was A (2, 3, =A1+A2), now C; B (10…) now A; C (=SUM(A1:A3)…) now B.
    await expect(shown(page, "C1")).toHaveText("2");
    await expect(shown(page, "C3")).toHaveText("5");
    await expect(shown(page, "A1")).toHaveText("10");
    await expect(shown(page, "B1")).toHaveText("10");
  }
  await shown(one, "B1").dblclick();
  await expect(one.getByLabel("B1")).toHaveValue("=SUM(C1:C3)");
});

test("a cell shown by the app's own renderer: a progress bar of its formula's value", async ({ browser }) => {
  const [one, two] = [await open(browser), await open(browser)];
  await one.locator('td[data-ref="D1"]').dblclick();
  await one.getByLabel("D1").fill("=SUM(A1:A2)/10");
  await one.getByLabel("D1").press("Enter");
  await menu(one, 'td[data-ref="D1"]', "Show as progress…");
  // Its options asked for: none, for 0 to 1.
  await one.getByRole("button", { name: "Save" }).click();
  for (const page of [one, two]) {
    const bar = page.locator('td[data-ref="D1"] [role="progressbar"]');
    await expect(bar).toHaveAttribute("aria-valuenow", "0.5");
    await expect(bar.locator("div")).toHaveAttribute("style", /width:50%/);
  }
  // What it reads changes: the bar with it.
  await one.locator('td[data-ref="A1"]').dblclick();
  await one.getByLabel("A1").fill("7");
  await one.getByLabel("A1").press("Enter");
  await expect(two.locator('td[data-ref="D1"] [role="progressbar"]')).toHaveAttribute("aria-valuenow", "1");
});

test("a progress bar from its own min to max, in a colour of its own", async ({ browser }) => {
  const one = await open(browser);
  await one.locator('td[data-ref="D2"]').dblclick();
  await one.getByLabel("D2").fill("75");
  await one.getByLabel("D2").press("Enter");
  await one.locator('td[data-ref="D2"]').click({ button: "right" });
  await one.getByRole("menuitem", { name: "Show as progress…" }).click();
  await one.getByLabel("Options").fill("50 100 bg-emerald-500");
  await one.getByRole("button", { name: "Save" }).click();
  const bar = one.locator('td[data-ref="D2"] [role="progressbar"]');
  // 75 between 50 and 100: half way.
  await expect(bar.locator("div")).toHaveAttribute("style", /width:50%/);
  await expect(bar.locator("div")).toHaveClass(/bg-emerald-500/);
  // Styled though the app's stylesheet never named it.
  await expect.poll(() => bar.locator("div").evaluate((e) => getComputedStyle(e).backgroundColor)).not.toBe("rgba(0, 0, 0, 0)");
});
