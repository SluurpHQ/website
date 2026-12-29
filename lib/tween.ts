import { signal } from "@sluurp/twist/signals";

type Targets = Element | Iterable<Element> | ArrayLike<Element> | string | null | undefined;
type Value = number | string;
/** A value per target, computed from its index: GSAP's function-based values. */
type PerTarget = (i: number, el: Element, all: Element[]) => Value;
export type Vars = Record<string, Value | Value[] | PerTarget | Record<string, Value>>;
export interface TweenOptions {
  /** Seconds. */
  duration?: number;
  /** A GSAP-style name ("power2.out", "back.inOut", "elastic", "steps(4)", "cubic-bezier(.2,.8,.2,1)", "spring") or a function of 0 to 1. */
  ease?: string | ((t: number) => number);
  /** Seconds between each target's start, or GSAP's stagger object: `{ each | amount, from, grid, ease }`. */
  stagger?: number | Stagger;
  /** When it starts: seconds, a label, "<" (with the one before), ">" (after it), "+=0.2" or "-=0.2". */
  at?: number | string;
  /** Seconds added to where it starts. */
  delay?: number;
}

/** How a tween's start spreads over its targets, as GSAP's stagger object says it. */
export interface Stagger {
  /** Seconds between neighbours. */
  each?: number;
  /** Or seconds for all of them together. */
  amount?: number;
  /** Where the wave starts: "start", "end", "center", "edges", "random", or an index. */
  from?: "start" | "end" | "center" | "edges" | "random" | number;
  /** Targets laid out as a grid: `[rows, columns]`, or "auto" to measure. */
  grid?: [number, number] | "auto";
  /** Along which way on a grid: both (the default), "x" or "y". */
  axis?: "x" | "y";
  /** How the delays are spread. */
  ease?: TweenOptions["ease"];
}

/* ------------------------------------------------------------------ eases */

const BACK = 1.70158;
const bounceOut = (t: number) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
const INS: Record<string, (t: number) => number> = {
  power1: (t) => t * t, quad: (t) => t * t,
  power2: (t) => t ** 3, cubic: (t) => t ** 3,
  power3: (t) => t ** 4, quart: (t) => t ** 4,
  power4: (t) => t ** 5, quint: (t) => t ** 5,
  sine: (t) => 1 - Math.cos((t * Math.PI) / 2),
  expo: (t) => (t === 0 ? 0 : 2 ** (10 * t - 10)),
  circ: (t) => 1 - Math.sqrt(1 - t * t),
  back: (t) => (BACK + 1) * t ** 3 - BACK * t * t,
  elastic: (t) => (t === 0 || t === 1 ? t : -(2 ** (10 * t - 10)) * Math.sin(((t * 10 - 10.75) * 2 * Math.PI) / 3)),
  bounce: (t) => 1 - bounceOut(1 - t),
};

/**
 * A spring, as an ease: it overshoots and settles by the end of the tween.
 * `bounce` 0 settles without overshooting, 0.5 swings well past; Motion's
 * springs take the same number.
 */
export function spring(bounce = 0.2, velocity = 0): (t: number) => number {
  const zeta = Math.min(1, Math.max(0.05, 1 - bounce));
  // Stiff enough that what is left of the swing at the end is a thousandth.
  const omega = Math.log(1000) / zeta;
  // `velocity`: the speed it already has, in the whole way per tween.
  const at = (t: number) => {
    if (zeta >= 1) return 1 - Math.exp(-omega * t) * (1 + (omega - velocity) * t);
    const wd = omega * Math.sqrt(1 - zeta * zeta);
    return 1 - Math.exp(-zeta * omega * t) * (Math.cos(wd * t) + ((zeta * omega - velocity) / wd) * Math.sin(wd * t));
  };
  const end = at(1);
  return (t) => (t <= 0 ? 0 : t >= 1 ? 1 : at(t) / end);
}

/** CSS's `cubic-bezier()`, as an ease: GSAP's CustomEase for the curves designers hand over. */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const at = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  const slope = (a: number, b: number, t: number) => 3 * a * (1 - t) ** 2 + 6 * (b - a) * t * (1 - t) + 3 * (1 - b) * t * t;
  return (x) => {
    if (x <= 0 || x >= 1) return x <= 0 ? 0 : 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const d = slope(x1, x2, t);
      if (Math.abs(d) < 1e-6) break;
      t -= (at(x1, x2, t) - x) / d;
    }
    // Newton can wander on flat curves: bisect to finish.
    let lo = 0, hi = 1;
    for (let i = 0; i < 20 && Math.abs(at(x1, x2, t) - x) > 1e-5; i++) {
      if (at(x1, x2, t) < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return at(y1, y2, t);
  };
}

/** The ease named like GSAP's: "power2.out" (out when not said), "linear", "spring" or "spring(0.3)". */
export function ease(e: TweenOptions["ease"] = "power1.out"): (t: number) => number {
  if (typeof e === "function") return e;
  if (e === "none" || e === "linear") return (t) => t;
  const steps = /^steps\((\d+)\)$/.exec(e);
  if (steps) return (t) => (t >= 1 ? 1 : Math.floor(t * Number(steps[1])) / Number(steps[1]));
  const bezier = /^cubic-bezier\(([^)]+)\)$/.exec(e);
  if (bezier) {
    const [x1, y1, x2, y2] = bezier[1]!.split(",").map(Number) as [number, number, number, number];
    return cubicBezier(x1, y1, x2, y2);
  }
  const sprung = /^spring(?:\(([\d.]+)\))?$/.exec(e);
  if (sprung) return spring(sprung[1] === undefined ? undefined : Number(sprung[1]));
  const [name = "", kind = "out"] = e.split(".");
  const f = INS[name];
  if (!f) return (t) => t;
  if (kind === "in") return f;
  if (kind === "inOut") return (t) => (t < 0.5 ? f(2 * t) / 2 : 1 - f(2 - 2 * t) / 2);
  return (t) => 1 - f(1 - t);
}

