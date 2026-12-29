import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, boot } from "../support/server.js";

/**
 * Two kits on one page (the two-kits example): Sluurp's own Dialog, and in it a DropdownMenu the app copied
 * with `sluurp add kit/dropdown-menu --as ui`. They share core's layer stack, so the menu opens over the
 * dialog, one Escape closes only the menu, a click elsewhere in the dialog closes the menu and not the dialog.
 */

const APP = join(EXAMPLES, "two-kits/app");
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

test("a copied, renamed and restyled button sits beside the built-in one, each with its own look", async ({ page }) => {
  await page.goto(app.url);
  const core = page.getByRole("button", { name: "Open the dialog" });
  const mine = page.getByRole("button", { name: "Brand button" });
  await expect(core).toHaveClass(/rounded-md/);
  await expect(core).toHaveClass(/bg-primary/);
  await expect(mine).toHaveClass(/rounded-full/);
  await expect(mine).toHaveClass(/from-violet-600/);
  const look = (b) => b.evaluate((e) => [getComputedStyle(e).borderTopLeftRadius, getComputedStyle(e).backgroundImage]);
  const [coreRadius, coreImage] = await look(core);
  const [mineRadius, mineImage] = await look(mine);
  expect(coreImage).toBe("none");
  expect(mineImage).toContain("gradient");
  expect(parseFloat(mineRadius)).toBeGreaterThan(parseFloat(coreRadius));
  if (process.env.SHOT) await page.locator("main").screenshot({ path: process.env.SHOT });
  await mine.click();
  await core.click();
  await expect(page.getByRole("dialog").locator("output")).toHaveText("Mine pressed");
});

test("a copied menu and the built-in dialog behave as one kit", async ({ page }) => {
  await page.goto(app.url);
  await page.getByRole("button", { name: "Open the dialog" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Who can see it" }).click();
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Who can see it" }).click();
  await expect(menu).toBeVisible();
  await dialog.getByRole("heading", { name: "Share" }).click();
  await expect(menu).toBeHidden();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Who can see it" }).click();
  await page.getByRole("menuitem", { name: "Only me" }).click();
  await expect(dialog.locator("output")).toHaveText("Only me");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});
