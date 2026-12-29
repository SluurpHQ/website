import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, SUPERUSER, boot } from "../support/server.js";

/**
 * A component's tests in a file of their own, `name.tests.tsx`, beside its stories: each export is the play of the
 * story exported under the same name. The stories (the Docs' examples) are never touched to add a test.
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
files["components/stat-card.tests.tsx"] = `import { expect, within } from "sluurp/test";

export const Down = {
  play: async ({ canvasElement }) => {
    await expect(within(canvasElement).getByText("Absences")).toBeVisible();
  },
};
`;

let app;
test.beforeAll(async () => {
  app = await boot({ files });
});
test.afterAll(async () => app?.stop());

test("a tests file's plays run as the stories' own, the stories untouched", async ({ page, request }) => {
  test.setTimeout(200_000);
  const index = await (await request.get(`${app.url}/_/stories-index.json`)).json();
  expect(index.find((i) => i.path === "/components/stat-card.stories.tsx")?.tests).toBe(true);
  expect(index.find((i) => i.path === "/components/gradient-button.stories.tsx")?.tests).toBe(false);

  await page.goto(`${app.url}/_/`);
  await page.getByLabel("Email").fill(SUPERUSER.email);
  await page.getByLabel("Password").fill(SUPERUSER.password);
  await page.getByRole("button", { name: "Login" }).click();
  await page.getByRole("button", { name: "Storyboard" }).click();
  await expect(page.locator("[data-component-tree] nav button").first()).toBeVisible();
  await page.getByPlaceholder("Find a component").fill("Stat Card");
  await page.locator("[data-component-tree] nav button", { hasText: /^Stat Card$/ }).first().click();
  await page.getByRole("radio", { name: "Test" }).click();
  await page.getByRole("button", { name: "Run suite" }).click();
  await expect(page.getByText(/^(PASSED|FAILED)$/)).toBeVisible({ timeout: 150_000 });
  // The play from the tests file was run, as Stat Card's "Down", and passed.
  const row = page.locator("[data-kit-suite] tr").filter({ hasText: "Stat Card" }).filter({ hasText: "Down" });
  await expect(row).toHaveCount(1);
  await expect(row).toContainText("✓");
  expect(readFileSync(join(APP, "components/stat-card.stories.tsx"), "utf8")).not.toContain("play");
});