/* ---------------------------------------------------------------- values */

const TRANSFORM = ["x", "y", "z", "rotate", "rotateX", "rotateY", "skewX", "skewY", "scale", "scaleX", "scaleY"] as const;
type Part = (typeof TRANSFORM)[number];
const parts = new WeakMap<Element, Record<Part, number>>();
const partsOf = (el: Element) => {
  let p = parts.get(el);
  if (!p) parts.set(el, (p = { x: 0, y: 0, z: 0, rotate: 0, rotateX: 0, rotateY: 0, skewX: 0, skewY: 0, scale: 1, scaleX: 1, scaleY: 1 }));
  return p;
};
// At rest, no transform at all, and 2D moves in 2D: a 3D transform puts the element on its own
// layer, which the browser may draw at a lower resolution, so text and hairlines come out blurry.
const near = (v: number, to: number) => Math.abs(v - to) < 1e-3;
const writeTransform = (el: Element) => {
  const p = partsOf(el);
  const sx = p.scale * p.scaleX;
  const sy = p.scale * p.scaleY;
  const flat = near(p.z, 0) && near(p.rotateX, 0) && near(p.rotateY, 0);
  const rest = flat && near(p.x, 0) && near(p.y, 0) && near(p.rotate, 0) && near(p.skewX, 0) && near(p.skewY, 0) && near(sx, 1) && near(sy, 1);
  (el as HTMLElement).style.transform = rest
    ? ""
    : flat
      // Whole pixels: text and hairlines moved by a fraction of one come out blurred (Firefox above all).
      ? `translate(${Math.round(p.x)}px,${Math.round(p.y)}px) rotate(${p.rotate}deg) skew(${p.skewX}deg,${p.skewY}deg) scale(${sx},${sy})`
      : `translate3d(${p.x}px,${p.y}px,${p.z}px) rotate(${p.rotate}deg) rotateX(${p.rotateX}deg) rotateY(${p.rotateY}deg) skew(${p.skewX}deg,${p.skewY}deg) scale(${sx},${sy})`;
};

let paint: CanvasRenderingContext2D | null = null;
/** A colour as [r, g, b, a], or null when it is not one. */
function rgba(v: string): number[] | null {
  if (!/^(#|rgb|hsl|oklch|oklab|color\(|[a-z]+$)/i.test(v.trim())) return null;
  paint ??= document.createElement("canvas").getContext("2d");
  if (!paint) return null;
  paint.fillStyle = "#0000"; paint.fillStyle = v;
  const s = String(paint.fillStyle);
  if (s.startsWith("#")) return [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)).concat(1);
  const m = s.match(/rgba?\(([^)]+)\)/);
  return m ? m[1]!.split(",").map(Number).concat(1).slice(0, 4) : null;
}
const num = (v: Value) => { const m = String(v).match(/^(-?[\d.]+)([a-z%]*)$/i); return m ? { n: parseFloat(m[1]!), unit: m[2]! } : null; };

/** `"+=20"` and `"-=20"` from `now`, as GSAP reads them; anything else as a number. */
function relative(now: number, to: Value): number {
  if (typeof to === "string") {
    const m = /^([+-])=(-?[\d.]+)/.exec(to);
    if (m) return now + (m[1] === "+" ? 1 : -1) * Number(m[2]);
  }
  return Number(num(to)?.n ?? to);
}

/** One property of one element: how to read it and how to set it at a share of the way. */
interface Track { set: (t: number) => void }

/** Moved and faded by the compositor, as Motion does: smooth while the page is busy. */
const GPU = new Set<string>([...TRANSFORM, "opacity"]);
const composited = (el: Element) => typeof (el as HTMLElement).animate === "function" && !!(el as HTMLElement).style;

function track(el: Element, key: string, to: Value, from?: Value): Track {
  const style = (el as HTMLElement).style;
  if ((TRANSFORM as readonly string[]).includes(key)) {
    const k = key as Part, p = partsOf(el);
    const a = from !== undefined ? Number(from) : p[k], b = relative(a, to);
    return { set: (t) => { p[k] = a + (b - a) * t; writeTransform(el); } };
  }
  if (key === "text") {
    const a = String(from ?? ""), b = String(to);
    // Typed: the part the two share stays; the rest goes, then the new text comes a letter at a time.
    let same = 0; while (same < a.length && a[same] === b[same]) same++;
    const out = a.length - same, total = out + b.length - same;
    return { set: (t) => {
      const k = Math.round(t * total);
      el.textContent = k <= out ? a.slice(0, a.length - k) : b.slice(0, same + k - out);
    } };
  }
  if (key === "draw") {
    // A line drawn along its length: 0 none of it, 1 all.
    el.setAttribute("pathLength", "1");
    const a = from !== undefined ? Number(from) : 0, b = Number(to);
    return { set: (t) => { const v = a + (b - a) * t; style.strokeDasharray = `${v} 2`; style.strokeDashoffset = "0"; } };
  }
  const isVar = key.startsWith("--");
  const read = () => isVar ? style.getPropertyValue(key) || getComputedStyle(el).getPropertyValue(key) : (style as any)[key] || (getComputedStyle(el) as any)[key];
  const write = (v: string) => (isVar ? style.setProperty(key, v) : ((style as any)[key] = v));
  const start = String(from ?? read() ?? "");
  const ca = rgba(start), cb = rgba(String(to));
  if (ca && cb) return { set: (t) => write(`rgba(${ca.map((c, i) => (i < 3 ? Math.round(c + (cb[i]! - c) * t) : +(c + (cb[i]! - c) * t).toFixed(3))).join(",")})`) };
  const na = num(start), nb = num(typeof to === "string" && /^[+-]=/.test(to) ? `${relative(na?.n ?? 0, to)}${num(to.slice(2))?.unit || na?.unit || ""}` : to);
  if (nb) {
    const a = na?.n ?? 0, unit = nb.unit || na?.unit || "";
    return { set: (t) => write(`${+(a + (nb.n - a) * t).toFixed(4)}${unit}`) };
  }
  return { set: (t) => write(t < 1 ? start : String(to)) };
}

