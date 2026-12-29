// How an example's box in the Storyboard's Docs grows as it loads: when it shows, and its height over time.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const t0 = Date.now();
await page.goto("http://localhost:8091/_/#/storyboard/button/docs");
let last = null;
for (let i = 0; i < 80; i++) {
  const s = await page.evaluate(() => {
    const title = [...document.querySelectorAll("main *")].find((e) => e.childElementCount === 0 && e.textContent.trim() === "Destructive");
    if (!title) return "no example yet";
    const box = title.parentElement?.nextElementSibling ?? title.closest("section")?.querySelector("iframe, div");
    const r = box?.getBoundingClientRect();
    const del = [...document.querySelectorAll("button, iframe")].find((b) => b.textContent?.trim() === "Delete");
    return `box ${box?.tagName.toLowerCase()} ${Math.round(r?.height ?? 0)}px, button ${del ? "drawn" : "not yet"}`;
  });
  if (s !== last) console.log(`${Date.now() - t0}ms ${s}`);
  last = s;
  await page.waitForTimeout(100);
}
await browser.close();
