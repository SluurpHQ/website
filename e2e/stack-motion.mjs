// The notification stack fanned out, then folded: each card's top and opacity every 50 ms, to compare the two.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
await page.goto("http://localhost:8091/_/#/storyboard/notifications-stack/docs");
await page.waitForTimeout(5000);
const sample = () => page.evaluate(() => {
  const list = document.querySelector("li[data-id]")?.parentElement;
  if (!list) return "no list";
  const top = list.getBoundingClientRect().top;
  return [...list.querySelectorAll(":scope > li")].map((li) => `${Math.round(li.getBoundingClientRect().top - top)}/${(+getComputedStyle(li).opacity).toFixed(1)}`).join(" ") + ` h${Math.round(list.getBoundingClientRect().height)}`;
});
const record = async (label) => {
  const out = [];
  for (let i = 0; i < 14; i++) { out.push(await sample()); await page.waitForTimeout(50); }
  console.log(label);
  out.forEach((s, i) => console.log(`  ${i * 50}ms ${s}`));
};
const card = page.locator("li[data-id] [data-card]").first();
await card.click();
await record("fan out");
await page.waitForTimeout(800);
await page.getByRole("button", { name: /Show less/ }).first().click();
await record("fold");
await browser.close();
