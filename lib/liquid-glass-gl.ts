export type GlassSource = HTMLImageElement | HTMLCanvasElement | HTMLVideoElement;

export interface GlassLook {
  /** How much larger what is under it looks, as through a lens: 1 not at all. */
  magnify?: number;
  radius: number;
  bezel: number;
  thickness: number;
  ior: number;
  surface: "squircle" | "circle" | "concave" | "lip";
  frost: number;
  specular: number;
  dispersion: number;
  blur: number;
}

const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = p * 0.5 + 0.5; gl_Position = vec4(p, 0.0, 1.0); }`;

const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D tex;
uniform vec2 size;        // the glass, in css px
uniform vec2 at;          // its top left on the ground, in css px
uniform vec2 ground;      // the ground's size, css px
uniform vec4 cover;       // uv = (groundPx / ground) * cover.xy + cover.zw
uniform float radius, bezel, thickness, ior, frost, specular, dispersion, most, blur, magnify;
uniform int surface;

float sdRound(vec2 q, vec2 hs, float r){ vec2 d = abs(q) - hs + r; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r; }
float sq(float t){ return pow(1.0 - pow(1.0 - t, 4.0), 0.25); }
float height(float t){
  t = clamp(t, 0.0, 1.0);
  if (surface == 1) return sqrt(1.0 - (1.0 - t) * (1.0 - t));
  if (surface == 2) return 1.0 - sq(t);
  float s = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  if (surface == 3) return sq(t) * (1.0 - s) + (1.0 - sq(t)) * s;
  return sq(t);
}
vec3 look(vec2 px){ px = size * 0.5 + (px - size * 0.5) / max(magnify, 0.05); vec2 g = (at + px) / ground; return texture2D(tex, g * cover.xy + cover.zw).rgb; }
vec3 bent(vec2 px, vec2 d){ return vec3(look(px + d).r, look(px + d * (1.0 + dispersion)).g, look(px + d * (1.0 + dispersion * 2.0)).b); }
// The bent picture blurred as feGaussianBlur: 3x3 taps between texels, so the linear filter adds the rest.
vec3 soft(vec2 px, vec2 d){
  if (blur < 0.05) return bent(px, d);
  vec3 sum = vec3(0.0); float w = 0.0;
  for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) {
    vec2 o = vec2(float(i), float(j)) * blur * 1.2;
    float k = exp(-dot(o, o) / (2.0 * blur * blur));
    sum += bent(px + o, d) * k; w += k;
  }
  return sum / w;
}

void main(){
  vec2 px = vec2(v.x, 1.0 - v.y) * size;
  vec2 q = px - size * 0.5;
  float r = min(radius, min(size.x, size.y) * 0.5);
  float sd = sdRound(q, size * 0.5, r);
  if (sd > 0.5) { gl_FragColor = vec4(0.0); return; }
  float inside = -sd;
  // Outward direction: the distance field's slope.
  vec2 e = vec2(0.5, 0.0);
  vec2 n = normalize(vec2(sdRound(q + e.xy, size * 0.5, r) - sdRound(q - e.xy, size * 0.5, r), sdRound(q + e.yx, size * 0.5, r) - sdRound(q - e.yx, size * 0.5, r)) + 1e-6);
  float b = max(bezel, 1.0);
  float t = inside / b;
  // As the SVG maps: Snell's drift, normalised by the most of it, eased, scaled back.
  float e2 = 1.0 / 256.0;
  float a0 = max(0.0, t - e2), a1 = min(1.0, t + e2);
  float slope = (height(a1) - height(a0)) / (a1 - a0) * (thickness / b);
  float incident = atan(abs(slope));
  float refracted = asin(min(1.0, sin(incident) / ior));
  float drift = tan(incident - refracted) * (height(t) * thickness + thickness * 0.25) * sign(slope);
  float raw = drift / max(most, 1e-6);
  float m = t < 1.0 ? sign(raw) * pow(abs(raw), 0.45) : 0.0;
  vec2 d = -n * m * most * 0.5;
  vec3 c = soft(px, d);
  float f = dot(n, vec2(0.5, -0.866));
  float tt = t < 1.0 ? 1.0 - t : 0.0;
  float rim = (pow(max(f, 0.0), 2.0) * pow(tt, 4.0) + pow(max(-f, 0.0), 2.0) * pow(tt, 6.0) * 0.5) * specular;
  c = 1.0 - (1.0 - c) * (1.0 - min(rim, 1.0));
  c = mix(c, vec3(1.0), clamp(frost, 0.0, 1.0));
  float edge = clamp(0.5 - sd, 0.0, 1.0);
  gl_FragColor = vec4(c * edge, edge);
}`;

