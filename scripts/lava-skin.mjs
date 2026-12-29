// The header's skin: white blobs drifting slowly, melting into each other and parting like a lava lamp. One tile as
// wide as a wide screen and as tall as the header, so nothing is seen to repeat; each blob on a path, at a speed and
// at a point in it of its own, so none move together. Drawn again a tile to either side, for the seam. Writes
// lava-skin.svg.
//
//   node scripts/lava-skin.mjs
import { writeFileSync } from "node:fs";

const W = 1920;
const H = 72;
let seed = 11;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const r = (a, b) => a + rand() * (b - a);
const f = (v) => v.toFixed(1);

// A slow wander around where the blob is: a closed loop of a few points, smoothed, flatter than wide (the header is).
const loop = (reach) => {
  const n = 4 + Math.floor(r(0, 3));
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2 + r(-0.6, 0.6);
    const d = reach * r(0.35, 1);
    return [Math.cos(a) * d * r(1, 2.2), Math.sin(a) * d * 0.55];
  });
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const start = mid(pts[n - 1], pts[0]);
  let d = `M${f(start[0])} ${f(start[1])}`;
  for (let i = 0; i < n; i++) {
    const m = mid(pts[i], pts[(i + 1) % n]);
    d += `Q${f(pts[i][0])} ${f(pts[i][1])} ${f(m[0])} ${f(m[1])}`;
  }
  return d + "Z";
};

const blobs = Array.from({ length: 48 }, () => {
  const big = rand() < 0.35;
  const rad = big ? r(8, 14) : r(3, 7.5);
  const dur = r(30, 80);
  const pulse = r(14, 34);
  return { x: r(0, W), y: r(10, H - 10), rad, path: loop(big ? r(12, 22) : r(16, 30)), dur, at: r(0, dur), back: rand() < 0.5, pulse, pulseAt: r(0, pulse) };
});

const blob = (b) =>
  `<circle r="${f(b.rad)}" transform="translate(${f(b.x)} ${f(b.y)})">` +
  `<animateMotion dur="${f(b.dur)}s" begin="-${f(b.at)}s" repeatCount="indefinite" path="${b.path}"${b.back ? ' keyPoints="1;0" keyTimes="0;1" calcMode="linear"' : ""}/>` +
  `<animate attributeName="r" dur="${f(b.pulse)}s" begin="-${f(b.pulseAt)}s" repeatCount="indefinite" values="${f(b.rad)};${f(b.rad * 1.25)};${f(b.rad)}" keyTimes="0;.5;1" calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"/>` +
  `</circle>`;

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` +
  `<defs>` +
  // Blurred, then the alpha cut sharp: blobs close together run into one, and part with a neck. Over the whole tile:
  // measured from the blobs, the region clipped those that had drifted out of where they started.
  `<filter id="goo" filterUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}"><feGaussianBlur stdDeviation="4"/><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9"/></filter>` +
  `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .07 0"/></filter>` +
  `</defs>` +
  `<g opacity=".1"><g filter="url(#goo)" fill="white"><g id="b">${blobs.map(blob).join("")}</g><use href="#b" x="-${W}"/><use href="#b" x="${W}"/></g></g>` +
  `<rect width="${W}" height="${H}" filter="url(#grain)"/>` +
  `</svg>\n`;
writeFileSync(new URL("../lava-skin.svg", import.meta.url), svg);
console.log(`lava-skin.svg: ${blobs.length} blobs, ${svg.length} bytes`);
