// The admin's account menu, dark, at 125%: a picture of it, and its separators measured.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.25, colorScheme: "dark" });
await page.goto("http://localhost:8091/_/#/system");
await page.waitForTimeout(4000);
await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
await page.getByText("you@example.com").first().click();
await page.waitForTimeout(800);
const menu = page.locator("[role=menu]").first();
console.log(JSON.stringify(await menu.evaluate((m) => [...m.querySelectorAll("[role=separator]")].map((s) => { const r = s.getBoundingClientRect(); const cs = getComputedStyle(s); return { top: r.top, h: r.height, bg: cs.backgroundColor, borders: [cs.borderTopWidth, cs.borderBottomWidth], margin: [cs.marginTop, cs.marginBottom] }; }))));
const box = await menu.boundingBox();
await page.screenshot({ path: process.argv[2] ?? "menu.png", clip: { x: box.x, y: box.y, width: box.width, height: Math.min(box.height, 160) } });
await browser.close();
