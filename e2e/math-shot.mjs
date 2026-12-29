// A Pages line with inline math, painted by client/pages/inline.ts: node math-shot.mjs out.png
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 900, height: 240 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://localhost:8091/_/");
await page.waitForTimeout(3000);
await page.evaluate(async () => {
  const { paint, mathInto } = await import("/sluurp-pages/inline.ts");
  document.body.innerHTML = '<div style="padding:32px;font:18px/1.6 Inter,sans-serif;background:#fff;color:#111"><p id="a"></p><div id="b" style="text-align:center;font-size:20px"></div><p id="c"></p></div>';
  paint(document.getElementById("a"), "Inline math like $e^{i\\pi} + 1 = 0$ appears within text, and $5 and $6 stay money.", undefined, false);
  mathInto(document.getElementById("b"), "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}", true);
  paint(document.getElementById("c"), "A broken one: $\\frac{1}{$ shows as written.", undefined, false);
  await new Promise((r) => setTimeout(r, 1500));
});
await page.screenshot({ path: process.argv[2] });
console.log(errors.join("\n") || "no errors");
await browser.close();
