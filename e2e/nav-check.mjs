// Clicks through the admin sidebar of a local server and says which screen shows after each click.
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://localhost:8091";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto(`${base}/_/#/system`);
await page.waitForTimeout(3000);
for (const name of ["Logs", "Backups", "Jobs", "SQL", "Settings", "System", "Jobs"]) {
  await page.locator("[data-sidebar=menu-button], [data-slot=sidebar-menu-button], aside a, aside button, nav a, nav button").filter({ hasText: new RegExp(`^${name}$`) }).first().click();
  await page.waitForTimeout(1200);
  const title = await page.locator("main header h1, header.bar h1").first().textContent().catch(() => "?");
  console.log(name.padEnd(9), "→", (title ?? "").trim(), page.url().split("#")[1]);
}
console.log(errors.slice(0, 8).join("\n"));
await browser.close();
