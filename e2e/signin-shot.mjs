// The admin's sign-in screen rendered on its own, for a look: node signin-shot.mjs out.png
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
await page.goto("http://localhost:8091/_/");
await page.waitForTimeout(4000);
const info = await page.evaluate(async () => {
  const { signal } = await import("/sluurp-reactive.js");
  const { mount } = await import("/sluurp-ui.js");
  const { SignIn } = await import("/_/screens/sign-in.tsx");
  document.body.innerHTML = '<div id="t"></div>';
  mount("#t", () => SignIn({ mode: signal("login"), email: signal(""), password: signal(""), error: signal(""), busy: signal(false), installed: signal(true), project: signal("default"), submit: () => {}, mark: "", code: signal(""), awaitingCode: () => false }));
  await new Promise((r) => setTimeout(r, 800));
  const card = document.querySelector("[data-slot=card]");
  return { card: card?.getAttribute("class") ?? "no card", html: document.querySelector("#t")?.innerHTML.slice(0, 300) };
});
console.log(JSON.stringify(info, null, 1));
await page.screenshot({ path: process.argv[2] });
await browser.close();
