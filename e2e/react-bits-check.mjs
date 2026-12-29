// The react-bits example: a React component (MicroSlats, unchanged) inside a Sluurp page.
import { chromium } from "@playwright/test";
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning" || m.text().startsWith("[dbg]")) errors.push(`${m.type()}: ${m.text()}`); });
await page.goto(process.argv[2] ?? "http://localhost:8097/");
await page.waitForTimeout(4000);
const state = () => page.evaluate(() => {
  const c = document.querySelector("canvas");
  const host = document.querySelector("sluurp-react");
  return { host: !!host, canvas: c ? `${c.width}x${c.height}` : "none", inner: host?.innerHTML.slice(0, 160) };
});
console.log("first", JSON.stringify(await state()));
await page.screenshot({ path: process.argv[3] ?? "react-bits.png" });
// A Sluurp signal given as a prop: the React component renders again with it.
await page.getByRole("slider", { name: "Gap" }).focus();
for (let i = 0; i < 6; i++) await page.keyboard.press("ArrowRight");
await page.waitForTimeout(1500);
const pixel = await page.evaluate(() => {
  const c = document.querySelector("canvas");
  const gl = c.getContext("webgl2", { preserveDrawingBuffer: true });
  return gl ? "webgl2" : "none";
});
console.log("after colour", JSON.stringify(await state()), pixel);
await page.screenshot({ path: (process.argv[3] ?? "react-bits.png").replace(".png", "-green.png") });
// React state, and a child written in Sluurp's JSX inside a React component.
const counter = page.getByRole("button", { name: /Clicked/ });
console.log("counter", (await counter.textContent())?.trim());
await counter.click();
await counter.click();
await page.waitForTimeout(300);
console.log("counter", (await counter.textContent())?.trim());
console.log(errors.slice(0, 10).join("\n"));
await browser.close();