const SURFACES = { squircle: 0, circle: 1, concave: 2, lip: 3 } as const;

/** WebGL: GLSL. */
function webgl(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const shader = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[sluurp] glass shader:", gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram()!;
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "p");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const cache = new Map<string, WebGLUniformLocation | null>();
  const u = (n: string) => cache.get(n) ?? (cache.set(n, gl.getUniformLocation(prog, n)), cache.get(n)!);
  const stale = changes();

  return {
    draw(source: GlassSource, glass: HTMLElement, groundEl: HTMLElement, l: GlassLook) {
      const [w, h] = [glass.offsetWidth, glass.offsetHeight];
      if (!w || !h) return;
      const dpr = devicePixelRatio || 1;
      const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
      gl.viewport(0, 0, cw, ch);
      const sw = (source as HTMLVideoElement).videoWidth || (source as HTMLImageElement).naturalWidth || source.width;
      const sh = (source as HTMLVideoElement).videoHeight || (source as HTMLImageElement).naturalHeight || source.height;
      if (!sw || !sh) return;
      if (stale(source)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
      const [x, y, s] = whereOn(glass, groundEl);
      l = scaled(l, s);
      const [gw, gh] = [groundEl.clientWidth, groundEl.clientHeight];
      // The source rendered to cover the ground, as background-size: cover.
      const k = Math.max(gw / sw, gh / sh);
      const [vw, vh] = [(gw / k) / sw, (gh / k) / sh];
      gl.uniform2f(u("size"), w * s, h * s);
      gl.uniform2f(u("at"), x, y);
      gl.uniform2f(u("ground"), gw, gh);
      gl.uniform4f(u("cover"), vw, vh, (1 - vw) / 2, (1 - vh) / 2);
      gl.uniform1f(u("radius"), l.radius);
      gl.uniform1f(u("bezel"), l.bezel);
      gl.uniform1f(u("magnify"), l.magnify ?? 1);
      gl.uniform1f(u("thickness"), l.thickness);
      gl.uniform1f(u("ior"), l.ior);
      gl.uniform1f(u("frost"), l.frost);
      gl.uniform1f(u("specular"), l.specular);
      gl.uniform1f(u("dispersion"), l.dispersion);
      gl.uniform1i(u("surface"), SURFACES[l.surface] ?? 0);
      gl.uniform1f(u("most"), most(l));
      gl.uniform1f(u("blur"), l.blur);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    dispose() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}

const WGSL = /* wgsl */ `
struct U { size: vec2f, at: vec2f, ground: vec2f, pad: vec2f, cover: vec4f, radius: f32, bezel: f32, thickness: f32, ior: f32, frost: f32, specular: f32, dispersion: f32, surface: f32, most: f32, blur: f32, magnify: f32, p3: f32 };
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var tex: texture_2d<f32>;
struct V { @builtin(position) pos: vec4f, @location(0) v: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = array(vec2f(-1, -1), vec2f(1, -1), vec2f(-1, 1), vec2f(1, 1))[i];
  return V(vec4f(p, 0, 1), p * 0.5 + 0.5);
}
fn sdRound(q: vec2f, hs: vec2f, r: f32) -> f32 { let d = abs(q) - hs + r; return length(max(d, vec2f(0))) + min(max(d.x, d.y), 0.0) - r; }
fn sq(t: f32) -> f32 { return pow(1.0 - pow(1.0 - t, 4.0), 0.25); }
fn height(t0: f32) -> f32 {
  let t = clamp(t0, 0.0, 1.0);
  let s = t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
  if (u.surface == 1.0) { return sqrt(1.0 - (1.0 - t) * (1.0 - t)); }
  if (u.surface == 2.0) { return 1.0 - sq(t); }
  if (u.surface == 3.0) { return sq(t) * (1.0 - s) + (1.0 - sq(t)) * s; }
  return sq(t);
}
fn bent(px: vec2f, d: vec2f) -> vec3f { return vec3f(look(px + d).r, look(px + d * (1.0 + u.dispersion)).g, look(px + d * (1.0 + u.dispersion * 2.0)).b); }
fn soft(px: vec2f, d: vec2f) -> vec3f {
  if (u.blur < 0.05) { return bent(px, d); }
  var sum = vec3f(0); var w = 0.0;
  for (var i = -1; i <= 1; i++) { for (var j = -1; j <= 1; j++) {
    let o = vec2f(f32(i), f32(j)) * u.blur * 1.2;
    let k = exp(-dot(o, o) / (2.0 * u.blur * u.blur));
    sum += bent(px + o, d) * k; w += k;
  } }
  return sum / w;
}
fn look(px0: vec2f) -> vec3f { let px = u.size * 0.5 + (px0 - u.size * 0.5) / max(u.magnify, 0.05); let g = (u.at + px) / u.ground; return textureSampleLevel(tex, smp, g * u.cover.xy + u.cover.zw, 0.0).rgb; }
@fragment fn fs(in: V) -> @location(0) vec4f {
  let px = vec2f(in.v.x, 1.0 - in.v.y) * u.size;
  let hs = u.size * 0.5;
  let q = px - hs;
  let r = min(u.radius, min(u.size.x, u.size.y) * 0.5);
  let sd = sdRound(q, hs, r);
  if (sd > 0.5) { return vec4f(0); }
  let e = vec2f(0.5, 0.0);
  let n = normalize(vec2f(sdRound(q + e.xy, hs, r) - sdRound(q - e.xy, hs, r), sdRound(q + e.yx, hs, r) - sdRound(q - e.yx, hs, r)) + 1e-6);
  let b = max(u.bezel, 1.0);
  let t = -sd / b;
  let a0 = max(0.0, t - 1.0 / 256.0);
  let a1 = min(1.0, t + 1.0 / 256.0);
  let slope = (height(a1) - height(a0)) / (a1 - a0) * (u.thickness / b);
  let incident = atan(abs(slope));
  let refracted = asin(min(1.0, sin(incident) / u.ior));
  let drift = tan(incident - refracted) * (height(t) * u.thickness + u.thickness * 0.25) * sign(slope);
  let raw = drift / max(u.most, 1e-6);
  var m = 0.0;
  if (t < 1.0) { m = sign(raw) * pow(abs(raw), 0.45); }
  let d = -n * m * u.most * 0.5;
  var c = soft(px, d);
  let f = dot(n, vec2f(0.5, -0.866));
  var tt = 0.0;
  if (t < 1.0) { tt = 1.0 - t; }
  let rim = (pow(max(f, 0.0), 2.0) * pow(tt, 4.0) + pow(max(-f, 0.0), 2.0) * pow(tt, 6.0) * 0.5) * u.specular;
  c = 1.0 - (1.0 - c) * (1.0 - min(rim, 1.0));
  c = mix(c, vec3f(1), clamp(u.frost, 0.0, 1.0));
  let edge = clamp(0.5 - sd, 0.0, 1.0);
  return vec4f(c * edge, edge);
}`;

type Drawer = { draw(source: GlassSource, glass: HTMLElement, groundEl: HTMLElement, l: GlassLook): void; dispose(): void };

/**
 * One GPU device for every glass on the page: asked for once. Each asking for its own, many made in a
 * moment (a story re-rendered as a control is dragged) ran out, and the last was left rendering nothing.
 */
let shared: Promise<any> | null = null;
const sharedDevice = () => {
  shared ??= (async () => {
    const adapter = await (navigator as any).gpu?.requestAdapter().catch(() => null);
    const device = await adapter?.requestDevice().catch(() => null);
    // Lost (a driver reset): asked for again next time.
    device?.lost.then(() => (shared = null));
    return device ?? null;
  })();
  return shared;
};

/** WebGPU: WGSL. */
async function webgpu(canvas: HTMLCanvasElement): Promise<Drawer | null> {
  const gpu = (navigator as any).gpu;
  const device = await sharedDevice();
  const ctx = device && (canvas.getContext("webgpu") as any);
  if (!ctx) return null;
  const format = gpu.getPreferredCanvasFormat();
  ctx.configure({ device, format, alphaMode: "premultiplied" });
  const module = device.createShaderModule({ code: WGSL });
  const pipeline = device.createRenderPipeline({
    layout: "auto",
    vertex: { module, entryPoint: "vs" },
    fragment: { module, entryPoint: "fs", targets: [{ format }] },
    primitive: { topology: "triangle-strip" },
  });
  const ubuf = device.createBuffer({ size: 96, usage: 0x40 | 0x8 }); // UNIFORM | COPY_DST
  const smp = device.createSampler({ magFilter: "linear", minFilter: "linear" });
  let tex: any = null, group: any = null, fresh = true;
  const stale = changes();
  const data = new Float32Array(24);
  return {
    draw(source, glass, groundEl, l) {
      const at = place(source, glass, groundEl);
      if (!at) return;
      const { w, h, sw, sh } = at;
      const dpr = devicePixelRatio || 1;
      const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
      if (canvas.width !== cw || canvas.height !== ch) [canvas.width, canvas.height] = [cw, ch];
      if (!tex || tex.width !== sw || tex.height !== sh) {
        fresh = true;
        tex?.destroy();
        tex = device.createTexture({ size: [sw, sh], format: "rgba8unorm", usage: 0x4 | 0x2 | 0x10 }); // BINDING | COPY_DST | RENDER_ATTACHMENT
        group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
          { binding: 0, resource: { buffer: ubuf } }, { binding: 1, resource: smp }, { binding: 2, resource: tex.createView() },
        ] });
      }
      if (stale(source) || fresh) device.queue.copyExternalImageToTexture({ source }, { texture: tex }, [sw, sh]);
      fresh = false;
      l = scaled(l, at.s);
      data.set([w * at.s, h * at.s, at.x, at.y, at.gw, at.gh, 0, 0, ...at.cover, l.radius, l.bezel, l.thickness, l.ior, l.frost, l.specular, l.dispersion, SURFACES[l.surface] ?? 0, most(l), l.blur, l.magnify ?? 1, 0]);
      device.queue.writeBuffer(ubuf, 0, data);
      const enc = device.createCommandEncoder();
      const pass = enc.beginRenderPass({ colorAttachments: [{ view: ctx.getCurrentTexture().createView(), loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }] });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.draw(4);
      pass.end();
      device.queue.submit([enc.finish()]);
    },
    // The device is shared: only this glass's own texture goes.
    dispose() { tex?.destroy(); },
  };
}

