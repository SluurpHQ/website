import * as React from "react"
import { cn } from "cn"

import { onView, timeline, type Timeline } from "@/lib/tween"

type ScenePlay = "view" | "always" | "paused"
type SceneProps = {
  /** Plays when on screen ("view", the default), always, or waits to be played ("paused"). */
  play?: ScenePlay
  className?: string
  /** Given the scene's timeline once built, as for a TimelineView. */
  onTimeline?: (tl: Timeline | null) => void
}

const TILE = "color-mix(in oklab, var(--foreground) 7%, var(--background))"
const EDGE = "color-mix(in oklab, var(--foreground) 16%, transparent)"
const ACCENT = { "--accent": "var(--scene-accent, var(--primary))" } as React.CSSProperties

const all = (root: HTMLElement, sel: string) => [...root.querySelectorAll<HTMLElement>(sel)]

/** Builds a scene's timeline on its root once laid out; plays it as asked and kills it when the scene goes or changes. */
function useScene(build: (root: HTMLElement) => Timeline | undefined, play: ScenePlay = "view", deps: React.DependencyList = [], onTimeline?: (tl: Timeline | null) => void) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    const root = ref.current
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const tl = build(root)
    if (!tl) return
    const stop = play === "view" ? onView(root, tl) : undefined
    if (play === "paused") tl.pause()
    onTimeline?.(tl)
    return () => {
      onTimeline?.(null)
      stop?.()
      tl.kill()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [play, ...deps])
  return ref
}

