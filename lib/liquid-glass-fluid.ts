export function onScreen(el: Element): { seen: () => boolean; stop: () => void } {
  let seen = true
  const watch = new IntersectionObserver(([entry]) => (seen = entry!.isIntersecting), { rootMargin: "100px" })
  watch.observe(el)
  return { seen: () => seen, stop: () => watch.disconnect() }
}

const VERT = `#version 300 es
in vec2 p; out vec2 uv; out vec2 L; out vec2 R; out vec2 T; out vec2 B; uniform vec2 texel;
void main(){ uv = p * 0.5 + 0.5; L = uv - vec2(texel.x, 0.0); R = uv + vec2(texel.x, 0.0); T = uv + vec2(0.0, texel.y); B = uv - vec2(0.0, texel.y); gl_Position = vec4(p, 0.0, 1.0); }`;

const head = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; in vec2 L; in vec2 R; in vec2 T; in vec2 B; out vec4 o;`;

const FRAG = {
  splat: `${head} uniform sampler2D x; uniform float aspect; uniform vec3 color; uniform vec2 at; uniform float radius;
    void main(){ vec2 d = uv - at; d.x *= aspect; o = vec4(texture(x, uv).xyz + exp(-dot(d, d) / radius) * color, 1.0); }`,
  advect: `${head} uniform sampler2D v; uniform sampler2D x; uniform vec2 texel; uniform float dt; uniform float fade;
    void main(){ vec2 from = uv - dt * texture(v, uv).xy * texel; o = texture(x, from) / (1.0 + fade * dt); }`,
  curl: `${head} uniform sampler2D v;
    void main(){ o = vec4(0.5 * (texture(v, R).y - texture(v, L).y - texture(v, T).x + texture(v, B).x), 0.0, 0.0, 1.0); }`,
  vorticity: `${head} uniform sampler2D v; uniform sampler2D c; uniform float strength; uniform float dt;
    void main(){ float l = texture(c, L).x, r = texture(c, R).x, t = texture(c, T).x, b = texture(c, B).x, m = texture(c, uv).x;
      vec2 f = 0.5 * vec2(abs(t) - abs(b), abs(r) - abs(l)); f /= length(f) + 1e-4; f *= strength * m; f.y *= -1.0;
      o = vec4(texture(v, uv).xy + f * dt, 0.0, 1.0); }`,
  divergence: `${head} uniform sampler2D v;
    void main(){ o = vec4(0.5 * (texture(v, R).x - texture(v, L).x + texture(v, T).y - texture(v, B).y), 0.0, 0.0, 1.0); }`,
  scale: `${head} uniform sampler2D x; uniform float by; void main(){ o = by * texture(x, uv); }`,
  pressure: `${head} uniform sampler2D p; uniform sampler2D d;
    void main(){ o = vec4(0.25 * (texture(p, L).x + texture(p, R).x + texture(p, B).x + texture(p, T).x - texture(d, uv).x), 0.0, 0.0, 1.0); }`,
  subtract: `${head} uniform sampler2D p; uniform sampler2D v;
    void main(){ o = vec4(texture(v, uv).xy - vec2(texture(p, R).x - texture(p, L).x, texture(p, T).x - texture(p, B).x), 0.0, 1.0); }`,
  // The colours at rest: a band across, from the first to the last.
  relax: `${head} uniform sampler2D x; uniform float by; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec3 c3;
    void main(){ float s = clamp(uv.x, 0.0, 1.0) * 3.0;
      vec3 rest = s < 1.0 ? mix(c0, c1, s) : s < 2.0 ? mix(c1, c2, s - 1.0) : mix(c2, c3, s - 2.0);
      o = vec4(mix(texture(x, uv).rgb, rest, by), 1.0); }`,
  // Shown vivid: how much paint is there sets how bright; its hue is kept at full saturation, so two paints
  // mixing make a new bright colour rather than a muddy one (only true opposites fade to grey).
  show: `${head} uniform sampler2D x; uniform vec3 ground;
    void main(){ vec3 c = max(texture(x, uv).rgb, 0.0);
      float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b));
      vec3 hue = hi > 1e-4 ? (c - lo) / max(hi - lo, 1e-4) : vec3(0.0);
      float amount = 1.0 - exp(-hi * 5.0);
      float colourful = smoothstep(0.02, 0.25, (hi - lo) / max(hi, 1e-4));
      // Half its own colour, half that colour at full saturation: mixes stay bright, the rest not neon.
      vec3 paint = mix(c, mix(vec3(hi), hue, colourful) * amount, 0.45);
      o = vec4(ground + paint * (1.0 - ground), 1.0); }`,
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
const vivid = () => {
  const h = Math.random() * 6, f = h - Math.floor(h), q = 1 - f;
  return [[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][Math.floor(h) % 6];
};

/** Where it curls: small eddies along the bands (x, y, which way), so every colour curls into the next. */
const EDDIES: [number, number, number][] = [[0.2, 0.3, 1], [0.38, 0.72, -1], [0.55, 0.35, 1], [0.72, 0.7, -1], [0.86, 0.3, 1]];

/** A canvas of `colours` (four, left to right) as a liquid, stirred into a swirl and left drifting slowly. */
export function fluid({ colours = ["#fde047", "#fb7185", "#818cf8", "#2dd4bf"] } = {}) {
  const [c0, c1, c2, c3] = colours.map(rgb) as [number, number, number][];
  if (!c0 || !c1 || !c2 || !c3) return document.createElement("canvas");
  const dark = [0, 0, 0];
  const canvas = document.createElement("canvas");
  const { seen, stop } = onScreen(canvas);
  canvas.className = "absolute inset-0 size-full";
  // Kept after each frame: what looks through it (a glass) reads it as a picture.
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, alpha: false, antialias: false });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) return canvas;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn("[sluurp] fluid:", gl.getShaderInfoLog(s));
    return s;
  };
  const vert = compile(gl.VERTEX_SHADER, VERT);
  const programs = Object.fromEntries(Object.entries(FRAG).map(([name, src]) => {
    const prog = gl.createProgram()!;
    gl.attachShader(prog, vert);
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, src));
    gl.bindAttribLocation(prog, 0, "p");
    gl.linkProgram(prog);
    const at = new Map<string, WebGLUniformLocation | null>();
    return [name, { prog, u: (n: string) => (at.has(n) ? at.get(n)! : (at.set(n, gl.getUniformLocation(prog, n)), at.get(n)!)) }];
  })) as Record<keyof typeof FRAG, { prog: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }>;

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };
  const target = (w: number, h: number): Target => {
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const fbo = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { tex, fbo, w, h };
  };
  const pair = (w: number, h: number) => {
    let [read, write] = [target(w, h), target(w, h)];
    return { get read() { return read; }, get write() { return write; }, swap() { [read, write] = [write, read]; } };
  };
  type Pair = ReturnType<typeof pair>;
  let sim: { velocity: Pair; dye: Pair; pressure: Pair; divergence: Target; curl: Target } | null = null;

  const run = (name: keyof typeof FRAG, into: Target | null, uniforms: Record<string, number | number[] | Target>, texel?: Target) => {
    const { prog, u } = programs[name];
    gl.useProgram(prog);
    let unit = 0;
    const t = texel ?? into;
    if (t) gl.uniform2f(u("texel"), 1 / t.w, 1 / t.h);
    for (const [k, v] of Object.entries(uniforms)) {
      if (typeof v === "number") gl.uniform1f(u(k), v);
      else if (Array.isArray(v)) (v.length === 2 ? gl.uniform2f(u(k), v[0]!, v[1]!) : gl.uniform3f(u(k), v[0]!, v[1]!, v[2]!));
      else {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, v.tex);
        gl.uniform1i(u(k), unit++);
      }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, into?.fbo ?? null);
    gl.viewport(0, 0, into?.w ?? canvas.width, into?.h ?? canvas.height);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };

  const size = () => {
    const [w, h] = [canvas.clientWidth, canvas.clientHeight];
    if (!w || !h) return false;
    if (canvas.width === w && canvas.height === h && sim) return true;
    [canvas.width, canvas.height] = [w, h];
    // Velocity coarse (128 on the short side), ink finer (512): the speed is in the coarse grid.
    const grid = (n: number) => (w < h ? [n, Math.round((n * h) / w)] : [Math.round((n * w) / h), n]) as [number, number];
    const [vw, vh] = grid(128);
    const [dw, dh] = grid(512);
    sim = { velocity: pair(vw, vh), dye: pair(dw, dh), pressure: pair(vw, vh), divergence: target(vw, vh), curl: target(vw, vh) };
    run("relax", sim.dye.write, { x: sim.dye.read, by: 1, c0, c1, c2, c3 });
    sim.dye.swap();
    return true;
  };

  // A push, and with it paint (none for the current that moves it when left alone).
  const splat = (x: number, y: number, dx: number, dy: number, paint?: number[]) => {
    if (!sim) return;
    const aspect = canvas.width / canvas.height;
    run("splat", sim.velocity.write, { x: sim.velocity.read, aspect, at: [x, y], color: [dx, dy, 0], radius: 0.0025 });
    sim.velocity.swap();
    if (!paint) return;
    run("splat", sim.dye.write, { x: sim.dye.read, aspect, at: [x, y], color: paint, radius: 0.0012 }, sim.dye.read);
    sim.dye.swap();
  };

  let then = 0;
  const step = (now: number) => {
    if (!canvas.isConnected && then) return stop();
    requestAnimationFrame(step);
    // Scrolled away: its frames go on, but nothing is worked out or drawn.
    if (then && !seen()) return;
    if (!size() || !sim) return;
    const dt = Math.min((now - (then || now)) / 1000, 1 / 30) || 1 / 60;
    then = now;
    if (!stirred) stir();
    // No pushes (they render streaks): what the stir set going goes on, at a tenth of its pace, as clouds seen from above.
    tick(dt * 0.1);
    run("show", null, { x: sim.dye.read, ground: dark });
  };
  // Stirred once before it is first seen: a few turns round the middle, then left still, swirled.
  let stirred = false;
  const stir = () => {
    stirred = true;
    // Small eddies along the bands, turning each way in turn: every colour curls into the next, none lost.
    for (let i = 0; i < 30; i++) {
      for (const [ex, ey, turn] of EDDIES) {
        const a = i * 0.35 * turn, rad = 0.07;
        splat(ex + Math.cos(a) * rad * (canvas.height / canvas.width), ey + Math.sin(a) * rad, -Math.sin(a) * 160 * turn, Math.cos(a) * 160 * turn);
      }
      tick(1 / 60);
    }
    run("scale", sim!.velocity.write, { x: sim!.velocity.read, by: 0.6 });
    sim!.velocity.swap();
  };
  const tick = (dt: number) => {
    const { velocity, dye, pressure, divergence, curl } = sim!;
    run("curl", curl, { v: velocity.read });
    // Swirls kept alive: the paint curls into vortices rather than smearing.
    run("vorticity", velocity.write, { v: velocity.read, c: curl, strength: 22, dt });
    velocity.swap();
    run("divergence", divergence, { v: velocity.read });
    run("scale", pressure.write, { x: pressure.read, by: 0.8 });
    pressure.swap();
    for (let i = 0; i < 20; i++) {
      run("pressure", pressure.write, { p: pressure.read, d: divergence });
      pressure.swap();
    }
    run("subtract", velocity.write, { p: pressure.read, v: velocity.read });
    velocity.swap();
    run("advect", velocity.write, { v: velocity.read, x: velocity.read, dt, fade: 0 });
    velocity.swap();
    run("advect", dye.write, { v: velocity.read, x: dye.read, dt, fade: 0 }, velocity.read);
    dye.swap();
  };
  requestAnimationFrame(step);
  return canvas;
}