function attrTrack(el: Element, name: string, to: Value, from?: Value): Track {
  const a = num(from ?? el.getAttribute(name) ?? "0"), b = num(to);
  if (!a || !b) return { set: (t) => el.setAttribute(name, String(t < 1 ? from ?? "" : to)) };
  return { set: (t) => el.setAttribute(name, String(+(a.n + (b.n - a.n) * t).toFixed(3)) + b.unit) };
}

/* --------------------------------------------------------------- tweens */

interface Piece {
  start: number; duration: number; ease: (t: number) => number;
  /** Only transforms and opacity: played by the compositor. */
  gpu?: boolean;
  el: Element; to: Vars; from?: Vars;
  tracks?: Track[]; call?: () => void;
}

function resolve(p: Piece) {
  const tracks: Track[] = [];
  for (const [k, v] of Object.entries(p.to)) {
    if (k === "attr") for (const [a, av] of Object.entries(v as Record<string, Value>)) tracks.push(attrTrack(p.el, a, av, (p.from?.attr as any)?.[a]));
    else tracks.push(track(p.el, k, v as Value, p.from?.[k] as Value | undefined));
  }
  p.tracks = tracks;
}

function elements(t: Targets, scope?: ParentNode): Element[] {
  if (!t) return [];
  if (typeof t === "string") return [...(scope ?? document).querySelectorAll(t)];
  if (t instanceof Element) return [t];
  return Array.from(t as ArrayLike<Element>);
}

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

export interface TimelineOptions {
  /** Times to play again after the first; -1 for ever. */
  repeat?: number;
  /** Back and forth when repeating. */
  yoyo?: boolean;
  /** Seconds between repeats. */
  repeatDelay?: number;
  /** Starts stopped, to be played, sought or scrubbed. */
  paused?: boolean;
  /** Where string targets are looked for. */
  scope?: ParentNode;
  /** Defaults for each tween: duration, ease. */
  defaults?: Pick<TweenOptions, "duration" | "ease">;
  /** When it starts playing from the beginning. */
  onStart?: () => void;
  /** Each frame drawn, with how far through one round it is, 0 to 1. */
  onUpdate?: (progress: number) => void;
  /** When it has played to the end. */
  onComplete?: () => void;
  /** Each time a round starts again, with its number. */
  onRepeat?: (round: number) => void;
}

export class Timeline {
  private pieces: Piece[] = [];
  private labels = new Map<string, number>();
  private last = { start: 0, end: 0 };
  private clock = 0;
  private raf = 0;
  private dir = 1;
  /** The time played so far, repeats counted: follow it to show a playhead. */
  readonly time = signal(0);
  readonly playing = signal(false);
  speed = 1;
  private stopped: boolean;
  constructor(readonly options: TimelineOptions = {}) {
    this.stopped = !!options.paused;
    if (!options.paused) queueMicrotask(() => { if (!this.raf && this.clock === 0 && !this.stopped) this.play(); });
  }

  /** Each tween as a bar: what it moves, when, for how long, and which properties: what a timeline view draws. */
  get segments() {
    return this.pieces.filter((p) => !p.call).map((p) => ({ el: p.el, start: p.start, duration: p.duration, keys: Object.keys(p.to) }));
  }
  /** The named moments. */
  get marks() { return [...this.labels].map(([name, at]) => ({ name, at })); }
  /** One round's length in seconds. */
  get duration() { return this.pieces.reduce((m, p) => Math.max(m, p.start + p.duration), 0); }
  /** Every round, delays and all; Infinity when it repeats for ever. */
  get totalDuration() {
    const r = this.options.repeat ?? 0;
    return r < 0 ? Infinity : (this.duration + (this.options.repeatDelay ?? 0)) * (r + 1) - (this.options.repeatDelay ?? 0);
  }

  private where(at: TweenOptions["at"]): number {
    if (typeof at === "number") return at;
    if (at === undefined || at === ">") return this.last.end;
    if (at === "<") return this.last.start;
    const rel = at.match(/^([<>]?)([+-])=([\d.]+)$/);
    if (rel) return (rel[1] === "<" ? this.last.start : this.last.end) + (rel[2] === "+" ? 1 : -1) * Number(rel[3]);
    const lab = at.match(/^([^+-]+)(?:([+-])=([\d.]+))?$/);
    if (lab && this.labels.has(lab[1]!)) return this.labels.get(lab[1]!)! + (lab[2] ? (lab[2] === "+" ? 1 : -1) * Number(lab[3]) : 0);
    return this.last.end;
  }