/** Layers stacked flat, then lifted apart in 3D, from the bottom one up. */
function IsoStack({ layers = ["Data", "Server", "App"], mark, size = 200, play, onTimeline, className }: SceneProps & { layers?: string[]; mark?: React.ReactNode; size?: number }) {
  const ref = useScene(
    (root) => {
      const els = all(root, "[data-layer]")
      const tl = timeline({ repeat: -1, yoyo: true, repeatDelay: 0.6, scope: root })
        .fromTo(els, { z: 0, opacity: 0.4 }, { z: 0, opacity: 1 }, { duration: 0.4, stagger: 0.05 })
        .label("lift")
      els.slice(1).forEach((el, i) => tl.to(el, { z: (i + 1) * (size * 0.28) }, { duration: 1.2, ease: "spring(0.25)", at: `lift+=${i * 0.06}` }))
      tl.fromTo(els.slice(0, -1), { "--apart": 0 }, { "--apart": 1 }, { duration: 1.1, ease: "power3.inOut", at: "lift" })
      tl.fromTo(els[0]!, { "--glow": 0.2 }, { "--glow": 0.75 }, { duration: 1.1, ease: "sine.inOut", at: "lift" })
      return tl
    },
    play,
    [layers.join("\n"), size],
    onTimeline
  )
  return (
    <div ref={ref} data-slot="iso-stack" className={cn("relative grid place-items-center [perspective:1400px]", className)} style={{ height: size * 1.6, ...ACCENT }}>
      <div className="relative [transform:rotateX(58deg)_rotateZ(-45deg)] [transform-style:preserve-3d]" style={{ width: size, height: size }}>
        {layers.map((name, i) => (
          <div
            key={i}
            data-layer={i}
            className="absolute inset-0 grid place-items-center rounded-2xl"
            style={
              i === 0
                ? { background: TILE, border: "1px solid color-mix(in oklab, var(--accent) 70%, transparent)", boxShadow: `0 0 0 1px ${EDGE} inset, 0 30px 60px -10px color-mix(in oklab, var(--accent) calc(var(--glow, 0.4) * 100%), transparent)` }
                : { border: `1px dashed ${EDGE}`, background: "color-mix(in oklab, var(--background) 40%, transparent)" }
            }
          >
            {i === layers.length - 1 && mark !== undefined && <span className="text-3xl font-bold text-(--accent)">{mark}</span>}
            {/* A covered layer's name shows only as far as the one above has lifted. */}
            <span className="absolute right-3 bottom-2 font-mono text-[10px] tracking-widest text-muted-foreground uppercase" style={{ opacity: i < layers.length - 1 ? "var(--apart, 1)" : 1 }}>
              {name}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

type TerminalLine = {
  text: string
  /** Typed a letter at a time, as a command is. */
  typed?: boolean
  tone?: "plain" | "muted" | "good" | "accent"
  /** Seconds before it shows, after the line above. */
  wait?: number
}

const TONES = { plain: "text-zinc-100", muted: "text-zinc-400", good: "text-emerald-400", accent: "text-(--accent)" }

/** A terminal replaying a session: commands typed, their output shown line by line. */
function TerminalReplay({ lines = [], title = "Terminal", loop, play, onTimeline, className }: SceneProps & { lines?: TerminalLine[]; title?: string; /** Plays again after this many seconds. */ loop?: number }) {
  const ref = useScene(
    (root) => {
      const rows = all(root, "[data-row]")
      const caret = root.querySelector<HTMLElement>("[data-caret]")!
      const home = caret.parentElement!
      caret.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, iterations: Infinity, easing: "steps(2, jump-none)" })
      const tl = timeline({ repeat: loop !== undefined ? -1 : 0, repeatDelay: 0.3 })
        .set(rows, { opacity: 0 }, 0)
        .call(() => home.append(caret), 0)
      lines.forEach((l, i) => {
        const row = rows[i]!
        const at = `+=${l.wait ?? (l.typed ? 0.5 : 0.12)}`
        if (l.typed) {
          tl.set(row, { opacity: 1 }, at).call(() => row.append(caret), "<")
          tl.fromTo(row.querySelector("[data-typed]")!, { text: "" }, { text: l.text }, { duration: l.text.length * 0.04, ease: "linear" })
          tl.call(() => home.append(caret))
        } else tl.fromTo(row, { opacity: 0, y: 4 }, { opacity: 1, y: 0 }, { duration: 0.25, ease: "power2.out", at })
      })
      if (loop !== undefined) tl.to(rows, { opacity: 0 }, { duration: 0.35, ease: "power1.in", at: `+=${loop}` })
      // The caret is moved by hand, so it goes back home before React sees the rows again.
      return Object.assign(tl, { kill: ((k) => () => (home.append(caret), k()))(tl.kill.bind(tl)) })
    },
    play,
    [JSON.stringify(lines), loop],
    onTimeline
  )
  return (
    <div ref={ref} data-slot="terminal-replay" className={cn("overflow-hidden rounded-xl border border-white/10 bg-zinc-950 font-mono text-[13px] leading-6 shadow-2xl", className)} style={ACCENT}>
      <div className="flex items-center gap-1.5 border-b border-white/10 px-3 py-2">
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="size-2.5 rounded-full bg-white/15" />
        <span className="ml-2 text-xs text-zinc-500">{title}</span>
      </div>
      <div className="min-h-40 px-4 py-3">
        {lines.map((l, i) => (
          <div key={i} data-row className={cn("break-words whitespace-pre-wrap", TONES[l.tone ?? (l.typed ? "plain" : "muted")])}>
            {l.typed ? (
              <>
                <span className="text-zinc-500">$ </span>
                <span data-typed>{l.text}</span>
              </>
            ) : (
              l.text
            )}
          </div>
        ))}
        <div className="h-6">
          <span data-caret className="ml-0.5 inline-block h-4 w-2 translate-y-0.5 bg-zinc-300" />
        </div>
      </div>
    </div>
  )
}

/** One thing fanned out to many: a tag travels along a wire to each target in turn, lighting it. */
function FanOut({
  targets = ["react", "vue", "svelte", "solid"],
  prefix = "",
  command,
  mark = "◆",
  play,
  onTimeline,
  className,
}: SceneProps & {
  targets?: string[]
  /** On the travelling tag, before each target's name. */
  prefix?: string
  /** Typed above for each target, as in a terminal. */
  command?: string
  mark?: React.ReactNode
}) {
  const ref = useScene(
    (root) => {
      const tag = root.querySelector("[data-tag]")!
      const wire = root.querySelector("[data-wire]")!
      const typed = root.querySelector("[data-command]")
      const lits = all(root, "[data-lit]")
      const items = all(root, "[data-target]")
      const tl = timeline({ repeat: -1 })
      targets.forEach((t, i) => {
        tl.label(`t${i}`)
        if (typed) tl.set(typed, { text: t }, `t${i}`).fromTo(typed, { opacity: 0, y: 6 }, { opacity: 1, y: 0 }, { duration: 0.5, ease: "spring(0.2)", at: `t${i}` })
        tl.set(wire, { opacity: 1 }, `t${i}`)
          .fromTo(wire, { draw: 0 }, { draw: 1 }, { duration: 0.55, ease: "power2.inOut", at: `t${i}+=0.1` })
          .set(tag, { text: prefix + t }, `t${i}`)
          .fromTo(tag, { opacity: 0, scale: 0.85 }, { opacity: 1, scale: 1 }, { duration: 0.5, ease: "spring(0.3)", at: `t${i}+=0.15` })
          .label(`hit${i}`, `t${i}+=0.6`)
          .to(lits[i]!, { opacity: 1 }, { duration: 0.2, at: `hit${i}` })
          .fromTo(items[i]!, { x: 0 }, { x: -6 }, { duration: 0.5, ease: "spring(0.2)", at: `hit${i}` })
          .to(wire, { opacity: 0 }, { duration: 0.3, at: `hit${i}+=0.3` })
          .to(lits[i]!, { opacity: 0 }, { duration: 0.35, at: `hit${i}+=0.9` })
          .to(items[i]!, { x: 0 }, { duration: 0.45, ease: "spring(0)", at: "<" })
          .to(tag, { opacity: 0, y: -3 }, { duration: 0.2, ease: "power1.in", at: `hit${i}+=1.05` })
        if (typed) tl.to(typed, { opacity: 0, y: -3 }, { duration: 0.2, ease: "power1.in", at: "<" })
        tl.set(tag, { y: 0 }, `hit${i}+=1.3`)
      })
      return tl
    },
    play,
    [targets.join("\n"), prefix, command],
    onTimeline
  )
  return (
    <div ref={ref} data-slot="fan-out" className={cn("relative py-6", className)} style={ACCENT}>
      {command && (
        <p className="mb-5 truncate font-mono text-xs text-foreground/60">
          <span className="text-(--accent)">$ </span>
          {command} <span data-command className="inline-block">{targets[0] ?? ""}</span>
        </p>
      )}
      <div className="flex items-center justify-between gap-4">
        <div
          className="grid size-[clamp(5rem,4rem+4cqi,6rem)] shrink-0 place-items-center rounded-2xl text-2xl font-bold text-(--accent)"
          style={{ background: TILE, border: "1px solid color-mix(in oklab, var(--accent) 60%, transparent)", boxShadow: "0 20px 50px -15px color-mix(in oklab, var(--accent) 60%, transparent)" }}
        >
          {mark}
        </div>
        <div className="relative flex w-[clamp(6rem,5rem+4cqi,7rem)] shrink-0 items-center">
          <svg className="absolute inset-x-0 top-1/2 h-px w-full -translate-y-1/2 overflow-visible" preserveAspectRatio="none" viewBox="0 0 100 1">
            <line data-wire x1="0" y1="0.5" x2="100" y2="0.5" stroke="var(--accent)" strokeWidth="1.5" />
          </svg>
          <span data-tag className="relative z-10 mx-auto inline-block max-w-full truncate rounded-md border border-(--accent)/60 bg-background px-2 py-1 font-mono text-xs">
            {prefix}
          </span>
        </div>
        <ul className="grid shrink-0 gap-1.5">
          {targets.map((t) => (
            <li key={t} data-target={t} className="relative overflow-hidden rounded-lg border px-3 py-1.5 font-mono text-xs" style={{ background: TILE, borderColor: EDGE }}>
              <span data-lit className="absolute inset-0 bg-(--accent)/20 opacity-0" />
              <span className="relative">{t}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Sides({ depth }: { depth: number }) {
  const layers = Math.max(2, Math.round(depth / 1.5))
  return Array.from({ length: layers }, (_, k) => {
    const down = (k + 1) / layers
    return (
      <span
        key={k}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit]"
        style={{
          transform: `translateZ(${-(k + 1) * (depth / layers)}px)`,
          background: `color-mix(in oklab, color-mix(in oklab, var(--accent) calc(var(--lit, 0) * ${Math.round(60 - 30 * down)}%), ${TILE}), black ${Math.round(8 + 22 * down)}%)`,
        }}
      />
    )
  })
}

type IsoItem = { name: string; icon?: React.ReactNode }

/** Tiles on an isometric grid: risen in a wave, lit one by one; under the pointer, a tile lifts and the loop rests. */
function IsoGrid({ items = [], columns = 3, tile = 72, play, onTimeline, className }: SceneProps & { items?: IsoItem[]; columns?: number; tile?: number }) {
  const rowsCount = Math.ceil(items.length / columns)
  const gap = tile * 0.22
  const w = columns * tile + (columns - 1) * gap
  const h = rowsCount * tile + (rowsCount - 1) * gap
  const place = (i: number): React.CSSProperties => ({ left: (i % columns) * (tile + gap), top: Math.floor(i / columns) * (tile + gap), width: tile, height: tile })
  const ref = useScene(
    (root) => {
      const tiles = all(root, "[data-tile]")
      const lits = all(root, "[data-lit]")
      const hits = all(root, "[data-hit]")
      const wave = { each: 0.08, grid: [rowsCount, columns] as [number, number], from: "start" as const }
      const tl = timeline({ repeat: -1, repeatDelay: 0.3 })
        .fromTo(tiles, { z: -40, opacity: 0 }, { z: 0, opacity: 1 }, { duration: 0.7, stagger: wave, ease: "spring(0.3)" })
        .label("shown")
      tiles.forEach((t, i) => {
        tl.to(t, { z: 16 }, { duration: 0.6, ease: "spring(0.35)", at: `shown+=${0.2 + i * 0.4}` })
          .to(lits[i]!, { opacity: 1 }, { duration: 0.25, at: "<" })
          .to(t, { z: 0 }, { duration: 0.6, ease: "spring(0.15)", at: "+=0.35" })
          .to(lits[i]!, { opacity: 0 }, { duration: 0.4, at: "<" })
      })
      tl.to(tiles, { z: -16, opacity: 0 }, { duration: 0.3, stagger: { ...wave, each: 0.03 }, ease: "power1.in", at: "+=0.5" })
      let resting = false
      let held = -1
      const lift = (i: number, up: boolean) =>
        timeline({ scope: root })
          .to(tiles[i]!, { z: up ? 22 : 0, "--lit": up ? 1 : 0 }, { duration: up ? 0.5 : 0.55, ease: up ? "spring(0.35)" : "spring(0.1)" })
          .to(lits[i]!, { opacity: up ? 1 : 0 }, { duration: 0.3, at: "<" })
      const rest = () => {
        if (resting) return
        resting = true
        tl.pause()
        tl.seek("shown")
        for (const l of lits) l.style.opacity = "0"
      }
      const off = new AbortController()
      const o = { signal: off.signal }
      hits.forEach((t, i) => {
        t.addEventListener("pointerenter", () => (rest(), lift(i, true)), o)
        t.addEventListener("pointerdown", () => ((held = i), rest(), lift(i, true)), o)
        t.addEventListener("pointerleave", () => held !== i && lift(i, false), o)
      })
      addEventListener(
        "pointerup",
        () => {
          const was = held
          held = -1
          if (was >= 0 && !hits[was]!.matches(":hover")) lift(was, false)
        },
        o
      )
      root.addEventListener(
        "pointerleave",
        () => {
          if (held >= 0) return
          resting = false
          tl.play()
        },
        o
      )
      return Object.assign(tl, { kill: ((k) => () => (off.abort(), k()))(tl.kill.bind(tl)) })
    },
    play,
    [items.map((i) => i.name).join("\n"), columns, tile],
    onTimeline
  )
  const spot = React.useRef<HTMLSpanElement>(null)
  const follow = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`)
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`)
    if (spot.current) spot.current.style.opacity = "1"
  }
  return (
    <div
      ref={ref}
      data-slot="iso-grid"
      onPointerMove={follow}
      onPointerLeave={() => spot.current && (spot.current.style.opacity = "0")}
      className={cn("relative grid place-items-center select-none [perspective:1400px]", className)}
      style={{ height: Math.max(w, h) * 1.1 + 40, ...ACCENT }}
    >
      {/* A soft light under the pointer, wider than the scene so it fades rather than ends at its edge. */}
      <span
        ref={spot}
        aria-hidden="true"
        className="pointer-events-none absolute -inset-[14rem] z-10 opacity-0 mix-blend-screen transition-opacity duration-300"
        style={{ background: "radial-gradient(14rem 14rem at calc(var(--mx, 50%) + 14rem) calc(var(--my, 50%) + 14rem), color-mix(in oklab, var(--accent) 35%, transparent), transparent 70%)" }}
      />
      <div className="relative [transform:rotateX(58deg)_rotateZ(-45deg)] [transform-style:preserve-3d]" style={{ width: w, height: h }}>
        {items.map((it, i) => (
          <div key={it.name} data-tile={it.name} className="pointer-events-none absolute grid place-items-center rounded-xl text-muted-foreground [transform-style:preserve-3d]" style={{ ...place(i), background: TILE, border: `1px solid ${EDGE}` }}>
            <Sides depth={Math.round(tile * 0.16)} />
            <span data-lit className="absolute inset-0 rounded-[inherit] bg-(--accent)/25 opacity-0 shadow-[0_0_30px_-4px_var(--accent)]" />
            <span className="relative grid [transform:rotateZ(45deg)] place-items-center gap-1.5 text-center text-foreground" style={{ "--icon": `${Math.round(tile * 0.3)}px` } as React.CSSProperties}>
              <span className="grid place-items-center [&_svg]:size-(--icon)">{it.icon}</span>
              <span className="font-semibold" style={{ fontSize: Math.max(11, Math.round(tile * 0.13)) }}>
                {it.name}
              </span>
            </span>
          </div>
        ))}
        {/* Where the pointer is read: flat and still, so a lifted tile never slips out from under it. */}
        {items.map((it, i) => (
          <div key={it.name} data-hit={it.name} className="absolute rounded-xl" style={place(i)} />
        ))}
      </div>
    </div>
  )
}

/** Text shown a word at a time inside a BuildUp block. */
function Words({ children }: { children: string }) {
  return children.split(/(\s+)/).map((t, i) =>
    /^\s+$/.test(t) ? (
      t
    ) : (
      <span key={i} data-word className="inline-block">
        {t}
      </span>
    )
  )
}

/** Blocks marked `data-build` appear in order; the words of a `<Words>` inside one, a word at a time. */
function BuildUp({ children, loop, play, onTimeline, className }: SceneProps & { children?: React.ReactNode; /** Seconds it holds, built, before building again; once when not given. */ loop?: number }) {
  const ref = useScene(
    (root) => {
      const blocks = all(root, "[data-build]")
      const tl = timeline({ repeat: loop !== undefined ? -1 : 0, repeatDelay: 0.3 }).set(blocks, { opacity: 0 }, 0)
      blocks.forEach((b, i) => {
        tl.fromTo(b, { opacity: 0 }, { opacity: 1 }, { duration: 0.5, ease: "power2.out", at: i ? "-=0.35" : 0.2 })
        const words = all(b, "[data-word]")
        if (words.length) tl.fromTo(words, { opacity: 0 }, { opacity: 1 }, { duration: 0.35, stagger: 0.06, ease: "power2.out", at: "<" })
      })
      if (loop !== undefined) tl.to(blocks, { opacity: 0 }, { duration: 0.3, ease: "power1.in", at: `+=${loop}` })
      return tl
    },
    play,
    [loop],
    onTimeline
  )
  return (
    <div ref={ref} data-slot="build-up" className={cn("relative", className)}>
      {children}
    </div>
  )
}

export { IsoStack, TerminalReplay, FanOut, IsoGrid, BuildUp, Words, useScene, type TerminalLine, type IsoItem, type ScenePlay }
