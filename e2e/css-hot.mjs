// Does an edit to business.css reach an open Business page without a reload?
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
const file = new URL("../business.css", import.meta.url);
const browser = await chromium.launch();
const page = await browser.newPage();
const said = [];
page.on("console", (m) => { if (/hot|sluurp/i.test(m.text())) said.push(m.text().slice(0, 140)); });
page.on("request", (r) => { if (r.url().includes("_sluurp/hot") || r.url().includes(".css")) said.push(`req ${r.url().replace("http://localhost:8095", "")}`); });
await page.goto("http://localhost:8095/business");
await page.waitForTimeout(3000);
await page.evaluate(() => { window.__still = true; });
const before = readFileSync(file, "utf8");
writeFileSync(file, before + "\n.plus-hot-probe { order: 7; }\n");
await page.waitForTimeout(2500);
const got = await page.evaluate(() => {
  const el = document.createElement("div");
  el.className = "plus-hot-probe";
  document.body.append(el);
  return { order: getComputedStyle(el).order, sameTab: window.__still === true };
});
writeFileSync(file, before);
console.log(JSON.stringify(got));
console.log(said.slice(-12).join("\n"));
await browser.close();
