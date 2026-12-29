import * as React from "react"
import { cn } from "cn"

// What each kind of token is coloured; never red, which says something is wrong.
const KINDS = [
  "text-muted-foreground italic",
  "text-emerald-700 dark:text-emerald-400",
  "text-violet-700 dark:text-violet-400",
  "text-amber-700 dark:text-amber-400",
  "text-blue-700 dark:text-blue-400",
  "text-sky-700 dark:text-sky-400",
  "text-blue-700 dark:text-blue-400",
]
const TOKEN =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(true|false|null|undefined|const|let|var|return|import|from|export|default|new|function|interface|type|extends|implements|if|else|for|while|of|in|typeof|async|await|class)\b|(-?\b\d+(?:\.\d+)?\b)|(<\/?[a-zA-Z][\w-]*|\/?>)|([A-Za-z_$][\w$-]*)(?=\s*[:=])|\b([A-Za-z_$][\w$]*)(?=\s*\()/g

/** A line of TypeScript, JSX, CSS or JSON coloured: comments, strings, keywords, numbers, tags, names. */
export function highlight(code: string): React.ReactNode[] {
  const out: React.ReactNode[] = []
  let at = 0
  for (const m of code.matchAll(TOKEN)) {
    if (m.index < at) continue
    if (m.index > at) out.push(code.slice(at, m.index))
    const kind = m.slice(1).findIndex((g) => g !== undefined)
    at = m.index + m[0].length
    const open = kind === 4 ? /^<\/?/.exec(m[0]) : null
    if (kind === 4 && !open) {
      out.push(m[0])
      continue
    }
    if (open) {
      // A tag's name coloured, the bracket not; and `.class#id` written after it, as in Emmet.
      out.push(open[0], <span key={out.length} className={KINDS[4]}>{m[0].slice(open[0].length)}</span>)
      const tail = /^(?:[#.][\w-]+)+(?=>)/.exec(code.slice(at))
      if (tail) {
        out.push(<span key={out.length} className={KINDS[2]}>{tail[0]}</span>)
        at += tail[0].length
      }
      continue
    }
    out.push(<span key={out.length} className={KINDS[kind]}>{m[0]}</span>)
  }
  if (at < code.length) out.push(code.slice(at))
  return out
}

type CodeViewProps = Omit<React.ComponentProps<"div">, "onChange" | "ref"> & {
  code: string
  /** What each line is numbered, for lines taken from a longer file; 0 leaves one unnumbered. */
  lineNumbers?: number[]
  /** The line lit and brought into view, from 1; 0 for none. */
  line?: number
  /** How the lit line reads: where something is, or where something went wrong. */
  tone?: "focus" | "error"
  numbers?: boolean
  /** Typed into, as an editor, staying coloured as it is written. */
  editable?: boolean
  onChange?: (code: string) => void
}

/** The lit line, brought to the middle of `el` whenever it or the code changes, or `el` is resized. */
function useCentred(el: React.RefObject<HTMLElement | null>, rows: () => HTMLCollection | undefined, line: number, code: string) {
  React.useEffect(() => {
    const box = el.current
    if (!box) return
    const place = () => {
      const row = line ? (rows()?.[line - 1] as HTMLElement | undefined) : undefined
      box.scrollLeft = 0
      box.scrollTop = row ? row.offsetTop - box.clientHeight / 2 + row.offsetHeight / 2 : 0
    }
    let soon = 0
    const resized = new ResizeObserver(() => (soon ||= requestAnimationFrame(() => ((soon = 0), place()))))
    resized.observe(box)
    requestAnimationFrame(place)
    return () => resized.disconnect()
  }, [line, code])
}

function Lines({ code, line = 0, lineNumbers, tone = "focus", numbers = true, className, ref, ...props }: Omit<CodeViewProps, "editable" | "onChange" | "ref"> & { ref?: React.Ref<HTMLPreElement> }) {
  return (
    <pre ref={ref} className={cn("relative m-0 min-h-0 overflow-auto py-[var(--code-py,0.75rem)] font-mono text-xs leading-relaxed", className)} {...(props as React.ComponentProps<"pre">)}>
      {code.split(/\r?\n/).map((text, i) => (
        <div key={i} className={cn("flex w-max min-w-full", line === i + 1 && (tone === "error" ? "bg-destructive/15" : "bg-primary/10"))}>
          {numbers ? (
            <span className="w-10 shrink-0 pr-4 text-right text-muted-foreground/50 tabular-nums select-none">{lineNumbers?.length ? lineNumbers[i] || "" : i + 1}</span>
          ) : (
            <span className="w-3 shrink-0" />
          )}
          <span className="pr-3 whitespace-pre">{text ? highlight(text) : " "}</span>
        </div>
      ))}
    </pre>
  )
}

/** Code shown with line numbers and colours, a line lit and kept in view; `editable`, a small editor too. */
function CodeView({ code, line = 0, lineNumbers, tone, numbers = true, editable, onChange, className, ...props }: CodeViewProps) {
  const box = React.useRef<HTMLElement>(null)
  const pre = () => (editable ? box.current?.querySelector("pre") : box.current)?.children
  useCentred(box, pre, line, code)
  if (!editable) return <Lines ref={box as React.Ref<HTMLPreElement>} data-slot="code-view" code={code} line={line} lineNumbers={lineNumbers} tone={tone} numbers={numbers} className={className} {...props} />
  // The coloured lines under a transparent textarea holding the same text: typed into, coloured as written.
  return (
    <div ref={box as React.Ref<HTMLDivElement>} data-slot="code-view" className={cn("min-h-0 overflow-auto font-mono text-xs", className)} {...props}>
      <div className="relative grid w-max min-w-full">
        <div className="col-start-1 row-start-1">
          <Lines code={code} line={line} lineNumbers={lineNumbers} tone={tone} numbers={numbers} className="overflow-visible text-[length:inherit] leading-relaxed" />
        </div>
        <textarea
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          aria-label="Code"
          value={code}
          onChange={(e) => onChange?.(e.target.value)}
          className={cn(
            "relative col-start-1 row-start-1 m-0 resize-none overflow-hidden border-0 bg-transparent py-[var(--code-py,0.75rem)] pr-3 font-mono text-[length:inherit] leading-relaxed whitespace-pre text-transparent caret-foreground outline-none [field-sizing:content]",
            numbers ? "pl-10" : "pl-3",
          )}
        />
      </div>
    </div>
  )
}

export { CodeView }
