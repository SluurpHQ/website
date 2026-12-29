---
title: Styling and Tailwind
description: Built-in Tailwind CSS generation with zero setup, semantic theme tokens, container queries, component-scoped stylesheets, and cn/cva helpers.
section: Frontend
order: 2
---

# Styling and Tailwind

Zero-config Tailwind CSS generated directly by Sluurp, paired with semantic theme tokens, hot-reloaded custom stylesheets, and `cn`/`cva` utilities.

Write Tailwind utility classes anywhere in your markup and Sluurp scans your source files to generate the matching CSS automatically—no `npm install`, `tailwind.config`, or external PostCSS build step required:

```tsx title="app.tsx"
<button class="rounded-lg bg-primary px-4 py-2 text-primary-foreground hover:opacity-90 md:px-6">Save</button>
```

Features:

- Built-in Tailwind v4 engine supporting variants, arbitrary values, and opacity modifiers with live regeneration
- Semantic CSS variables for light and dark themes
- Responsive container-query layouts across viewports and sidebars
- Hot-reloaded custom CSS files and React `<link precedence>` stylesheets
- Standard `cn` and `cva` helpers matching shadcn/ui conventions

## Built-in stylesheets

Every Sluurp page loads two stylesheets in order:

- `/_/tw.css`: Tailwind preflight plus the utility classes used by your app, regenerated automatically on save and hot-swapped in place.
- `/_/theme.css`: Semantic theme tokens (colors, fonts, radii) as CSS custom properties for light and dark modes, plus base styles (such as default border colors).

Because `/_/theme.css` loads after `/_/tw.css`, its base overrides layer cleanly over Tailwind's preflight.

Standard Tailwind features work out of the box:

- State and responsive variants (`hover:`, `focus-visible:`, `md:`, `lg:`, `dark:`)
- Arbitrary values (`w-[312px]`, `bg-[#0d99ff]`)
- Opacity modifiers (`bg-primary/80`)
- Full Tailwind v4 utility coverage

## Responsive layouts

Design layouts around available container space rather than viewport breakpoints alone: use `auto-fit` CSS grids (`grid-cols-[repeat(auto-fit,minmax(16rem,1fr))]`), wrapping flex rows (`flex flex-wrap`), and container queries (`@3xl:grid-cols-2`). That way components adapt cleanly whether rendered on a phone, a wide desktop monitor, or beside an open sidebar.

Set `container-type: inline-size` on main content areas and the document body so inner components and dialogs can react to their container width. Reserve viewport media queries for top-level app chrome and user preferences like dark mode or reduced motion.

Two CSS container-query caveats to keep in mind:

- A size container does not derive its width from its children, so give it an explicit width (such as `w-full` or flex/grid sizing).
- `container-type` establishes a containing block for `position: fixed` descendants. Mount overlays, dialogs, menus, and sheets on `document.body` (as registry components already do).

Keep typography in `rem` (using `clamp()` and `vw` for fluid headings) so browser zoom continues to scale text properly. Interactive controls apply `touch-action: manipulation` to prevent accidental double-tap zoom on touch devices.

## Built-in UI polish

Registry components handle common interaction details automatically:

- `hover:` rules apply only on hover-capable devices so touch taps do not leave sticky hover highlights.
- Buttons apply a subtle press scale unless `prefers-reduced-motion` is enabled.
- `switchTheme("dark" | "light" | null)` from `@/lib/theme` temporarily disables CSS transitions during theme swaps so colors switch cleanly instead of cross-fading unevenly.
- Menus animate outward from their trigger; context menus open immediately and fade out on close.
- `Image` and avatar components include a subtle inner hairline border (8% black in light mode, 8% white in dark mode).
- Sidebar layouts place a "Skip to content" link as the first keyboard tab stop.

## Theme tokens

Colors use semantic token names matching shadcn/ui so switching themes or palettes updates the entire app consistently:

`bg-background` `text-foreground` `bg-card` `bg-muted` `text-muted-foreground` `bg-primary` `text-primary-foreground` `bg-accent` `border-border` `ring-ring` `bg-destructive`

Customize tokens in your app's CSS or interactively with the registry's `palette-editor` and `theme-picker` ([Components](/docs/components)).

## Custom CSS

Any `.css` file in your project is served directly and hot-swapped on save without reloading the page. Link it from your layout or `index.html`.

### Component-level stylesheets

A component can declare its own stylesheet using `<link rel="stylesheet" precedence="…">`:

```tsx title="chart.tsx"
function Chart() {
  return (
    <>
      <link rel="stylesheet" href="/chart.css" precedence="default" />
      <div className="chart">…</div>
    </>
  );
}
```

Sluurp hoists the `<link>` into `<head>` once (regardless of how many instances render) in precedence order and avoids flashing unstyled content: during initial render, navigation, `startTransition`, or async updates, the view waits until the stylesheet finishes loading. Inside a `<Suspense>` boundary, direct click updates show the fallback until the stylesheet is ready. Standard `<link>` tags without `precedence` render normally without suspension.

### Scroll-triggered animations

Add utility classes for CSS-only scroll-reveal animations with no JavaScript required: `motion-fade-in`, `motion-fade-up`, `motion-scale-in`, `motion-slide-left`, `motion-slide-right`, and `motion-blur-in`.

## Merging classes with `cn` and `cva`

Registry components combine classes with `cn` (`clsx` + `tailwind-merge` in `lib/utils.ts`) so caller-supplied `className` props override defaults cleanly, and define component variants with `cva` (`class-variance-authority`):

```tsx title="card.tsx"
import { cn } from "@/lib/utils";

function Card({ className, children }) {
  return <div className={cn("rounded-xl border p-4", className)}>{children}</div>;
}

<Card className="p-8">…</Card>   // p-8 overrides p-4
```
