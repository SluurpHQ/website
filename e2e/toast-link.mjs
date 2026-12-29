// A "Navigate to" toast's link, pressed: does a new tab open?
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
await page.goto("http://localhost:8091/_/#/hawkeye");
await page.waitForTimeout(5000);
await page.evaluate(async () => { const { toastLink } = await import("/_/store.ts"); toastLink("Navigate to", "http://localhost:8091/#pricing"); });
await page.waitForTimeout(800);
const link = page.getByRole("link", { name: "http://localhost:8091/#pricing" });
console.log("links:", await link.count());
const opened = context.waitForEvent("page", { timeout: 3000 }).then((p) => `new tab: ${p.url()}`).catch(() => "no new tab");
await link.first().click();
console.log(await opened, "| this tab:", page.url());
await browser.close();
