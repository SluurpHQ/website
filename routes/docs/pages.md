---
title: Pages
description: "Embeddable Notion-style workspace plugin with rich blocks, folders, multiplayer whiteboards, forms, sign-ups, and editorial typesetting."
section: Frontend
order: 4
---

# Pages

An embeddable Notion-style workspace plugin providing rich block editing, database folders, multiplayer whiteboards, forms, and sign-up sheets.

Install the plugin with `sluurp plugin add pages`, add its required registry UI components ([Plugin components](/docs/components#plugin-components)), configure it once, and mount `PagesToolbar` and `PagesScreen`:

```tsx title="main.tsx"
import { configurePages, PagesScreen, PagesToolbar } from "@sluurp-plugins/pages/client/index.ts";

configurePages({ client, me, t, href, detail, notify, complain });

<PagesToolbar />
<PagesScreen />
```

Features:

- **Rich blocks:** paragraphs, headings, lists, checklists, quotes, code blocks, tables, images, embeds, charts, whiteboards, figures, pull quotes, and nested pages.
- **Inline Markdown formatting:** `**bold**`, `*italic*`, `` `code` ``, `~~strike~~`, `==highlight==`, and `[text](url)` render inline as you type, showing syntax markers faintly on the active line and hiding them elsewhere. Standard shortcuts (`Ctrl+B`/`I`/`E`, `Ctrl+Shift+X`/`H`, `Ctrl+K`) and a selection toolbar toggle formatting, while text stores cleanly as Markdown.
- **Mentions, tags, and math:** Type `@` to link pages or users, `#` to tag topics (such as `#pricing`, linking to every page with that tag), and `$x^2$` for inline math formulas.
- **Resizable images:** Drag image corners or use arrow keys to resize; double-click the handle to reset to default width.
- **Interactive tables:** Hover between rows or columns to click **+** and insert new rows or columns in place.
- **Views & navigation:** Reading mode, book view, and an interactive backlink graph.
- **Revision history:** Backed by Sluurp's core change log with author, timestamp, reason, and one-click restore.
- **Built-in AI tools:** Ask questions or draft edits inline when an AI model is configured.

## Live editor demo

Try the editor below: type `/` to open the block menu, drag blocks by their handles, or select text to format it. In a real app, edits save with full history; this demo runs locally in your browser tab.

<sluurp-island src="page-demo" client="visible" class="my-6 block"></sluurp-island>

## Editorial and magazine layouts

Folders can display as magazine front pages featuring a hero lead article followed by article cards. Individual pages support an editorial article layout with a folder kicker, large serif headline, deck description, reading-time byline, cover photo, narrow reading column with drop cap, and figures (with captions and credits) sized to column, wide, full-bleed, or left/right floats (rectangular or circular).

In reading mode, articles typeset line by line with [Pretext](https://github.com/chenglou/pretext):

- Text wraps smoothly around floated images, drop caps, and circular image contours.
- Paragraphs justify using Knuth–Plass optimal line breaking to keep word spacing even and avoid wide spacing rivers (>1.5×) or cramped lines (<⅔).
- TeX Liang hyphenation supports English, French, German, and Romanian while penalizing consecutive hyphens and keeping the last line flush left.
- Inline styles, links, tags, and math formulas preserve real selectable DOM text so copy/paste, comments, AI Ask, and screen readers all work properly.
- Tables, boards, and charts render cleanly between typeset text runs.

Exporting an article to PDF reproduces the exact same A4 layout with embedded Source Serif 4 fonts—including circular text wrap—rendering color emoji as images (and Noto Emoji elsewhere).

## Whiteboards

Boards embed a FigJam-style multiplayer canvas inside any page with sticky notes (attributed to their author), text, shapes (rectangles, circles, stars, and draggable-tail speech bubbles), and sections:

- Scroll to pan vertically, `Shift` + scroll to pan horizontally, pinch or `Ctrl` + scroll to zoom, and `Space` + drag to pan freely.
- Select, move, resize, recolor, duplicate, undo, and redo; double-click notes or shapes to edit text.
- Press `C` or drag the contextual link handle around selected items to draw labeled connector arrows for diagrams and concept maps.
- Connected users see edits and live cursors in real time.

### Multiplayer sync

Board collaboration uses fine-grained field-level merging similar to Figma:

- Updates transmit only modified fields and merge on the server: concurrent edits to different fields on the same note (for example, moving vs. recoloring) both preserve cleanly, while same-field conflicts resolve last-write-wins in server arrival order.
- In-flight local mutations suppress flicker from overlapping remote updates on the same field until acknowledged.
- Reconnecting clients reload the latest board state and replay unacknowledged local edits.
- Undo computes inverses against the current board state for your own edits only, preventing overwriting teammates' work.
- Updates append to an edit journal and compact into the page record every 50 edits so heavy dragging avoids rewriting the whole document.
- Z-order uses fractional indexing so simultaneous "bring to front" actions never collide.

### Board tools

- **Shared timer:** Synchronized 1-, 3-, 5-, or 10-minute timer (+1 min, pause, stop) with chime across all viewers.
- **Voting stamps (`B`):** Click to add or remove votes; stamps move and scale with their target note, sections display aggregate vote totals, and "Clear votes" resets them.
- **Freehand pen (`P`) and eraser (`E`):** Smoothed strokes in six colors and three widths.
- **Laser pointer (`K`):** Ephemeral fading pointer trail visible to everyone on the board.
- **Images:** Insert via toolbar or clipboard paste; large images automatically scale down and count toward storage quotas.
- **Mind maps (`M`):** Press `Tab` for child nodes and `Enter` for siblings, automatically color-coded per branch with curved connectors. Click **Ideas** to generate branch suggestions with AI. Mind map nodes are standard notes and connectors, so you can expand them freely.
- **Unified style inspector:** Adjust color, shape, typography, solid/hatched/cross-hatched fills, stroke styles, roughness (`rough.js`, seeded deterministically by ID), corner radius, arrowheads, opacity, and z-order—individually or across multi-selections.
- All board text is indexed for search.

## Database folders

A folder is a container page listing child pages as structured records—making it easy to build workshop catalogs, room bookings, or directories without custom CRUD screens.

- **Structured properties (`props`):** Define folder-level fields (date, host, capacity) that child pages fill in under `values`.
- **Formula properties:** Compute live values from page properties and table rows (`rows` for row count, `consent.yes` for value counts, `cost.sum` for numeric sums, or `places - rows` for remaining capacity).
- **Page templates:** Assign a folder template so clicking **New** scaffolds child pages consistently.
- **App navigation:** Marking a folder `nav: true` promotes it to a top-level app navigation section with a custom icon (configurable by the creator or superusers).
- **Custom icons:** Use an emoji, built-in icon (`icon:calendar`), or sanitized inline SVG (`svg:<svg…>`, stripped of scripts, event handlers, links, and styles).

```json title="migrations/V6__workshops.json"
{ "pages": [
  { "id": "workshops", "name": "Workshops", "kind": "folder", "nav": true,
    "template": "page:workshoptpl",
    "props": [
      { "name": "places", "title": "Places", "type": "number" },
      { "name": "places_left", "title": "Places left", "type": "formula", "formula": "places - rows" }
    ] },
  { "id": "pottery", "name": "Pottery", "parent": "workshops",
    "values": { "places": 12 }, "fields": [{ "name": "member", "type": "relation", "relation": "users" }] }
] }
```

Supported property types are `text`, `number`, `date`, `bool`, `select` (with `values`), `person`, and `formula`. Table columns also support `file`, and tables render in `table`, `board`, `timeline`, or `gallery` views.

### Forms

Table columns double as form questions: enter a label such as `"May we share your photo?"`, and Sluurp generates a stable slug (`may_we_share_your_photo`) for filters and rules while preserving the editable display heading.

In the column editor, **Yes or no** creates a two-option select in one click, **Required** marks mandatory fields with a validation summary for respondents, and dragging handles or arrow keys reorder questions. Metadata stores in `columns` (for example, `{ "may_we_share_your_photo": { "title": "May we share your photo?", "required": true } }`).

A `file` column displays image/document thumbnails and unlocks the **gallery** grid view, bulk **Add pictures** uploads (creating one row per image), and a keyboard/swipe lightbox viewer.

## Custom action buttons

Insert an `action` block (`{ "type": "action", "action": "tell" }`) to trigger application-defined server or client workflows directly from a page:

```ts title="app.ts"
configurePages({
  actions: () => ({
    tell: {
      label: (page) => (page.values?.told ? "Notify attendees again" : "Notify attendees"),
      may: () => isStaff(),
      confirm: () => "Each attendee will receive a message with the event details and RSVP link.",
      run: async (page) => `Notified ${await writeToAttendees(page)} attendees`,
    },
  }),
});
```

`may` controls visibility (defaulting to page editors), `confirm` prompts before execution, and the string returned by `run` displays in a toast notification.

## Side panels

Register custom side panels accessible from the page header (for example, discussion threads or checklists):

```ts title="app.ts"
configurePages({
  panels: () => [{
    name: "discuss",
    label: () => "Discuss",
    icon: () => discussIcon,
    render: (page) => discussion(page.id),
  }],
});
```

`render` runs lazily when the panel opens, and `may` controls which users and pages see the button (all by default).

## Sign-ups and slot claiming

Configure `join` on a page to let non-editors submit rows to its table—such as registering for a workshop or signing up a dependent:

```json title="Page join configuration"
"join": {
  "rule": "@request.auth.roles ~ \"member\" || @request.auth.roles ~ \"parent\"",
  "limit": "places",
  "open": "open",
  "self": { "field": "member", "via": "guardians.child.guardian" }
}
```

- `rule`: access expression controlling who may sign up.
- `limit`: maximum row count (integer or page property name).
- `open`: boolean page property that must be `true` while registration is open.
- `label`: button label (defaults to `"Sign up"`, or `"Answer"` for forms).
- `self`: target person field, optionally allowing sign-ups on behalf of related records via a relation path (`guardians.child.guardian`).

All limits and ownership checks execute atomically on the server (preventing race conditions on the last available spot), recording the submitting user in `by`. Registrants can edit or withdraw only their own submissions without changing target or ownership fields, while page editors can manage all rows.

### Claiming pre-created slots

Add `"claim": true` to let users claim existing rows rather than inserting new ones—useful for 15-minute appointment slots or volunteer shifts. Editors create the slots; users pick an open slot under **Choose a time**, fill in details, and release it if needed (up to `limit` slots per user).

Slot claims are enforced atomically on the server so two concurrent requests cannot claim the same slot. Non-editors cannot see who claimed other slots. Over the HTTP API, claim a slot with `{"by": "<user id>"}` and release it with `{"by": null}`.

For charts embedded inside pages, see [Charts](/docs/charts).
