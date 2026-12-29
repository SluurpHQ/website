// A Page, the Notion-style editor Sluurp ships, editable right here. In an
// app it is saved as a record; here it lives only in this tab.
import { Sluurp } from "@sluurp/client";
import { toast } from "sonner";
import { BlockEditor, blocksTranslations, configurePages, type Block } from "@sluurp-plugins/blocks/client/index.ts";
import { Toaster } from "../components/ui/sonner.tsx";

const TRANSLATIONS = blocksTranslations as unknown as Record<string, Record<string, string>>;

const BLOCKS: Block[] = [
  { id: "a", type: "h2", text: "Launch checklist" },
  { id: "b", type: "text", text: "Type / to insert a heading, list, quote, code block, or callout. Everything on this page is editable." },
  { id: "c", type: "todo", text: "Import Northwind orders", checked: true },
  { id: "d", type: "todo", text: "Share orders with the sales team" },
  { id: "e", type: "todo", text: "Send the first invoices" },
  { id: "f", type: "callout", emoji: "💡", text: "Pages keep revision history, so any edit can be undone." },
  { id: "g", type: "bullet", text: "Drag a block by its handle to reorder it" },
  { id: "h", type: "bullet", text: "Select text to format it or add a link" },
] as Block[];

if (typeof document !== "undefined")
  configurePages({
    client: new Sluurp(),
    me: () => null,
    t: (key, vars = {}) => (TRANSLATIONS[key]?.en ?? key).replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? "")),
    href: () => "#",
    detail: () => null,
    notify: (message) => toast(message),
    complain: (error) => toast(String((error as Error)?.message ?? error)),
  });

export default function PageDemo() {
  return (
    // A card, wide enough on its left for each block's + and drag handle.
    <div className="not-prose rounded-xl border bg-card p-4 pt-6 pb-2 md:pt-8 md:pb-3 md:pl-16 md:pr-6">
      <Toaster />
      <BlockEditor blocks={BLOCKS} editable={true} onChange={() => {}} table={() => null} />
    </div>
  );
}
