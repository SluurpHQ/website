// The plugins' docs, read from their registry by scripts/plugin_docs.py (run it first): pages of /docs like any,
// in the sidebar and found by the docs search.
import { expect, test } from "sluurp/test";

test("a plugin's doc is found by the docs search and opened at its heading", async ({ page }) => {
  await page.goto("/docs/getting-started");
  await expect(page.locator(".docs-side nav a.doc-link", { hasText: "Hawkeye" }).first()).toBeAttached();
  await page.getByText("Search docs…").first().click();
  // Words only Hawkeye's doc has.
  const search = page.getByRole("combobox");
  await search.fill("clicks hovers typing scrolling");
  await expect(page.getByRole("listbox")).toContainText("Frames kept in step");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/docs\/hawkeye#frames-kept-in-step$/);
  await expect(page.getByRole("heading", { name: "Frames kept in step" })).toBeVisible();
});

test("a plugin's doc is in llms-full.txt", async ({ request }) => {
  const full = await (await request.get("/llms-full.txt")).text();
  expect(full).toContain('<page url="/docs/hawkeye"');
  expect(full).toContain("one frame happens in all of them");
});
