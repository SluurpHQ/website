import { expect, test } from "@playwright/test";
import { WEBSITE, start } from "../support/server.js";

/**
 * The Sluurp website (its own repository, beside this one), a Sluurp app: a `.tsx` landing page,
 * Markdown docs in a folder layout that builds its sidebar from their
 * frontmatter, and an island inside a Markdown page.
 */

let server;
test.beforeAll(async () => {
  server = await start({ app: WEBSITE });
});
test.afterAll(async () => server?.stop());

test("the landing page, and docs in Markdown with a sidebar made of them", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.url}/`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("made easy");

  await page.getByRole("link", { name: "Get started" }).first().click();  // the hero's; the closing one is the same
  await expect(page).toHaveTitle("Getting started · Sluurp");
  const sidebar = page.locator("aside nav");
  // Every Markdown page, in its section, in its order.
  await expect(sidebar.getByRole("link")).toHaveText([
    "Getting started", "An app's shape", "Why SQLite", "Compared with other tools", "What's new",
    "Your first component", "Signals", "Showing and hiding", "Lists", "Events and forms", "Props and children", "Loading data", "Coming from React, Vue, Svelte or Solid",
    "Collections and rules", "Browser client", "Rules", "Drafts and publishing", "REST API", "OpenAPI and client generators", "Sign-in and users", "Files and images",
    "Realtime", "Sync", "History and AS OF", "Batches and reasons", "Search by meaning", "Migrations", "Existing SQLite databases",
    "Functions and \"use server\"", "The server library", "Hooks and events", "Scheduled jobs", "Mail", "Server components and islands", "Agents", "AI", "Coding agents (MCP)", "Payments and billing", "Plugins",
    "The UI framework", "Styling and Tailwind", "UI Kit", "Auto layout", "Styles and templates", "Views", "Your own components", "Storyboard", "Charts", "Pages", "Live views", "Translations", "Packages, bundles, budgets", "Hot reload", "Hawkeye",
    "Command line", "Admin UI", "Admin extensions", "Deploying", "Swarms", "Environments and secrets", "Static sites", "Security",
    "Testing", "Dev mode and production",
  ]);
  // A terminal shows its prompt, not a caption.
  await expect(page.locator("pre.code .prompt").first()).toHaveText("$ ");
  await page.locator(".doc-pager").getByRole("link", { name: /Next\s*An app's shape/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("An app’s shape");  // smart punctuation, as Markdown typesets it
  expect(errors).toEqual([]);
});

test("a lesson's example runs beside its code, follows an edit, says what is wrong, and resets", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.url}/docs/learn/signals`);
  const example = page.locator(".try-it").first();
  const result = example.frameLocator("iframe");
  await expect(result.getByRole("button")).toHaveText("Clicked 0 times");
  await result.getByRole("button").click();
  await expect(result.getByRole("button")).toHaveText("Clicked 1 time");

  const code = example.getByRole("textbox", { name: "Code" });
  await code.fill((await code.inputValue()).replace("Clicked", "Pressed"));
  await expect(result.getByRole("button")).toHaveText("Pressed 0 times");
  await code.fill((await code.inputValue()).replace("</Button>", "</Buton>"));
  await expect(example.getByRole("alert")).toContainText("closing tag");
  await example.getByRole("button", { name: "Reset" }).click();
  await expect(example.getByRole("alert")).toHaveCount(0);
  await expect(result.getByRole("button")).toHaveText("Clicked 0 times");

  // Side by side: the framework chosen beside Sluurp, the others hidden.
  await page.getByRole("radio", { name: "Vue" }).click();
  const shown = page.locator(".compare figure.code-block:visible figcaption");
  await expect(shown).toHaveText(["What you write", "What the compiler makes of it", "Vue", "Sluurp", "What you write", "What the compiler makes of it (simplified)"]);
  expect(errors).toEqual([]);
});

test("an island in a Markdown page wakes and draws what is typed", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(`${server.url}/docs/charts`);
  const island = page.locator("sluurp-island[src=chart-playground]");
  await expect(island).toHaveAttribute("data-hydrated", "");
  await island.getByRole("textbox").fill("avg total by category");
  // Read and drawn: a bar for each category.
  await expect(island.getByText("Beverages").first()).toBeVisible();
  await island.getByRole("textbox").fill("chart by nothing");
  await expect(island.getByText(/Not understood/)).toBeVisible();
  // The kit's charts over the same orders, drawn as each comes into view.
  const charts = page.locator("sluurp-island[src=kit-chart]");
  for (let i = 0; i < 3; i++) {
    await charts.nth(i).scrollIntoViewIfNeeded();
    await expect(charts.nth(i).locator("svg[role=img]")).toBeVisible();
  }
  expect(errors).toEqual([]);
});