/** The glass's size, where it sits on its ground, and the source laid over the ground as `cover`. */
/**
 * Where the glass sits on its ground, in the ground's own pixels, and how much it is scaled: from its box
 * on screen, so a transform that moves it (dragged, sprung) is followed, and one that scales it (a press's
 * swell) makes it take in as much more of what is under it, not the same little stretched.
 */
function whereOn(glass: HTMLElement, groundEl: HTMLElement): [number, number, number] {
  const [w, h] = [glass.offsetWidth, glass.offsetHeight];
  const g = glass.getBoundingClientRect(), G = groundEl.getBoundingClientRect();
  // Screen pixels to the ground's (a page zoomed, a board scaled).
  const k = G.width && groundEl.clientWidth ? groundEl.clientWidth / G.width : 1;
  const s = w ? (g.width * k) / w : 1;
  return [(g.left + g.width / 2 - G.left) * k - (w * s) / 2, (g.top + g.height / 2 - G.top) * k - (h * s) / 2, s];
}

/** Its look at a scale: corners, bezel and depth grown with it, so the swell is the same glass, larger. */
const scaled = (l: GlassLook, s: number): GlassLook => (s === 1 ? l : { ...l, radius: l.radius * s, bezel: l.bezel * s, thickness: l.thickness * s });

