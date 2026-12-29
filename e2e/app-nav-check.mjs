// MikroSchool's sidebar on a local server, signed in from its fixtures: each click shows its page.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto("http://localhost:8091/");
await page.waitForTimeout(2500);
if (await page.getByLabel(/email/i).count()) {
  await page.getByLabel(/email/i).fill("edna@springfield.k12.us");
  await page.getByRole("button", { name: /continue/i }).click();
  await page.waitForTimeout(800);
  await page.getByLabel(/password/i).fill("springfield123");
  await page.getByRole("button", { name: /sign in|continue/i }).click();
  await page.waitForTimeout(2500);
}
for (const name of ["Classes", "Agenda", "Feeds", "Overview"]) {
  await page.locator("aside a, aside button, nav a, nav button").filter({ hasText: new RegExp(`^${name}$`) }).first().click().catch(() => {});
  await page.waitForTimeout(1500);
  console.log(name.padEnd(9), "→", page.url().split("#")[1], "|", (await page.locator("main h1").first().textContent().catch(() => "?"))?.trim());
}
await page.screenshot({ path: process.argv[2] ?? "app.png" });
console.log(errors.slice(0, 5).join("\n"));
await browser.close();
