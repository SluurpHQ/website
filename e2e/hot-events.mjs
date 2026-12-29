// What the hot reload stream says when a file changes: node hot-events.mjs business.css
import { readFileSync, writeFileSync } from "node:fs";
const rel = process.argv[2] ?? "business.css";
const file = new URL(`../${rel}`, import.meta.url);
const res = await fetch("http://localhost:8095/_sluurp/hot");
const reader = res.body.getReader();
const before = readFileSync(file, "utf8");
setTimeout(() => writeFileSync(file, before + " "), 800);
setTimeout(() => writeFileSync(file, before), 2500);
const end = Date.now() + 4500;
let text = "";
while (Date.now() < end) {
  const { value, done } = await Promise.race([reader.read(), new Promise((ok) => setTimeout(() => ok({ value: null }), 300))]);
  if (done) break;
  if (value) text += new TextDecoder().decode(value);
}
console.log(text.split("\n").filter((l) => /^(event|data|id):/.test(l)).join("\n"));
process.exit(0);
