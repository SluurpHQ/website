// The Storyboard's Controls: typing in a text control keeps the field focused.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto("http://localhost:8091/_/#/storyboard/button/playground");
await page.waitForTimeout(4500);
const field = page.locator("[data-fields-flat] input[type=text], [data-fields-flat] input:not([type])").first();
await field.click();
await field.press("End");
await page.evaluate(() => {
  window.__field = document.activeElement;
  // Whoever takes the field off the page, said with the stack that did it.
  const tell = (what) => console.log(`[removed by ${what}]`, new Error().stack.split("\n").slice(2, 14).join("\n"));
  for (const [proto, names] of [[Node.prototype, ["removeChild", "replaceChild"]], [Element.prototype, ["remove", "replaceWith", "replaceChildren"]], [CharacterData.prototype, []]]) {
    for (const n of names) {
      const orig = proto[n];
      proto[n] = function (...a) {
        const before = window.__field?.isConnected;
        const out = orig.apply(this, a);
        if (before && !window.__field.isConnected) tell(n);
        return out;
      };
    }
  }
  const range = Range.prototype.deleteContents;
  Range.prototype.deleteContents = function () { const b = window.__field?.isConnected; const o = range.apply(this); if (b && !window.__field.isConnected) tell("Range.deleteContents"); return o; };
});
page.on("console", (m) => { if (m.text().startsWith("[removed") || m.text().startsWith("[rerun")) console.log(m.text()); });
await page.evaluate(() => { globalThis.__dbgReactive = true; });
await page.keyboard.type("a");
await page.waitForTimeout(150);
console.log(await page.evaluate(() => ({ sameElement: window.__field === document.querySelector("[data-fields-flat] input[type=text], [data-fields-flat] input:not([type])"), stillInPage: window.__field?.isConnected, active: document.activeElement?.tagName })));
await page.keyboard.type("bc", { delay: 120 });
await page.waitForTimeout(300);
const focused = await page.evaluate(() => {
  const a = document.activeElement;
  return a?.tagName === "INPUT" ? `still in the field: "${a.value}"` : `focus went to ${a?.tagName}`;
});
console.log(focused);
await browser.close();