  private add(targets: Targets, to: Vars, from: Vars | undefined, o: TweenOptions = {}, eager = false) {
    const els = elements(targets, this.options.scope);
    const duration = o.duration ?? this.options.defaults?.duration ?? 0.5;
    const e = ease(o.ease ?? this.options.defaults?.ease);
    const start = Math.max(0, this.where(o.at) + (o.delay ?? 0));
    const offsets = staggerOffsets(els, o.stagger);
    let end = start;
    els.forEach((el, i) => {
      const at = start + offsets[i]!;
      const mine = valuesFor(to, i, el, els);
      const was = from && valuesFor(from, i, el, els);
      // Keyframes: a list of values, reached one after another over the tween.
      const lists = Object.entries(mine).filter(([, v]) => Array.isArray(v)) as [string, Value[]][];
      const plain = Object.fromEntries(Object.entries(mine).filter(([, v]) => !Array.isArray(v))) as Vars;
      const gpu = composited(el);
      const pick = (vars: Vars | undefined, on: boolean) => vars && Object.fromEntries(Object.entries(vars).filter(([k]) => (gpu && GPU.has(k)) === on)) as Vars;
      if (Object.keys(plain).length || !lists.length) {
        for (const on of [true, false]) {
          const part = pick(plain, on)!;
          if (!Object.keys(part).length && (on || Object.keys(plain).length)) continue;
          const p: Piece = { start: at, duration, ease: e, el, to: part, from: pick(was, on), gpu: on };
          this.pieces.push(p);
          if (eager) { resolve(p); p.tracks!.forEach((t) => t.set(0)); }
        }
      }
      for (const [key, values] of lists) {
        const span = duration / Math.max(1, values.length - 1);
        const on = gpu && GPU.has(key);
        this.pieces.push({ start: at, duration: 0, ease: e, el, to: { [key]: values[0]! }, gpu: on });
        values.slice(1).forEach((v, k) => this.pieces.push({ start: at + k * span, duration: span, ease: e, el, to: { [key]: v }, from: { [key]: values[k]! }, gpu: on }));
      }
      end = Math.max(end, at + duration);
    });
    this.last = { start, end };
    this.stale = true;
    return this;
  }

  /** To these values, from wherever they are when it starts. */
  to(targets: Targets, vars: Vars, o?: TweenOptions) { return this.add(targets, vars, undefined, o); }
  /** From these values to where they are now; shown at once, before it plays. */
  from(targets: Targets, vars: Vars, o?: TweenOptions) {
    const els = elements(targets, this.options.scope);
    // Where each is now becomes where it goes.
    els.forEach((el, i) => this.add(el, now(el, vars), vars, { ...o, at: i === 0 ? o?.at : "<", stagger: 0 }, true));
    if (o?.stagger) this.restagger(staggerOffsets(els, o.stagger));
    return this;
  }
  /** From these values to those. */
  fromTo(targets: Targets, from: Vars, to: Vars, o?: TweenOptions) { return this.add(targets, to, from, o, true); }
  /** Set at once, at a moment. */
  set(targets: Targets, vars: Vars, at?: TweenOptions["at"]) { return this.add(targets, vars, undefined, { duration: 0, at }); }
  /** Run a function when the playhead passes. */
  call(fn: () => void, at?: TweenOptions["at"]) {
    const start = this.where(at);
    this.pieces.push({ start, duration: 0, ease: (t) => t, el: document.documentElement, to: {}, tracks: [], call: fn });
    this.last = { start, end: start };
    return this;
  }
  /** A name for a moment, to start things at: `at: "shown"` or `"shown+=0.2"`. */
  label(name: string, at?: TweenOptions["at"]) { this.labels.set(name, this.where(at)); return this; }

  private restagger(offsets: number[]) {
    const mine = this.pieces.slice(-offsets.length);
    mine.forEach((p, i) => (p.start += offsets[i]!));
    this.last.end = Math.max(...mine.map((p) => p.start + p.duration));
  }

  /** Renders the moment `t` of one round. */
  private render(t: number, from: number, which: "all" | "cpu" | "gpu" = "all") {
    const mine = (p: Piece) => which === "all" || (which === "gpu") === !!p.gpu;
    const later = this.pieces.filter((p) => p.start > t && p.tracks && mine(p)).reverse();
    for (const p of later) p.tracks!.forEach((k) => k.set(0));
    for (const p of this.pieces) {
      if (p.start > t || !mine(p)) continue;
      if (!p.tracks) resolve(p);
      const share = p.duration ? Math.min(1, (t - p.start) / p.duration) : 1;
      p.tracks!.forEach((k) => k.set(p.ease(share)));
      if (p.call && p.start >= from && p.start <= t && from !== t) p.call();
    }
  }

  /** Where in its round a total time falls, and whether that round runs backwards. */
  private roundOf(total: number) {
    const d = this.duration, gap = this.options.repeatDelay ?? 0;
    if (!d) return 0;
    const r = this.options.repeat ?? 0, period = d + gap;
    let round = Math.floor(total / period);
    if (r >= 0 && round > r) round = r;
    let t = Math.min(d, total - round * period);
    if (r >= 0 && total >= this.totalDuration) t = d, round = r;
    return this.options.yoyo && round % 2 === 1 ? d - t : t;
  }

  /** Jumps to a moment (seconds, counting every round) and renders it. */
  seek(total: number | string) {
    this.advance(typeof total === "string" ? this.labels.get(total) ?? 0 : total);
    this.compile();
    for (const a of this.anims) a.currentTime = this.clock * 1000;
    return this;
  }

