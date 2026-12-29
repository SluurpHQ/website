// The Storyboard's list of categories, as a picture: node storyboard-list.mjs out.png
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://localhost:8091/_/#/storyboard");
await page.waitForTimeout(4500);
// Back to the categories, if a component's category is open.
const back = page.getByRole("button", { name: "Back to the categories" });
if (await back.count()) await back.click();
await page.waitForTimeout(500);
const list = page.locator("[data-component-tree]");
await list.screenshot({ path: process.argv[2] });
await browser.close();