function place(source: GlassSource, glass: HTMLElement, groundEl: HTMLElement) {
  const [w, h] = [glass.offsetWidth, glass.offsetHeight];
  const sw = (source as HTMLVideoElement).videoWidth || (source as HTMLImageElement).naturalWidth || source.width;
  const sh = (source as HTMLVideoElement).videoHeight || (source as HTMLImageElement).naturalHeight || source.height;
  if (!w || !h || !sw || !sh) return null;
  const [x, y, s] = whereOn(glass, groundEl);
  const [gw, gh] = [groundEl.clientWidth, groundEl.clientHeight];
  const k = Math.max(gw / sw, gh / sh);
  const [vw, vh] = [gw / k / sw, gh / k / sh];
  return { w, h, s, sw, sh, x, y, gw, gh, cover: [vw, vh, (1 - vw) / 2, (1 - vh) / 2] };
}

/** Draws into `canvas` (inside the glass) what `source` shows behind it on `ground`: WebGPU (WGSL) where there is one, else WebGL (GLSL). */
export function glassGL(canvas: HTMLCanvasElement, prefer: "webgpu" | "webgl" = "webgpu"): Drawer {
  let drawer: Drawer | null = null, gone = false;
  const gl = () => { drawer = webgl(canvas); canvas.dataset.glass = "webgl"; };
  if (prefer === "webgpu" && (navigator as any).gpu) {
    // WebGPU failing in any way: WebGL, rather than nothing drawn.
    webgpu(canvas).catch(() => null).then((d) => {
      if (gone) return d?.dispose();
      if (d) { drawer = d; canvas.dataset.glass = "webgpu"; } else gl();
    });
  } else gl();
  return {
    draw: (...a) => drawer?.draw(...a),
    dispose: () => { gone = true; drawer?.dispose(); },
  };
}

