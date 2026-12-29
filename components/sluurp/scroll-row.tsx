import * as React from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { cn } from "cn"

/**
 * A row too long for its width, scrolled sideways without a scrollbar: arrows fading in at the ends with more to
 * see, a wheel scrolls it, and the child at `inView` (the open tab) is kept in view.
 */
function ScrollRow({
  ground = "var(--background)",
  inView,
  arrowClassName,
  labels = {},
  className,
  children,
  ref,
  ...props
}: React.ComponentProps<"div"> & {
  /** The colour behind the arrows and their fade: the row's own background. */
  ground?: string
  inView?: number
  arrowClassName?: string
  labels?: { earlier?: string; more?: string }
}) {
  const row = React.useRef<HTMLDivElement>(null)
  const [ends, setEnds] = React.useState({ less: false, more: false })
  const measure = React.useCallback(() => {
    const el = row.current
    if (!el) return
    const next = { less: el.scrollLeft > 1, more: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 }
    setEnds((now) => (now.less === next.less && now.more === next.more ? now : next))
  }, [])
  React.useImperativeHandle(ref, () => row.current!, [])
  React.useEffect(() => {
    const el = row.current!
    const resized = new ResizeObserver(measure)
    const changed = new MutationObserver(measure)
    resized.observe(el)
    changed.observe(el, { childList: true })
    measure()
    // A wheel turned over it scrolls it sideways, when there is somewhere to go.
    const wheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener("wheel", wheel, { passive: false })
    return () => (resized.disconnect(), changed.disconnect(), el.removeEventListener("wheel", wheel))
  }, [measure])
  React.useEffect(() => {
    if (inView === undefined) return
    const child = row.current?.children[inView] as HTMLElement | undefined
    requestAnimationFrame(() => child?.scrollIntoView({ block: "nearest", inline: "nearest" }))
  }, [inView])
  const arrow = (left: boolean) => (
    <div className={cn("pointer-events-none absolute inset-y-0 flex", left ? "left-0" : "right-0 flex-row-reverse")}>
      <button
        type="button"
        aria-label={left ? (labels.earlier ?? "Scroll back") : (labels.more ?? "Scroll on")}
        className={cn("pointer-events-auto flex w-8 items-center justify-center text-muted-foreground hover:text-foreground", arrowClassName)}
        style={{ background: ground }}
        onClick={() => row.current?.scrollBy({ left: (left ? -1 : 1) * row.current.clientWidth * 0.8, behavior: "smooth" })}
      >
        {left ? <ChevronLeftIcon className="size-4" /> : <ChevronRightIcon className="size-4" />}
      </button>
      <span className="w-8" style={{ background: `linear-gradient(to ${left ? "left" : "right"}, transparent, ${ground})` }} />
    </div>
  )
  return (
    <div data-slot="scroll-row" className={cn("relative min-w-0", className)}>
      {/* Room for a field's 3px focus ring, which a scroller would cut, given back by the margin. */}
      <div
        ref={row}
        className="-m-[3px] flex h-[calc(100%+6px)] min-w-0 items-center overflow-x-auto p-[3px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onScroll={measure}
        {...props}
      >
        {children}
      </div>
      {ends.less && arrow(true)}
      {ends.more && arrow(false)}
    </div>
  )
}

export { ScrollRow }
