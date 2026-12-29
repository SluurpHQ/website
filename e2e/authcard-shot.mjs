import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await page.goto("http://localhost:8091/_/#/storyboard/authcard/docs");
await page.waitForTimeout(5000);
await page.screenshot({ path: process.argv[2] });
await browser.close();
