import * as React from "react"
import { ChevronDownIcon, MinusIcon, PlusIcon, StarIcon } from "lucide-react"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useControllable } from "@/hooks/use-controllable"

/** Lucide's star, filled. */
const Star = ({ className }: { className?: string }) => <StarIcon className={cn("size-4 shrink-0 fill-current", className)} strokeWidth={0} aria-hidden />

/** Stars out of 5 (halves as half stars), and how many reviews. */
function Rating({ value = 0, count, className }: { value?: number; count?: number; className?: string }) {
  return (
    <span
      data-slot="rating"
      className={cn("inline-flex items-center gap-1.5 text-sm", className)}
      role="img"
      aria-label={`${value} out of 5 stars${count !== undefined ? `, ${count} reviews` : ""}`}
    >
      <span className="relative inline-flex text-muted-foreground/30" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star key={i} />
        ))}
        <span className="absolute inset-0 inline-flex overflow-hidden text-amber-400" style={{ width: `${(value / 5) * 100}%` }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} />
          ))}
        </span>
      </span>
      {count !== undefined && <span className="text-muted-foreground tabular-nums">({count})</span>}
    </span>
  )
}

/** Stars to give: pointed at they light, pressed they are given; the arrow keys move between them. */
function RatingInput({
  value,
  defaultValue = 0,
  onValueChange,
  of,
  size = "default",
  disabled = false,
  className,
}: {
  value?: number
  defaultValue?: number
  onValueChange?: (stars: number) => void
  /** What is rated, for the stars' names: "3 stars for Hawkeye". */
  of?: string
  size?: "default" | "lg"
  disabled?: boolean
  className?: string
}) {
  const [current, setCurrent] = useControllable(value, defaultValue, onValueChange)
  const [hover, setHover] = React.useState(0)
  const shown = hover || current
  return (
    <span role="radiogroup" aria-label={of ? `Rate ${of}` : "Rating"} className={cn("inline-flex gap-0.5", className)} onMouseLeave={() => setHover(0)}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          disabled={disabled}
          aria-checked={current === n}
          aria-label={`${n} ${n === 1 ? "star" : "stars"}${of ? ` for ${of}` : ""}`}
          tabIndex={current === n || (!current && n === 1) ? 0 : -1}
          className={cn("rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50", shown >= n ? "text-amber-400" : "text-muted-foreground/50")}
          onMouseEnter={() => !disabled && setHover(n)}
          onClick={() => setCurrent(n)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0
            if (!step) return
            e.preventDefault()
            const next = Math.min(5, Math.max(1, (current || 0) + step))
            setCurrent(next)
            ;(e.currentTarget.parentElement?.children[next - 1] as HTMLElement | undefined)?.focus()
          }}
        >
          <StarIcon aria-hidden className={cn(size === "lg" ? "size-8" : "size-6", shown >= n ? "fill-current" : "fill-none")} strokeWidth={1.5} />
        </button>
      ))}
    </span>
  )
}

/** A price as it reads, and what it was, struck through, when it dropped. */
function Price({ value, was, className }: { value?: React.ReactNode; was?: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-baseline gap-2", className)}>
      <span className="font-semibold tabular-nums">{value}</span>
      {was && <s className="text-sm text-muted-foreground tabular-nums">{was}</s>}
    </span>
  )
}

type Product = {
  id: string
  name: React.ReactNode
  /** A line under the name: a colour, a size, a maker. */
  detail?: React.ReactNode
  price?: React.ReactNode
  was?: React.ReactNode
  image?: string
  alt?: string
  href?: string
  rating?: number
  reviews?: number
  /** A small label on its picture: "New", "−20%". */
  tag?: React.ReactNode
  /** Sold out: shown, but not added. */
  soldOut?: boolean
}

