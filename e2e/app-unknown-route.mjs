// MikroSchool at an address that is no screen of its own: it goes to the overview, the address too.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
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
for (const at of ["#pricing", "#/nothing-here", "#/classes"]) {
  await page.goto(`http://localhost:8091/${at}`);
  await page.waitForTimeout(1500);
  console.log(at.padEnd(16), "→", "#" + page.url().split("#")[1]);
}
await browser.close();