  /**
   * Transforms and opacity as the compositor's animations, Motion's way: each
   * element's whole round sampled into keyframes, so eases, springs and
   * overlaps all play as drawn, off the main thread, and loop there too.
   */
  private anims: Animation[] = [];
  private stale = true;
  private compile() {
    if (!this.stale) return;
    this.stale = false;
    for (const a of this.anims) a.cancel();
    this.anims = [];
    // An element in 3D stays on the main thread: the compositor's opacity draws it flat.
    for (const p of this.pieces) if (p.gpu && p.el.isConnected && getComputedStyle(p.el).transformStyle === "preserve-3d") p.gpu = false;
    const pieces = this.pieces.filter((p) => p.gpu);
    if (!pieces.length || !this.duration) return;
    const r = this.options.repeat ?? 0;
    const gap = r !== 0 ? this.options.repeatDelay ?? 0 : 0, period = this.duration + gap;
    const n = Math.min(1200, Math.max(2, Math.ceil(period * 60) + 1));
    const els = [...new Set(pieces.map((p) => p.el))] as HTMLElement[];
    const moved = new Set(pieces.filter((p) => Object.keys(p.to).some((k) => k !== "opacity")).map((p) => p.el));
    const faded = new Set(pieces.filter((p) => "opacity" in p.to).map((p) => p.el));
    const frames = new Map<Element, Keyframe[]>(els.map((el) => [el, []]));
    for (let i = 0; i < n; i++) {
      const offset = i / (n - 1);
      this.render(Math.min(this.duration, offset * period), -1, "gpu");
      for (const el of els) {
        const k: Keyframe = { offset };
        if (moved.has(el)) k.transform = el.style.transform;
        if (faded.has(el)) k.opacity = el.style.opacity;
        frames.get(el)!.push(k);
      }
    }
    const same = (a: Keyframe, b: Keyframe) => a.transform === b.transform && a.opacity === b.opacity;
    for (const el of els) {
      const all = frames.get(el)!;
      // A still stretch is its two ends.
      const kept = all.filter((k, i) => i === 0 || i === all.length - 1 || !same(all[i - 1]!, k) || !same(k, all[i + 1]!));
      const a = el.animate(kept, {
        duration: period * 1000, fill: "both", easing: "linear",
        iterations: r < 0 ? Infinity : r + 1, direction: this.options.yoyo ? "alternate" : "normal",
      });
      a.pause();
      this.anims.push(a);
    }
    this.render(this.roundOf(this.clock), -1, "gpu");
  }
  /** What the compositor shows now, written inline, its animations let go: to be taken over from. */
  commit() {
    if (this.anims.length) this.render(this.roundOf(this.clock), -1, "gpu");
    for (const a of this.anims) a.cancel();
    this.anims = [];
    this.stale = true;
    return this;
  }
  /** How fast a property is changing now, per second: where a spring taking over starts. */
  rateOf(el: Element, key: string) {
    const read = () => (key === "opacity" ? Number((el as HTMLElement).style.opacity || 1) : partsOf(el)[key as Part] ?? 0);
    const t = this.roundOf(this.clock), dt = 1 / 60;
    if (t < dt) return 0;
    this.render(t - dt, -1, "gpu");
    const a = read();
    this.render(t, -1, "gpu");
    return (read() - a) / dt;
  }

  /** The clock moved: what the main thread draws, and the compositor's too when not playing. */
  private advance(at: number) {
    const before = this.roundOf(this.clock);
    this.clock = Math.max(0, Math.min(at, this.totalDuration));
    this.render(this.roundOf(this.clock), before, this.anims.length && this.playing.peek() ? "cpu" : "all");
    this.time.set(this.clock);
    this.options.onUpdate?.(this.duration ? this.roundOf(this.clock) / this.duration : 1);
    return this;
  }
  /** Jumps to a share of one round, 0 to 1. */
  progress(p: number) { return this.seek(p * this.duration); }

  play() {
    this.stopped = false;
    if (this.clock === 0 && this.dir > 0) this.options.onStart?.();
    if (reduced() && (this.options.repeat ?? 0) === 0) return this.seek(this.totalDuration).pause();
    if (reduced()) return this.seek(this.duration).pause();
    if (this.dir > 0 && this.clock >= this.totalDuration) this.clock = 0;
    cancelAnimationFrame(this.raf);
    let prev = performance.now();
    const step = (now: number) => {
      const dt = Math.min(0.1, (now - prev) / 1000) * this.speed * this.dir;
      prev = now;
      const round = this.duration ? Math.floor(this.clock / (this.duration + (this.options.repeatDelay ?? 0))) : 0;
      // The compositor's clock when it plays a part: text swaps and fades stay in step even when frames drop.
      const shown = this.anims[0]?.currentTime;
      this.advance(typeof shown === "number" ? shown / 1000 : this.clock + dt);
      const after = this.duration ? Math.floor(this.clock / (this.duration + (this.options.repeatDelay ?? 0))) : 0;
      if (after > round && this.clock < this.totalDuration) this.options.onRepeat?.(after);
      if ((this.dir > 0 && this.clock >= this.totalDuration) || (this.dir < 0 && this.clock <= 0)) {
        this.pause();
        this.options.onComplete?.();
        return this.done?.();
      }
      this.raf = requestAnimationFrame(step);
    };
    this.playing.set(true);
    this.compile();
    for (const a of this.anims) {
      a.currentTime = this.clock * 1000;
      a.playbackRate = this.speed * this.dir;
      a.play();
    }
    this.raf = requestAnimationFrame(step);
    return this;
  }
  pause() {
    cancelAnimationFrame(this.raf); this.raf = 0; this.stopped = true; this.playing.set(false);
    for (const a of this.anims) { a.pause(); a.currentTime = this.clock * 1000; }
    return this;
  }
  /** Plays on from where it was paused, the way it was going. */
  resume() { return this.play(); }
  /** How fast it plays: 2 twice as fast, 0.5 half. GSAP's `timeScale`. */
  timeScale(speed?: number) {
    if (speed === undefined) return this.speed as unknown as this;
    this.speed = speed;
    for (const a of this.anims) a.playbackRate = speed * this.dir;
    return this;
  }
  /** Whether it's playing now. */
  isActive() { return this.playing.peek(); }
  /** Stopped for good: nothing more is rendered, and whoever awaits it is let go. */
  kill() { this.pause(); for (const a of this.anims) a.cancel(); this.anims = []; this.pieces = []; this.done?.(); return this; }
  restart() { this.dir = 1; this.seek(0); return this.play(); }
  /** Plays backwards from where it is. */
  reverse() { this.dir = -this.dir; return this.play(); }

  private done?: () => void;
  /** Resolves when it next plays to the end. */
  get finished() { return new Promise<void>((ok) => (this.done = ok)); }
}

