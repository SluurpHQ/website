import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, SUPERUSER, boot } from "../support/server.js";

/**
 * The admin's UI Kit: every story of every component drawn, none throwing
 * or logging an error, as Storybook's stories are tests; the parts that do
 * something done; and an app's own components beside the kit's, under
 * Custom. The app is the ui-library example.
 */

const APP = join(EXAMPLES, "ui-library/app");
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
  app = await boot({ files });
});
test.afterAll(async () => app?.stop());

/** Errors in the console fail the test that made them. */
const watch = (page) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
  return errors;
};

async function openKit(page) {
  await page.goto(`${app.url}/_/`);
  await page.getByLabel("Email").fill(SUPERUSER.email);
  await page.getByLabel("Password").fill(SUPERUSER.password);
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("button", { name: "Storyboard" }).click();
  await expect(page.locator("[data-component-tree] nav button").first()).toBeVisible();
}
// The list shows one group at a time: a component is found by its name, as a person would.
const pick = async (page, name) => {
  await page.getByPlaceholder("Find a component").fill(name);
  await page.locator("[data-component-tree] nav button", { hasText: new RegExp(`^${name}$`) }).first().click();
  await page.getByPlaceholder("Find a component").fill("");
};
/** Every component's name, from the story files themselves. */
const componentNames = (page) => page.evaluate(async () => {
  const paths = await (await fetch("/_/stories.json")).json();
  const titles = await Promise.all(paths.map((p) => import(p).then((m) => String(m.default?.title ?? "").split("/").pop()).catch((e) => `unloadable ${p}: ${e}`)));
  return titles.filter(Boolean);
});

test("every story of every component is drawn, and none logs an error", async ({ page }) => {
  // Some 90 components, each with all its stories drawn.
  test.setTimeout(300_000);
  const errors = watch(page);
  await openKit(page);
  const names = await componentNames(page);
  expect(names.length).toBeGreaterThan(20);
  for (const name of names.map((n) => n.trim())) {
    await pick(page, name);
    await expect(page.locator("[data-canvas]").first(), name).toBeAttached();
    // A story may open something over the page (a dialog's Opened): put away.
    await page.waitForTimeout(250);
    await page.keyboard.press("Escape");
  }
  expect(errors).toEqual([]);
  // Nothing a component started is left running once another is shown (see watchLeaks).
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => globalThis.__sluurpLeaks())).toEqual([]);
});

test("every story's play passes, run as the kit's test suite", async ({ page }) => {
  test.setTimeout(180_000);
  await openKit(page);
  await pick(page, "Button");
  await page.getByRole("radio", { name: "Test" }).click();
  await page.getByRole("button", { name: "Run suite" }).click();
  const verdict = page.getByText(/^(PASSED|FAILED)$/);
  await expect(verdict).toBeVisible({ timeout: 150_000 });
  const failed = await page.locator("[data-kit-suite]").getByRole("row").filter({ hasText: "✗" }).allTextContents();
  expect(failed.map((f) => f.replace(/\s+/g, " ").trim())).toEqual([]);
  await expect(verdict).toHaveText("PASSED");
});