/** A product: its picture (a + to add, shown on hover where there is one), name, price and stars. */
function ProductCard({ product: p, onAdd, className }: { product: Product; onAdd?: (product: Product) => void; className?: string }) {
  return (
    <div data-slot="product-card" className={cn("group relative grid gap-3", className)}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-muted">
        {p.image && <img src={p.image} alt={p.alt ?? ""} loading="lazy" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />}
        {p.tag && <span className="absolute top-3 left-3 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium shadow-xs backdrop-blur">{p.tag}</span>}
        {p.soldOut && <span className="absolute inset-x-3 bottom-3 rounded-full bg-background/90 py-2 text-center text-xs font-medium backdrop-blur">Sold out</span>}
        {onAdd && !p.soldOut && (
          <button
            type="button"
            onClick={() => onAdd(p)}
            aria-label={`Add ${typeof p.name === "string" ? p.name : "it"} to the cart`}
            className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-foreground text-background shadow-lg transition-[opacity,translate,scale] hover:scale-105 pointer-fine:translate-y-2 pointer-fine:opacity-0 pointer-fine:group-hover:translate-y-0 pointer-fine:group-hover:opacity-100 pointer-fine:focus-visible:translate-y-0 pointer-fine:focus-visible:opacity-100"
          >
            <PlusIcon className="size-5" />
          </button>
        )}
      </div>
      <div className="grid gap-1">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-sm font-medium">
            {p.href ? (
              <a href={p.href} className="after:absolute after:inset-0 after:content-['']">
                {p.name}
              </a>
            ) : (
              p.name
            )}
          </h3>
          <Price value={p.price} was={p.was} className="text-sm" />
        </div>
        {p.detail && <p className="text-sm text-muted-foreground">{p.detail}</p>}
        {p.rating !== undefined && <Rating value={p.rating} count={p.reviews} className="mt-1" />}
      </div>
    </div>
  )
}

/** Products, as many to a row as fit (two at least on a phone). */
function ProductGrid({ products = [], onAdd, className }: { products?: Product[]; onAdd?: (product: Product) => void; className?: string }) {
  return (
    <div className={cn("grid grid-cols-[repeat(auto-fill,minmax(min(45%,12rem),1fr))] gap-x-4 gap-y-8", className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} onAdd={onAdd} />
      ))}
    </div>
  )
}

type CartLine = { id: string; name: React.ReactNode; detail?: React.ReactNode; image?: string; /** The line's price, as it reads. */ price: React.ReactNode; quantity: number }

type Summary = {
  /** The totals in order: subtotal, shipping, taxes. */
  rows?: { label: React.ReactNode; value: React.ReactNode }[]
  total?: React.ReactNode
  /** Under the total: a checkout button. */
  action?: React.ReactNode
  /** A line under it all: "Taxes calculated at checkout". */
  note?: React.ReactNode
}

/** An order's totals, the total last and bold, a button and a note under them. */
function OrderSummary({ rows = [], total, action, note, className }: Summary & { className?: string }) {
  return (
    <div data-slot="order-summary" className={cn("grid gap-4", className)}>
      <dl className="grid gap-2 text-sm">
        {rows.map((r, i) => (
          <div key={i} className="flex justify-between gap-4">
            <dt className="text-muted-foreground">{r.label}</dt>
            <dd className="tabular-nums">{r.value}</dd>
          </div>
        ))}
        {total !== undefined && (
          <div className="mt-2 flex justify-between gap-4 border-t pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd className="tabular-nums">{total}</dd>
          </div>
        )}
      </dl>
      {action}
      {note && <p className="text-center text-xs text-muted-foreground">{note}</p>}
    </div>
  )
}