/** What each of these properties is now on an element: where a `from` tween goes. */
function now(el: Element, vars: Vars): Vars {
  const out: Vars = {};
  const p = partsOf(el);
  for (const k of Object.keys(vars)) {
    if ((TRANSFORM as readonly string[]).includes(k)) out[k] = p[k as Part];
    else if (k === "text") out[k] = el.textContent ?? "";
    else if (k === "draw") out[k] = 1;
    else if (k === "attr") out[k] = Object.fromEntries(Object.keys(vars.attr as object).map((a) => [a, el.getAttribute(a) ?? "0"]));
    else {
      const v = k.startsWith("--") ? getComputedStyle(el).getPropertyValue(k) : (getComputedStyle(el) as any)[k];
      // Not on the page yet, it has no computed style: what its own style says, else an element's default.
      out[k] = v || (el as HTMLElement).style?.getPropertyValue(k) || (k === "opacity" ? "1" : v);
    }
  }
  return out;
}

export const timeline = (o?: TimelineOptions) => new Timeline(o);

/** Motion's option words, for code written for it. */
export interface AnimateOptions {
  duration?: number;
  delay?: number;
  /** "easeOut", "easeInOut", "linear", a GSAP name, or a function. */
  ease?: string | ((t: number) => number);
  /** `type: "spring"` with a `bounce`, as Motion says it. */
  type?: "spring" | "tween";
  bounce?: number;
  /** For keyframes: when each is reached, 0 to 1. */
  times?: number[];
  /** Times to play again after the first; Infinity for ever. */
  repeat?: number;
  /** "loop" starts again, "reverse" and "mirror" go back and forth. */
  repeatType?: "loop" | "reverse" | "mirror";
  repeatDelay?: number;
  /** When it has finished. */
  onComplete?: () => void;
}

const MOTION_EASES: Record<string, string> = { easeOut: "power2.out", easeIn: "power2.in", easeInOut: "power2.inOut", linear: "linear" };
const RUNNING = new WeakMap<Element, { tl: Timeline; settle: () => void }>();

/**
 * One element to new values, in Motion's shape: `animate(el, { y: 20 }, { type: "spring", bounce: 0.2 })`.
 * A list of values is keyframes, reached at `times`. A new call on the element takes over from the one
 * running there. Awaitable: it resolves when it's done.
 */
export function animate(el: Element, to: Record<string, Value | Value[]>, o: AnimateOptions = {}) {
  // Taken over: the one running stops where it is, and whoever waits on it is let go.
  const before = RUNNING.get(el);
  before?.tl.pause();
  const duration = o.duration ?? 0.3;
  // A spring taking over keeps going the way it was: Motion's interruptions.
  const rates: Record<string, number> = {};
  if (before && o.type === "spring") for (const k of Object.keys(to)) if (GPU.has(k)) rates[k] = before.tl.rateOf(el, k);
  before?.tl.commit();
  before?.settle();
  const easing = o.type === "spring" ? spring(o.bounce ?? 0.25) : typeof o.ease === "string" ? MOTION_EASES[o.ease] ?? o.ease : o.ease ?? "power2.out";
  const repeat = o.repeat === Infinity ? -1 : o.repeat ?? 0;
  const tl = new Timeline({ paused: true, repeat, yoyo: o.repeatType === "reverse" || o.repeatType === "mirror", repeatDelay: o.repeatDelay, onUpdate: (o as any).onFrame, onComplete: o.onComplete });
  const lists = Object.entries(to).filter(([, v]) => Array.isArray(v)) as [string, Value[]][];
  const single = Object.fromEntries(Object.entries(to).filter(([, v]) => !Array.isArray(v))) as Vars;
  const delay = o.delay ?? 0;
  const now0 = (k: string) => (k === "opacity" ? Number((el as HTMLElement).style.opacity || 1) : partsOf(el)[k as Part] ?? 0);
  for (const [k, v] of Object.entries(single)) {
    const rate = rates[k];
    if (!rate) continue;
    // The speed, as a share of the way per tween.
    const way = relative(now0(k), v as Value) - now0(k);
    if (way) tl.to(el, { [k]: v }, { duration, ease: spring(o.bounce ?? 0.25, (rate * duration) / way), at: delay });
    delete single[k];
  }
  if (Object.keys(single).length) tl.to(el, single, { duration, ease: easing, at: delay });
  for (const [key, values] of lists) {
    const times = o.times ?? values.map((_, i) => i / Math.max(1, values.length - 1));
    tl.set(el, { [key]: values[0]! }, delay);
    for (let i = 1; i < values.length; i++) {
      const span = (times[i]! - times[i - 1]!) * duration;
      tl.to(el, { [key]: values[i]! }, { duration: span, ease: easing, at: delay + times[i - 1]! * duration });
    }
  }
  let settle = () => {};
  const done = new Promise<void>((ok) => (settle = ok));
  RUNNING.set(el, { tl, settle });
  if (duration === 0 && delay === 0) {
    tl.seek(tl.duration);
    settle();
  } else {
    // Done: the end written inline and the compositor let go, so nothing piles up on the element.
    tl.finished.then(() => { tl.commit(); settle(); });
    tl.play();
  }
  return Object.assign(done, { timeline: tl, stop: () => (tl.pause(), settle()) });
}
/** One tween, playing now: `tween(el, { x: 100 }, { duration: 1 })`. */
export const tween = (targets: Targets, vars: Vars, o?: TweenOptions & TimelineOptions) => new Timeline(o).to(targets, vars, o);

/**
 * Plays while the element is on screen and pauses when it leaves; once played
 * through, a timeline that does not repeat stays at its end.
 */
export function onView(el: Element, tl: Timeline, { amount = 0.3 } = {}) {
  tl.pause();
  const io = new IntersectionObserver(([e]) => (e!.isIntersecting ? tl.play() : tl.pause()), { threshold: amount });
  io.observe(el);
  return () => io.disconnect();
}

/** Ties the playhead to scroll: the start as the element enters from below, the end as it leaves at the top. */
export function scrub(el: Element, tl: Timeline) {
  tl.pause();
  const on = () => {
    const r = el.getBoundingClientRect(), h = innerHeight;
    tl.progress(Math.max(0, Math.min(1, (h - r.top) / (h + r.height))));
  };
  on();
  addEventListener("scroll", on, { passive: true });
  addEventListener("resize", on);
  return () => { removeEventListener("scroll", on); removeEventListener("resize", on); };
}


