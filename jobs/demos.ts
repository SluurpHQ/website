// The live demos on the Examples page, put back as they started every ten
// minutes: whatever visitors wrote, ticked or broke is gone, and the next
// visitor finds the tour. The islands count down to it (`resets`).
//
// Here, in the website, rather than in the examples: they share its
// database when it mounts them, and an example run on its own keeps what
// its user writes.

export const schedule = "*/10 * * * *";
// And as the server starts: a deploy shows the tour at once.
export const atStart = true;

/** The to-do list: some done, some not, one long enough to wrap. */
const TODOS = [
  { title: "Open this page in a second window", done: true },
  { title: "Tick something off and watch the other window", done: false },
  { title: "Add a to-do of your own", done: false },
  { title: "Point at the list: your cursor shows up for everyone else, with your name", done: false },
];

/**
 * A small order sheet on the sheet the website shows (`website`): numbers,
 * formulas reading them, a total, a conditional look in Tailwind classes,
 * a progress bar from 0 to its goal, and a `$` reference.
 */
const SHEET = "website";
const CELLS: Record<string, { formula: string; bold?: boolean; format?: string; renderer?: string }> = {
  A1: { formula: "Item", bold: true },
  B1: { formula: "Qty", bold: true },
  C1: { formula: "Price", bold: true },
  D1: { formula: "Total", bold: true },
  A2: { formula: "Apples" },
  B2: { formula: "12" },
  C2: { formula: "0.5" },
  D2: { formula: "=B2*C2", format: '=IF(THIS>=8, "text:green", "")' },
  A3: { formula: "Pears" },
  B3: { formula: "8" },
  C3: { formula: "0.75" },
  D3: { formula: "=B3*C3", format: '=IF(THIS>=8, "text:green", "")' },
  A4: { formula: "Plums" },
  B4: { formula: "20" },
  C4: { formula: "0.4" },
  D4: { formula: "=B4*C4", format: '=IF(THIS>=8, "text:green", "")' },
  A5: { formula: "Total", bold: true },
  B5: { formula: "=SUM(B2:B4)" },
  D5: { formula: "=SUM(D2:D4)", bold: true, format: '=IF(THIS>=30, "bg-emerald-100 text-emerald-900", "bg-amber-100 text-amber-900")' },
  A6: { formula: "Goal" },
  B6: { formula: "30" },
  C6: { formula: "=ROUND(D5/$B$6*100, 0)&\"%\"" },
  D6: { formula: "=D5", renderer: "progress 0 30 bg-emerald-500" },
};

const idOf = (ref: string) => `${SHEET}${ref}`.toLowerCase().padEnd(15, "0").slice(0, 15);

export default function (ctx) {
  // All of it or none: a visitor never sees a list half put back.
  ctx.transaction((tx) => {
    const todos = tx.collection("todos");
    todos.deleteMany('id != ""');
    // Newest first on the page: the last made shows on top, so the first is made last.
    for (const t of [...TODOS].reverse()) todos.create(t);

    const cells = tx.collection("cells");
    cells.deleteMany(`sheet = "${SHEET}"`);
    for (const [ref, cell] of Object.entries(CELLS)) {
      cells.create({ id: idOf(ref), sheet: SHEET, ref, formula: cell.formula, bold: !!cell.bold, format: cell.format ?? "", renderer: cell.renderer ?? "" });
    }
    // Four columns and six rows: the sheet's own shape, as it keeps it.
    cells.create({ id: idOf("shape"), sheet: SHEET, ref: "@shape", formula: JSON.stringify({ columns: 4, rows: 6 }) });
  });
}
