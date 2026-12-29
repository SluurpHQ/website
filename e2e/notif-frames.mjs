// The notification stack's story: Notify pressed, the cards' places every 60 ms, and a picture at the end.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://localhost:8091/_/#/storyboard/notifications-stack/docs");
await page.waitForTimeout(4000);
const root = page.locator("main");
const notify = root.getByRole("button", { name: "Notify" }).first();
console.log("notify buttons:", await root.getByRole("button", { name: "Notify" }).count());
const cards = () => page.evaluate(() => {
  const btn = [...document.querySelectorAll("main button")].find((b) => b.textContent.trim() === "Notify");
  const list = btn?.closest("div")?.parentElement?.querySelector("ol, ul");
  return [...(list?.querySelectorAll(":scope > li") ?? [])].map((li) => {
    const r = li.getBoundingClientRect();
    return `${Math.round(r.top)}/${getComputedStyle(li).opacity.slice(0, 4)}`;
  }).join(" ");
});
await notify.scrollIntoViewIfNeeded();
console.log("before", await cards());
await notify.click();
for (let i = 0; i < 12; i++) {
  console.log(`${i * 60}ms`, await cards());
  await page.waitForTimeout(60);
}
await notify.screenshot({ path: process.argv[2] }).catch(() => {});
const box = await notify.evaluate((b) => { const r = b.closest("div").parentElement.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height + 200 }; });
await page.screenshot({ path: process.argv[2], clip: box });
await browser.close();