/* ------------------------------------------------------------ per target */

/** Values given as functions (`(i, el, all) => …`) or `"random(a, b, snap)"`, computed for one target. */
function valuesFor(vars: Vars, i: number, el: Element, all: Element[]): Record<string, any> {
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(vars)) {
    let value: any = typeof v === "function" ? (v as any)(i, el, all) : v;
    if (typeof value === "string") {
      const r = /^random\(\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)(.*)$/.exec(value);
      if (r) value = `${utils.random(Number(r[1]), Number(r[2]), r[3] ? Number(r[3]) : 0)}${r[4] ?? ""}`;
    }
    out[k] = value;
  }
  return out;
}

/** Each target's delay from the tween's start, as a stagger says. */
function staggerOffsets(els: Element[], stagger: TweenOptions["stagger"]): number[] {
  const n = els.length;
  if (!stagger || n < 2) return els.map(() => 0);
  if (typeof stagger === "number") return els.map((_, i) => i * stagger);
  const from = stagger.from ?? "start";
  // Each target's place: its index, or its cell on a grid.
  let place: [number, number][];
  if (stagger.grid) {
    let [rows, cols] = stagger.grid === "auto" ? gridOf(els) : stagger.grid;
    rows = Math.max(1, rows); cols = Math.max(1, cols);
    place = els.map((_, i) => [Math.floor(i / cols), i % cols]);
  } else place = els.map((_, i) => [0, i]);
  const rows = Math.max(...place.map((p) => p[0])), cols = Math.max(...place.map((p) => p[1]));
  const origin: [number, number] =
    typeof from === "number" ? place[Math.min(n - 1, Math.max(0, from))]!
      : from === "end" ? [rows, cols]
        : from === "center" || from === "edges" ? [rows / 2, cols / 2]
          : [0, 0];
  let distance = place.map(([r, c]) => {
    const dy = r - origin[0], dx = c - origin[1];
    return stagger.axis === "x" ? Math.abs(dx) : stagger.axis === "y" ? Math.abs(dy) : Math.sqrt(dx * dx + dy * dy);
  });
  if (from === "edges") {
    const far = Math.max(...distance);
    distance = distance.map((d) => far - d);
  }
  if (from === "random") distance = shuffled(distance.map((_, i) => i));
  const far = Math.max(...distance) || 1;
  const e = ease(stagger.ease ?? "none");
  const total = stagger.amount ?? (stagger.each ?? 0.1) * far;
  return distance.map((d) => e(d / far) * total);
}

/** Rows and columns of targets laid out on the page, by where their tops fall. */
function gridOf(els: Element[]): [number, number] {
  const tops = els.map((e) => Math.round(e.getBoundingClientRect().top));
  const cols = tops.filter((t) => t === tops[0]).length || 1;
  return [Math.ceil(els.length / cols), cols];
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/* ------------------------------------------------------------ utils */

/** GSAP's `gsap.utils`, the ones worth having. */
export const utils = {
  clamp: (min: number, max: number, v: number) => Math.min(max, Math.max(min, v)),
  /** A value from one range to another. */
  mapRange: (inMin: number, inMax: number, outMin: number, outMax: number, v: number) => outMin + ((v - inMin) / (inMax - inMin || 1)) * (outMax - outMin),
  /** Between two numbers, colours (`"#f00"`, `"rgb(…)"`) or objects of numbers, at a share of the way. */
  interpolate(a: any, b: any, t: number): any {
    if (typeof a === "number") return a + (b - a) * t;
    const ca = rgba(String(a)), cb = rgba(String(b));
    if (ca && cb) return `rgba(${ca.map((c, i) => (i < 3 ? Math.round(c + (cb[i]! - c) * t) : +(c + (cb[i]! - c) * t).toFixed(3))).join(",")})`;
    if (a && typeof a === "object") return Object.fromEntries(Object.keys(a).map((k) => [k, utils.interpolate(a[k], b[k], t)]));
    return t < 1 ? a : b;
  },
  /** To the nearest step, or the nearest of a list of values. */
  snap: (step: number | number[], v: number) => (Array.isArray(step) ? step.reduce((best, s) => (Math.abs(s - v) < Math.abs(best - v) ? s : best), step[0]!) : Math.round(v / step) * step),
  /** Wrapped around a range: past the end comes back at the start. */
  wrap: (min: number, max: number, v: number) => { const r = max - min; return ((((v - min) % r) + r) % r) + min; },
  /** A random number between two, snapped to a step if given. */
  random: (min: number, max: number, step = 0) => { const v = min + Math.random() * (max - min); return step ? Math.round(v / step) * step : v; },
  /** Values spread over targets, as a stagger spreads time: `distribute({ base: 0, amount: 1, from: "center" })`. */
  distribute: (o: Stagger & { base?: number }) => (i: number, _el: Element, all: Element[]) => (o.base ?? 0) + staggerOffsets(all, { ...o, amount: o.amount ?? 1 })[i]!,
  /** Functions one after another: `pipe(clamp01, snap10)`. */
  pipe: (...fns: ((v: any) => any)[]) => (v: any) => fns.reduce((x, f) => f(x), v),
  toArray: (t: Targets, scope?: ParentNode) => elements(t, scope),
};

/* ------------------------------------------------------------ Motion's helpers */

/** Motion's `stagger()`: a delay for each target, for `animate`'s `delay` or a timeline's `stagger`. */
export const stagger = (each = 0.1, o: Omit<Stagger, "each"> = {}): Stagger => ({ each, ...o });

/**
 * A number from one value to another, not an element: each frame to `onUpdate`, as Motion's
 * `animate(0, 100, { onUpdate })`. Awaitable.
 */
export function animateValue(from: number, to: number, o: AnimateOptions & { onUpdate: (v: number) => void }) {
  const holder = document.createElement("span");
  holder.style.setProperty("--v", String(from));
  return animate(holder, { "--v": to }, { ...o, onFrame: () => o.onUpdate(Number(holder.style.getPropertyValue("--v"))) } as any);
}

/**
 * GSAP's `quickTo`: a function that sends one property toward each value it's given, smoothly, taking
 * over from wherever it was: for things that follow the pointer.
 */
export function quickTo(el: Element, key: string, o: AnimateOptions = {}) {
  return (value: Value) => animate(el, { [key]: value }, { duration: 0.4, ease: "power3.out", ...o });
}

/** Motion's `hover`: `start` when a pointer comes over (not a touch), and what it gives back when it leaves. */
export function hover(el: Element, start: (el: Element) => void | (() => void)) {
  let end: void | (() => void);
  const over = (e: Event) => { if ((e as PointerEvent).pointerType !== "touch") end = start(el); };
  const out = () => { if (typeof end === "function") end(); end = undefined; };
  el.addEventListener("pointerenter", over);
  el.addEventListener("pointerleave", out);
  return () => { el.removeEventListener("pointerenter", over); el.removeEventListener("pointerleave", out); };
}

/** Motion's `press`: `start` when pressed (pointer, finger, or Enter and Space when focused), what it gives back on release. */
export function press(el: Element, start: (el: Element) => void | ((info: { success: boolean }) => void)) {
  let end: void | ((info: { success: boolean }) => void);
  const down = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ") return;
    if (end) return;
    end = start(el);
    const up = (u: Event) => {
      if (u instanceof KeyboardEvent && u.key !== "Enter" && u.key !== " ") return;
      if (typeof end === "function") end({ success: u.type !== "pointercancel" && (u instanceof KeyboardEvent || el.contains(u.target as Node)) });
      end = undefined;
      window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); el.removeEventListener("keyup", up);
    };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up); el.addEventListener("keyup", up);
  };
  el.addEventListener("pointerdown", down);
  el.addEventListener("keydown", down);
  return () => { el.removeEventListener("pointerdown", down); el.removeEventListener("keydown", down); };
}