const convex = (x: number) => Math.sqrt(1 - (1 - x) ** 2);
const squircle = (x: number) => Math.pow(1 - (1 - x) ** 4, 1 / 4);
const smootherstep = (x: number) => x * x * x * (x * (x * 6 - 15) + 10);
export const HEIGHTS: Record<string, (x: number) => number> = {
  squircle,
  circle: convex,
  concave: (x) => 1 - squircle(x),
  lip: (x) => squircle(x) * (1 - smootherstep(x)) + (1 - squircle(x)) * smootherstep(x),
};

/**
 * The displacement along the bezel, 128 samples from the edge inward, in px,
 * and the most of it: a ray straight down through the glass, bent at the
 * surface by Snell's law, carried through the glass's height to the backdrop.
 */
export function profile(height: (x: number) => number, bezel: number, thickness: number, ior: number) {
  const out = new Float32Array(128);
  let most = 0;
  const e = 1 / 256;
  for (let i = 0; i < 128; i++) {
    const x = i / 127;
    const [a, b] = [Math.max(0, x - e), Math.min(1, x + e)];
    const slope = ((height(b) - height(a)) / (b - a)) * (thickness / Math.max(1, bezel));
    const incident = Math.atan(Math.abs(slope));
    const refracted = Math.asin(Math.min(1, Math.sin(incident) / ior));
    const drift = Math.tan(incident - refracted) * (height(x) * thickness + thickness * 0.25) * Math.sign(slope);
    out[i] = drift;
    most = Math.max(most, Math.abs(drift));
  }
  return { out, most };
}

let mostKey = "", mostValue = 0;
const most = (l: GlassLook) => {
  const k = `${l.surface}|${l.bezel}|${l.thickness}|${l.ior}`;
  if (k !== mostKey) [mostKey, mostValue] = [k, profile(HEIGHTS[l.surface] ?? squircle, l.bezel, l.thickness, l.ior).most];
  return mostValue;
};

/** Whether a source needs uploading again: an image once, a canvas or a video every frame. */
function changes() {
  let last: GlassSource | null = null;
  return (s: GlassSource) => {
    const again = s !== last || !(s instanceof HTMLImageElement && s.complete);
    last = s;
    return again;
  };
}

/**
 * A picture of `ground` as it is drawn, on a canvas: any element (a gradient,
 * text, images), its styles written into a copy, laid in an SVG's
 * `foreignObject`, drawn. What `skip` says (the glass itself) is left out.
 */
export async function picture(ground: HTMLElement, skip: (el: Element) => boolean, into = document.createElement("canvas")) {
  const [w, h] = [ground.clientWidth, ground.clientHeight];
  if (!w || !h) return into;
  const copy = (el: Element): Element | null => {
    if (skip(el)) return null;
    const out = el.cloneNode(false) as Element;
    const cs = getComputedStyle(el);
    let text = "";
    for (let i = 0; i < cs.length; i++) text += `${cs[i]}:${cs.getPropertyValue(cs[i]!)};`;
    out.setAttribute("style", text);
    for (const child of el.childNodes) {
      if (child.nodeType === Node.ELEMENT_NODE) {
        const c = copy(child as Element);
        if (c) out.append(c);
      } else out.append(child.cloneNode(true));
    }
    return out;
  };
  const root = copy(ground) as HTMLElement;
  root.style.margin = "0";
  root.style.transform = "none";
  const xml = new XMLSerializer().serializeToString(root);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><foreignObject width="100%" height="100%">${xml}</foreignObject></svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  const dpr = devicePixelRatio || 1;
  [into.width, into.height] = [Math.round(w * dpr), Math.round(h * dpr)];
  const g = into.getContext("2d")!;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, w, h);
  g.drawImage(img, 0, 0, w, h);
  return into;
}