test("a control changes the component, and the code says what is on show", async ({ page }) => {
  const errors = watch(page);
  await openKit(page);
  await pick(page, "Button");
  await page.getByRole("radio", { name: "Playground" }).click();
  await page.locator("#control-children").fill("Book a time");
  // Drawn in the Playground's frame, from the same code as Code, the control's value set as its signal.
  const canvas = page.frameLocator("iframe").first().locator("body");
  await expect(canvas.getByRole("button", { name: "Book a time" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the notifications stack fans out when pressed and folds back", async ({ page }) => {
  await openKit(page);
  await pick(page, "Notifications Stack");
  const canvas = page.locator("[data-canvas]").first();
  const second = canvas.getByRole("button", { name: /Payment failed/ });
  await expect(second).toHaveCount(0);
  await canvas.getByRole("button", { name: /Checkout funnel is leaking/ }).click();
  await expect(second).toBeVisible();
  await canvas.getByRole("button", { name: "Show less" }).click();
  await expect(second).toHaveCount(0);
});

test("a questionnaire asks a later question only when an answer calls for it, and keeps the page still", async ({ page }) => {
  await openKit(page);
  await pick(page, "Questionnaire");
  const canvas = page.locator("[data-canvas]").first();
  await expect(canvas.getByText("Question 1 of 3")).toBeVisible();
  await canvas.getByRole("button", { name: "Next" }).click();
  await expect(canvas.getByRole("alert")).toHaveText("Choose an answer to go on.");
  // An answer picked leaves the page where it was: nothing redrawn under it.
  const choice = canvas.getByText("They will bring a packed lunch.");
  const before = await choice.boundingBox();
  await choice.click();
  expect((await choice.boundingBox())?.y).toBeCloseTo(before.y, 0);
  await canvas.getByRole("button", { name: "Next" }).click();
  await expect(canvas.getByText("Question 2 of 3")).toBeVisible();
});

test("a Smart Table sorts, searches, and sums up what is ticked", async ({ page }) => {
  await openKit(page);
  await pick(page, "Smart Table");
  const table = page.locator("[data-canvas]").first();
  const first = () => table.locator("tbody tr").first().locator("td").nth(1);
  await expect(first()).toHaveText("Museum");
  await table.getByRole("button", { name: "Trip", exact: true }).click();
  await expect(first()).toHaveText("Castle");
  await table.getByRole("button", { name: "Trip", exact: true }).click();
  await expect(first()).toHaveText("Zoo");
  await expect(table.locator("tfoot")).toContainText("0 selected");
  await table.locator("tbody tr").first().getByRole("checkbox").click();
  await expect(table.locator("tfoot")).toContainText("1 selected");
  await expect(table.locator("tfoot")).toContainText("€28.00");
  await table.getByRole("searchbox").fill("castle");
  await expect(table.locator("tbody tr")).toHaveCount(1);
});

test("an app's own components are listed under Custom, and run in the Playground", async ({ page }) => {
  const errors = watch(page);
  await openKit(page);
  await page.getByPlaceholder("Find a component").fill("Gradient");
  await expect(page.locator("[data-component-tree]")).toContainText("Gradient Button");
  await pick(page, "Gradient Button");
  // The props folded unless opened.
  const props = page.getByRole("button", { name: /Props/ });
  if ((await props.getAttribute("aria-expanded")) !== "true") await props.click();
  await expect(page.getByText("Where the gradient starts and ends.")).toBeVisible();
  await expect(page.locator("pre").first()).toContainText('import { GradientButton } from "/components/gradient-button.tsx"');
  await page.getByRole("button", { name: "Open in the Playground" }).first().click();
  const frame = page.frameLocator("iframe").first();
  await expect(frame.getByRole("button", { name: "Book the trip" })).toBeVisible();
  expect(errors).toEqual([]);
});

/** The props table closed if it was left open (it is remembered), so the examples are in view. */
const closeProps = async (page) => {
  const props = page.getByRole("button", { name: /Props/ }).first();
  if ((await props.getAttribute("aria-expanded")) === "true") await props.click();
};

test("a control given a signal writes back to it: a slider moves, a checkbox ticks, a toggle presses", async ({ page }) => {
  await openKit(page);
  await pick(page, "Slider");
  // The examples sit under the props table, which is closed if it was left open.
  await closeProps(page);
  const thumb = page.locator("[data-canvas]").first().getByRole("slider");
  const before = Number(await thumb.getAttribute("aria-valuenow"));
  await thumb.focus();
  await page.keyboard.press("ArrowRight");
  await expect(thumb).toHaveAttribute("aria-valuenow", String(before + 1));
  await pick(page, "Checkbox");
  await closeProps(page);
  const box = page.locator("[data-canvas]").first().getByRole("checkbox");
  await expect(box).toHaveAttribute("aria-checked", "true");
  await box.click();
  await expect(box).toHaveAttribute("aria-checked", "false");
  await pick(page, "Toggle");
  await closeProps(page);
  const toggle = page.locator("[data-canvas]").first().getByRole("button", { name: "Live" });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});