/** Motion's `inView`: `start` when it comes into view, and what it gives back when it leaves. */
export function inView(el: Element, start: (entry: IntersectionObserverEntry) => void | (() => void), { amount = 0.3, once = false } = {}) {
  let end: void | (() => void);
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting && !end) {
        end = start(entry) ?? (() => {});
        if (once) io.disconnect();
      } else if (!entry.isIntersecting && end) {
        if (typeof end === "function") end();
        end = undefined;
      }
    }
  }, { threshold: amount });
  io.observe(el);
  return () => io.disconnect();
}

/**
 * Layout animation, as GSAP's Flip and Motion's `layout`: where each element is noted, `change()`
 * moves things on the page, and each is animated from where it was to where it is now.
 */
export async function flip(targets: Targets, change: () => void | Promise<void>, o: AnimateOptions = {}) {
  const els = elements(targets);
  const before = new Map(els.map((el) => [el, el.getBoundingClientRect()]));
  await change();
  const moves = elements(targets).map((el) => {
    const was = before.get(el), now = el.getBoundingClientRect();
    if (!was || !now.width || !now.height) return null;
    const dx = was.left - now.left, dy = was.top - now.top, sx = was.width / now.width, sy = was.height / now.height;
    if (!dx && !dy && sx === 1 && sy === 1) return null;
    (el as HTMLElement).style.transformOrigin = "top left";
    return animate(el, { x: [dx, 0], y: [dy, 0], scaleX: [sx, 1], scaleY: [sy, 1] }, { duration: 0.45, type: "spring", bounce: 0.15, ...o });
  });
  await Promise.all(moves.filter(Boolean));
}

/**
 * GSAP's SplitText: an element's text as spans of characters, words or lines, to animate one at a
 * time. Screen readers still read the whole text. Gives the pieces, and a function to put it back.
 */
export function split(el: HTMLElement, by: "chars" | "words" | "lines" = "chars") {
  const original = el.innerHTML;
  const text = el.textContent ?? "";
  el.setAttribute("aria-label", text);
  const words = text.split(/(\s+)/);
  el.textContent = "";
  const pieces: HTMLElement[] = [];
  const wordEls: HTMLElement[] = [];
  for (const w of words) {
    if (/^\s+$/.test(w)) { el.append(document.createTextNode(w)); continue; }
    if (!w) continue;
    const word = document.createElement("span");
    word.setAttribute("aria-hidden", "true");
    word.style.display = "inline-block";
    word.dataset.word = "";
    if (by === "chars") {
      for (const ch of w) {
        const c = document.createElement("span");
        c.style.display = "inline-block";
        c.dataset.char = "";
        c.textContent = ch;
        word.append(c);
        pieces.push(c);
      }
    } else word.textContent = w;
    el.append(word);
    wordEls.push(word);
  }
  if (by === "words") pieces.push(...wordEls);
  if (by === "lines") {
    // Words sharing a top are a line: each line one span, measured as laid out now.
    const lines: HTMLElement[][] = [];
    let top = NaN;
    for (const w of wordEls) {
      const t = Math.round(w.getBoundingClientRect().top);
      if (t !== top) { lines.push([]); top = t; }
      lines[lines.length - 1]!.push(w);
    }
    el.textContent = "";
    for (const line of lines) {
      const l = document.createElement("span");
      l.style.display = "block";
      l.setAttribute("aria-hidden", "true");
      l.dataset.line = "";
      l.textContent = line.map((w) => w.textContent).join(" ");
      el.append(l);
      pieces.push(l);
    }
  }
  return { pieces, revert: () => { el.innerHTML = original; el.removeAttribute("aria-label"); } };
}
