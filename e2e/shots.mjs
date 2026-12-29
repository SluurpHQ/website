// Screenshots for the docs, of the admin on a local server (with --admin-auto-login).
// Usage: node shots.mjs [base] — writes ../docs-img/*.png at 1280×800, 2x.
import { chromium } from "@playwright/test";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const base = process.argv[2] ?? "http://localhost:8091";
const out = resolve(import.meta.dirname, "..", "docs-img");
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const shot = async (name, hash, act) => {
  // A page of its own: a hash alone would not open another screen.
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: "light" });
  await page.goto(`${base}/_/#/${hash}`);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(2500);
  if (act) await act(page);
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/${name}.png` });
  await page.close();
  console.log(name);
};

await shot("storyboard-docs", "storyboard/button/docs");
await shot("storyboard-playground", "storyboard/button/playground");
await shot("storyboard-test", "storyboard/dialog/test", async (p) => {
  await p.getByRole("button", { name: /^Run$/ }).first().click().catch(() => {});
  await p.waitForTimeout(4000);
});
await shot("hawkeye-frames", "hawkeye");
await shot("hawkeye-graph", "hawkeye?view=graph", async (p) => p.waitForTimeout(2500));
await browser.close();
