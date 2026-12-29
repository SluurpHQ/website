// A page with inline math and an equation block, made through the API and shown in the admin's Pages.
import { chromium } from "@playwright/test";
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
await page.goto("http://localhost:8091/_/#/system");
await page.waitForTimeout(3000);
const id = await page.evaluate(async () => {
  const token = JSON.parse(localStorage.getItem("sluurp.admin.auth.default") ?? "{}").token;
  const made = await fetch("/api/pages?project=default", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify({ name: "Math that renders" }) }).then((r) => r.json());
  const r = await fetch(`/api/pages/${made.id}?project=default`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({
      blocks: [
        { id: "a1", type: "text", text: "Inline math like $e^{i\\pi} + 1 = 0$ appears within text. Type $...$ to insert an inline equation." },
        { id: "a2", type: "math", text: "\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}" },
        { id: "a3", type: "text", text: "Type $$ in a new line and press Enter to create a block equation." },
      ],
    }),
  });
  const out = await r.json();
  return out.id ?? made.id ?? JSON.stringify(out);
});
console.log("page", id);
await page.goto("http://localhost:8091/");
await page.waitForTimeout(2500);
if (await page.getByLabel(/email/i).count()) {
  await page.getByLabel(/email/i).fill("edna@springfield.k12.us");
  await page.getByRole("button", { name: /continue/i }).click();
  await page.waitForTimeout(800);
  await page.getByLabel(/password/i).fill("springfield123");
  await page.getByRole("button", { name: /sign in|continue/i }).click();
  await page.waitForTimeout(2500);
}
await page.goto(`http://localhost:8091/#/pages/${id}`);
await page.waitForTimeout(4000);
await page.screenshot({ path: process.argv[2] });
console.log(errors.slice(0, 8).join("\n") || "no errors");
await browser.close();
