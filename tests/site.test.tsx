import { expect, test } from "sluurp/test";

test("the landing page leads to the docs", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("in one binary");
  await page.getByRole("link", { name: "Get started" }).first().click();
  await expect(page).toHaveTitle("Getting started · Sluurp");
  await expect(page.locator("aside nav").getByRole("link").first()).toHaveText("Getting started");
});

test("the docs list every page, and the next one follows", async ({ page }) => {
  await page.goto("/docs/getting-started");
  await expect(page.locator("pre.code .prompt").first()).toHaveText("$");
  await page.locator(".doc-pager").getByRole("link", { name: /Next/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Project structure");
});

test("the license page states the MIT license", async ({ page }) => {
  await page.goto("/license");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("License");
  await expect(page.getByText("MIT License").first()).toBeVisible();
});

test("the API answers as nobody, and as the superuser", async ({ request, admin }) => {
  expect((await request.get("/api/health")).ok).toBe(true);
  expect((await request.get("/api/collections")).status).toBe(403);
  expect((await admin.get("/api/collections")).ok).toBe(true);
});
