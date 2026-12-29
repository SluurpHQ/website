// The code the Storyboard's Code tab shows for a story: node story-code.mjs reviewpanel
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`http://localhost:8091/_/#/storyboard/${process.argv[2]}/playground?tab=code`);
await page.waitForTimeout(5000);
await page.getByRole("tab", { name: "Code" }).click().catch(() => {});
await page.getByRole("radio", { name: "Code" }).click().catch(() => {});
await page.waitForTimeout(1500);
const text = await page.evaluate(() => {
  const ed = document.querySelector("[data-code] textarea, textarea[data-code], .cm-content, [contenteditable][data-code]") ?? [...document.querySelectorAll("textarea")].pop();
  return ed ? (ed.value ?? ed.textContent) : "no editor";
});
console.log(text.split("\n").map((l, i) => `${String(i + 1).padStart(3)} ${l}`).join("\n"));
await browser.close();
