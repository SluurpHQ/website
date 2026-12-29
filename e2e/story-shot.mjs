// A story's playground with its Code tab, as a picture: node story-shot.mjs reviewpanel out.png
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
await page.goto(`http://localhost:8091/_/#/storyboard/${process.argv[2]}/playground`);
await page.waitForTimeout(5000);
for (const role of ["tab", "radio", "button"]) {
  const code = page.getByRole(role, { name: "Code", exact: true });
  if (await code.count()) { await code.first().click(); break; }
}
await page.waitForTimeout(2500);
await page.screenshot({ path: process.argv[3] });
console.log(errors.join("\n") || "no errors");
await browser.close();
