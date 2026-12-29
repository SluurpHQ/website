// The admin's script modules, as loaded, to a file: node modules.mjs out.txt
import { chromium } from "@playwright/test";
import { writeFileSync } from "node:fs";
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:8091/_/#/system");
await page.waitForTimeout(4000);
const list = await page.evaluate(() => performance.getEntriesByType("resource").map((e) => e.name.replace(location.origin, "")).filter((n) => /\.(js|ts|tsx)(\?|$)/.test(n)).sort());
const map = await page.evaluate(() => document.querySelector("script[type=importmap]")?.textContent ?? "");
writeFileSync(process.argv[2], list.join("\n") + "\n---\n" + map);
console.log(list.length);
await browser.close();
