import { expect, test } from "@playwright/test";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { EXAMPLES, boot } from "../support/server.js";

/**
 * The Todos Collab example (the todos example) with two people on it at once: what one adds, ticks,
 * unticks and removes, the other sees, and each can still change everything after the other has, and
 * after the list is put back underneath them (as the website's demo resets it every ten minutes).
 */

const APP = join(EXAMPLES, "todos/app");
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

const row = (page, title) => page.getByRole("listitem").filter({ hasText: title });
const box = (page, title) => row(page, title).getByRole("checkbox");

test("two people add, tick, untick and remove, each seeing the other", async ({ browser, request }) => {
  const [a, b] = await Promise.all([0, 1].map(async () => {
    const page = await (await browser.newContext()).newPage();
    await page.goto(`${app.url}/`);
    await expect(page.getByRole("heading", { name: "Todos Collab" })).toBeVisible();
    return page;
  }));
  const add = async (page, title) => {
    await page.getByPlaceholder("What needs doing?").fill(title);
    await page.getByRole("button", { name: "Add" }).click();
  };

  await add(a, "Milk");
  await add(b, "Bread");
  for (const p of [a, b]) {
    await expect(row(p, "Milk")).toBeVisible();
    await expect(row(p, "Bread")).toBeVisible();
  }

  // Ticked on one, unticked on the other, ticked again: each sees each change.
  await box(b, "Milk").click();
  await expect(box(a, "Milk")).toBeChecked();
  await box(a, "Milk").click();
  await expect(box(b, "Milk")).not.toBeChecked();
  await box(b, "Milk").click();
  await expect(box(a, "Milk")).toBeChecked();

  // Several quick changes, and the last one wins everywhere.
  for (let i = 0; i < 5; i++) await box(a, "Bread").click();
  await expect(box(a, "Bread")).toBeChecked();
  await expect(box(b, "Bread")).toBeChecked();

  // Removed on one, gone from both; the other's own changes still work.
  await row(a, "Milk").getByRole("button", { name: "Remove" }).click();
  for (const p of [a, b]) await expect(row(p, "Milk")).toHaveCount(0);
  await box(b, "Bread").click();
  await expect(box(a, "Bread")).not.toBeChecked();

  // Somebody who had the list open before, and comes back after the reset.
  const later = await browser.newContext();
  const c = await later.newPage();
  await c.goto(`${app.url}/`);
  await expect(row(c, "Bread")).toBeVisible();
  await c.close();

  // The list put back underneath them: every row replaced, as the demo's reset does.
  const headers = await app.auth(request);
  const all = await (await request.get(`${app.url}/api/collections/todos/records?perPage=200`, { headers })).json();
  for (const t of all.items) await request.delete(`${app.url}/api/collections/todos/records/${t.id}`, { headers });
  for (const title of ["Eggs", "Tea"]) await request.post(`${app.url}/api/collections/todos/records`, { headers, data: { title, done: false } });
  for (const p of [a, b]) {
    await expect(row(p, "Bread")).toHaveCount(0);
    await expect(row(p, "Eggs")).toBeVisible();
  }

  // And everything still works on what came back.
  await box(a, "Eggs").click();
  await expect(box(b, "Eggs")).toBeChecked();
  await box(b, "Eggs").click();
  await expect(box(a, "Eggs")).not.toBeChecked();
  await row(b, "Tea").getByRole("button", { name: "Remove" }).click();
  for (const p of [a, b]) await expect(row(p, "Tea")).toHaveCount(0);
  // The one who comes back: the rows kept in their browser give way to the list as it is, and work.
  const back = await later.newPage();
  await back.goto(`${app.url}/`);
  await expect(row(back, "Bread")).toHaveCount(0);
  await expect(row(back, "Tea")).toHaveCount(0);
  await box(back, "Eggs").click();
  await expect(box(a, "Eggs")).toBeChecked();
  await box(a, "Eggs").click();
  await expect(box(back, "Eggs")).not.toBeChecked();
  await row(back, "Eggs").getByRole("button", { name: "Remove" }).click();
  for (const p of [a, b, back]) await expect(row(p, "Eggs")).toHaveCount(0);
  await row(a, "Milk").count();
  await add(a, "Eggs");
  await expect(row(back, "Eggs")).toBeVisible();

  await a.reload();
  await expect(row(a, "Eggs")).toBeVisible();
  await expect(row(a, "Tea")).toHaveCount(0);
  await expect(box(a, "Eggs")).not.toBeChecked();
});
