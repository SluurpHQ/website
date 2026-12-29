import * as React from "react"
import { cn } from "cn"

import { glassGL, picture, type GlassSource } from "@/lib/liquid-glass-gl"
import { fluid, onScreen } from "@/lib/liquid-glass-fluid"

type GlassLook = {
  /** Corner radius in px, or "round" for half its width. */
  radius?: number | "round"
  /** How wide the curved edge is, in px. */
  bezel?: number
  /** How thick the glass is, in px: more bends more. */
  thickness?: number
  /** Refractive index: 1 bends nothing, 1.5 is glass, 2.4 diamond. */
  ior?: number
  surface?: "squircle" | "circle" | "concave" | "lip"
  /** How far the colours split at the edge, 0 to 1. */
  dispersion?: number
  /** Blur after the bending, in px. */
  blur?: number
  /** White over the glass, 0 to 1. */
  frost?: number
  /** The rim's light, 0 to 1. */
  specular?: number
  /** How much larger what is under it looks, as through a lens; 1 not at all. */
  magnify?: number
}

type LiquidGlassProps = GlassLook &
  Omit<React.ComponentProps<"div">, "children"> & {
    children?: React.ReactNode
    /**
     * What is behind it (an image, a canvas, a video covering its parent). Not given, it bends the nearest
     * `[data-glass-ground]` round it: that ground's canvas, image or video, or else a picture taken of it.
     */
    background?: GlassSource
    renderer?: "webgpu" | "webgl"
  }

/**
 * A pane of glass refracting what is behind it as real glass would (Snell's law over a curved bezel, dispersion,
 * blur, frost and a rim light), drawn by a shader (WebGPU, else WebGL). With nothing to bend, frosted glass.
 */
function LiquidGlass({ radius = 32, bezel = 24, thickness = 80, ior = 1.5, surface = "squircle", dispersion = 0.1, blur = 0.2, frost = 0.2, specular = 0.9, magnify = 1, background, renderer, className, style, children, ...rest }: LiquidGlassProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  // Read every frame, so a change of look needs no new canvas.
  const look = React.useRef<Required<GlassLook>>(null!)
  look.current = { radius, bezel, thickness, ior, surface, dispersion, blur, frost, specular, magnify }
  const [bent, setBent] = React.useState<{ source: GlassSource; ground: HTMLElement } | null>(null)

  // What it bends: given, the ground's own picture, or a picture taken of the ground, retaken as it changes.
  React.useEffect(() => {
    const el = ref.current!
    if (background) return setBent({ source: background, ground: el.parentElement! })
    const ground = el.closest<HTMLElement>("[data-glass-ground]")
    if (!ground) return
    const found = ground.querySelector<GlassSource>("[data-glass-picture]") ?? ground.querySelector<GlassSource>(":scope > canvas, :scope > img, :scope > video")
    if (found) return setBent({ source: found, ground })
    const pic = document.createElement("canvas")
    const glassy = (n: Element) => !!n.closest("[data-liquid-glass]")
    let asked = 0
    let live = true
    const again = () => {
      if (asked) return
      asked = requestAnimationFrame(() => {
        asked = 0
        picture(ground, glassy, pic).catch(() => {})
      })
    }
    picture(ground, glassy, pic)
      .then(() => live && setBent({ source: pic, ground }))
      .catch(() => {})
    const sized = new ResizeObserver(again)
    sized.observe(ground)
    const changed = new MutationObserver((all) => all.some((m) => !glassy(m.target instanceof Element ? m.target : m.target.parentElement!)) && again())
    changed.observe(ground, { subtree: true, childList: true, attributes: true, characterData: true })
    return () => {
      live = false
      cancelAnimationFrame(asked)
      sized.disconnect()
      changed.disconnect()
      setBent(null)
    }
  }, [background])

  // Drawn under its content every frame (a canvas or a video moves), none while scrolled away.
  const canvasRef = React.useRef<HTMLCanvasElement>(null)
  React.useEffect(() => {
    if (!bent) return
    const el = ref.current!
    const glass = glassGL(canvasRef.current!, renderer)
    const screen = onScreen(el)
    let frame = requestAnimationFrame(function tick() {
      frame = requestAnimationFrame(tick)
      if (!screen.seen()) return
      const l = look.current
      glass.draw(bent.source, el, bent.ground, { ...l, radius: l.radius === "round" ? el.offsetWidth / 2 : l.radius })
    })
    return () => {
      cancelAnimationFrame(frame)
      screen.stop()
      glass.dispose()
    }
  }, [bent, renderer])

  const r = radius === "round" ? "9999px" : `${radius}px`
  // Without a picture to bend: frosted, a sheen and a rim. Always: a soft shadow, a bright hairline on top, a darker one below.
  const lift = "0 8px 24px -6px rgb(0 0 0 / .25),0 1px 2px rgb(0 0 0 / .12),inset 0 1px 0 rgb(255 255 255 / .7),inset 0 -1px 0 rgb(0 0 0 / .1)"
  const frosted: React.CSSProperties = {
    backdropFilter: "blur(4px) saturate(1.35)",
    WebkitBackdropFilter: "blur(4px) saturate(1.35)",
    background: `linear-gradient(160deg,rgb(255 255 255 / .22),rgb(255 255 255 / 0) 38%,rgb(255 255 255 / 0) 72%,rgb(255 255 255 / .1)),hsl(0 0% 100% / ${frost})`,
    boxShadow: `${lift},inset 0 0 0 1px rgb(255 255 255 / .4),inset 0 0 10px 1px rgb(255 255 255 / .22),inset 0 -4px 8px -2px rgb(0 0 0 / .14)`,
  }
  return (
    <div {...rest} ref={ref} data-slot="liquid-glass" data-liquid-glass="" className={cn("relative isolate overflow-hidden", className)} style={{ borderRadius: r, ...(bent ? { boxShadow: lift } : frosted), ...style }}>
      {bent && <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]" />}
      {children}
    </div>
  )
}

/** A ground for glass to bend: a slowly drifting liquid of four colours (left to right), drawn on the GPU. */
function FluidGround({ colours, className, children, ...rest }: React.ComponentProps<"div"> & { colours?: [string, string, string, string] }) {
  const ref = React.useRef<HTMLDivElement>(null)
  const key = colours?.join() ?? ""
  // Before the glass inside looks for a picture: layout effects all run before passive ones.
  React.useLayoutEffect(() => {
    const canvas = fluid(colours ? { colours } : {})
    canvas.dataset.glassPicture = ""
    ref.current!.prepend(canvas)
    return () => canvas.remove()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return (
    <div {...rest} ref={ref} data-slot="fluid-ground" data-glass-ground="" className={cn("relative overflow-hidden", className)}>
      {children}
    </div>
  )
}

export { LiquidGlass, FluidGround, type GlassLook }