/** The cart, sliding in from the side: its lines (more, fewer, removed) and the totals with Check out. */
function CartDrawer({
  open,
  onOpenChange,
  lines = [],
  onQuantity,
  summary = {},
  onCheckout,
  title = "Your cart",
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  lines?: CartLine[]
  /** A line and its new quantity; 0 takes it out. */
  onQuantity?: (line: CartLine, quantity: number) => void
  summary?: Summary
  onCheckout?: () => void
  title?: React.ReactNode
}) {
  const step = (l: CartLine, by: number) => onQuantity?.(l, Math.max(0, l.quantity + by))
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-md flex-col gap-0">
        <SheetHeader>
          <SheetTitle>{title}</SheetTitle>
        </SheetHeader>
        {lines.length ? (
          <ul className="grid flex-1 content-start divide-y overflow-y-auto border-y">
            {lines.map((l) => (
              <li key={l.id} className="flex gap-4 px-4 py-4">
                <span className="size-20 shrink-0 overflow-hidden rounded-xl bg-muted">{l.image && <img src={l.image} alt="" className="size-full object-cover" />}</span>
                <div className="grid min-w-0 flex-1 content-between gap-2">
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="grid min-w-0">
                      <span className="truncate font-medium">{l.name}</span>
                      {l.detail && <span className="text-muted-foreground">{l.detail}</span>}
                    </span>
                    <span className="tabular-nums">{l.price}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center rounded-full border">
                      <Button variant="ghost" size="icon" className="rounded-full" aria-label="One fewer" onClick={() => step(l, -1)}>
                        <MinusIcon />
                      </Button>
                      <span className="min-w-6 text-center text-sm tabular-nums" aria-live="polite">
                        {l.quantity}
                      </span>
                      <Button variant="ghost" size="icon" className="rounded-full" aria-label="One more" onClick={() => step(l, 1)}>
                        <PlusIcon />
                      </Button>
                    </span>
                    <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => onQuantity?.(l, 0)}>
                      Remove
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="flex-1 py-12 text-center text-sm text-muted-foreground">Your cart is empty.</p>
        )}
        {lines.length > 0 && (
          <SheetFooter>
            <OrderSummary
              {...summary}
              className="w-full"
              action={
                <Button className="min-h-11 w-full rounded-full" onClick={onCheckout}>
                  Check out
                </Button>
              }
            />
          </SheetFooter>
        )}
      </SheetContent>
    </Sheet>
  )
}

type FilterGroup = { id: string; label: React.ReactNode; options: { value: string; label: React.ReactNode; count?: number }[] }

/** Filters by group (colour, size), each ticked; how many chosen beside each group; Clear all. */
function CategoryFilters({
  groups = [],
  value,
  defaultValue = {},
  onValueChange,
  className,
}: {
  groups?: FilterGroup[]
  /** What is chosen, by group: { colour: ["sand", "oat"] }. */
  value?: Record<string, string[]>
  defaultValue?: Record<string, string[]>
  onValueChange?: (value: Record<string, string[]>) => void
  className?: string
}) {
  const [chosen, setChosen] = useControllable(value, defaultValue, onValueChange)
  const toggle = (group: string, option: string, on: boolean) => {
    const was = chosen[group] ?? []
    setChosen({ ...chosen, [group]: on ? [...was, option] : was.filter((v) => v !== option) })
  }
  return (
    <div data-slot="category-filters" className={cn("grid gap-2", className)}>
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">Filters</p>
        {Object.values(chosen).some((v) => v.length) && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={() => setChosen({})}>
            Clear all
          </Button>
        )}
      </div>
      <div className="divide-y border-y">
        {groups.map((g) => {
          const n = (chosen[g.id] ?? []).length
          return (
            <details key={g.id} open className="group py-3">
              <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between text-sm font-medium [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  {g.label}
                  {n > 0 && <span className="rounded-full bg-foreground px-1.5 text-xs text-background tabular-nums">{n}</span>}
                </span>
                <ChevronDownIcon className="size-4 text-muted-foreground transition-transform group-open:rotate-180" />
              </summary>
              <ul className="mt-2 grid gap-1">
                {g.options.map((o) => (
                  <li key={o.value}>
                    <label className="flex min-h-9 cursor-pointer items-center gap-3 rounded-md px-1 text-sm hover:bg-muted/50">
                      <Checkbox checked={(chosen[g.id] ?? []).includes(o.value)} onCheckedChange={(on) => toggle(g.id, o.value, !!on)} />
                      <span className="flex-1">{o.label}</span>
                      {o.count !== undefined && <span className="text-xs text-muted-foreground tabular-nums">{o.count}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
      </div>
    </div>
  )
}

/** A product's page: its pictures, name, price and stars, its words, the choices to make (colour, size), Add to cart, its details. */
function ProductDetail({
  product: p,
  options = [],
  onAdd,
  className,
}: {
  product: Product & { description?: React.ReactNode; images?: string[]; details?: { label: React.ReactNode; value: React.ReactNode }[] }
  options?: { id: string; label: React.ReactNode; values: { value: string; label: React.ReactNode; swatch?: string }[] }[]
  onAdd?: (product: Product, choices: Record<string, string>) => void
  className?: string
}) {
  const pictures = p.images?.length ? p.images : p.image ? [p.image] : []
  const [shown, setShown] = React.useState(0)
  const [choices, setChoices] = React.useState<Record<string, string>>(() => Object.fromEntries(options.map((o) => [o.id, o.values[0]?.value ?? ""])))
  return (
    <div data-slot="product-detail" className={cn("grid grid-cols-[repeat(auto-fit,minmax(min(100%,22rem),1fr))] gap-10", className)}>
      <div className="grid gap-3">
        <div className="aspect-[4/5] overflow-hidden rounded-3xl bg-muted">{pictures[shown] && <img src={pictures[shown]} alt={p.alt ?? ""} className="size-full object-cover" />}</div>
        {pictures.length > 1 && (
          <div className="grid grid-cols-4 gap-3">
            {pictures.map((src, i) => (
              <button
                key={i}
                type="button"
                aria-label={`Picture ${i + 1}`}
                aria-pressed={shown === i}
                onClick={() => setShown(i)}
                className={cn("aspect-square overflow-hidden rounded-xl bg-muted ring-offset-2 ring-offset-background", shown === i ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100")}
              >
                <img src={src} alt="" className="size-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="grid content-start gap-6">
        <div className="grid gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">{p.name}</h1>
          <Price value={p.price} was={p.was} className="text-2xl" />
          {p.rating !== undefined && <Rating value={p.rating} count={p.reviews} />}
        </div>
        {p.description && <p className="text-base/7 text-muted-foreground">{p.description}</p>}
        {options.map((o) => (
          <fieldset key={o.id} className="grid gap-3">
            <legend className="mb-3 text-sm font-medium">{o.label}</legend>
            <div className="flex flex-wrap gap-2">
              {o.values.map((v) => (
                <button
                  key={v.value}
                  type="button"
                  aria-pressed={choices[o.id] === v.value}
                  onClick={() => setChoices({ ...choices, [o.id]: v.value })}
                  className={cn(
                    "inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm transition-colors",
                    choices[o.id] === v.value ? "border-foreground bg-foreground text-background" : "hover:border-foreground/40",
                  )}
                >
                  {v.swatch && <span className="size-4 rounded-full ring-1 ring-foreground/20" style={{ background: v.swatch }} />}
                  {v.label}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <Button disabled={p.soldOut} onClick={() => onAdd?.(p, choices)} className="min-h-12 rounded-full">
          {p.soldOut ? "Sold out" : "Add to cart"}
        </Button>
        {!!p.details?.length && (
          <dl className="grid divide-y border-y text-sm">
            {p.details.map((d, i) => (
              <div key={i} className="flex justify-between gap-4 py-3">
                <dt className="text-muted-foreground">{d.label}</dt>
                <dd>{d.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  )
}

export { Rating, RatingInput, Price, ProductCard, ProductGrid, OrderSummary, CartDrawer, CategoryFilters, ProductDetail, type Product, type CartLine, type FilterGroup }
