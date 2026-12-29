// The Storyboard's Docs for the Date Picker: its calendar opened, whole, with no scrollbar.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(`${process.argv[2] ?? "http://localhost:8091"}/_/#/storyboard/date-picker/docs`);
await page.waitForTimeout(5000);
await page.getByRole("button", { name: /Pick a date/ }).first().click();
await page.waitForTimeout(1500);
const panel = await page.evaluate(() => {
  const d = document.querySelector("[role=dialog], [data-slot=popover-content]");
  return d ? { scrolls: d.scrollHeight > d.clientHeight + 1, height: d.clientHeight, content: d.scrollHeight } : "no panel";
});
console.log(JSON.stringify(panel));
await page.screenshot({ path: process.argv[3] ?? "datepicker.png" });
await browser.close();
