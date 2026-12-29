// The moving pictures in "Sluurp, in motion": the kit's motion scenes.
import { ChartLineIcon, ClockIcon, DatabaseIcon, FileIcon, HexagonIcon, LockIcon, MailIcon, ShoppingBagIcon, SparkleIcon, UsersIcon, type LucideIcon } from "lucide-react";
import { BuildUp, FanOut, IsoGrid, TerminalReplay } from "../components/motion-scenes.tsx";

const ICON = ({ icon: Drawn }: { icon: LucideIcon }) => <Drawn className="size-5" strokeWidth={1.8} aria-hidden />;

const NAV: [string, LucideIcon][] = [
  ["Orders", ShoppingBagIcon],
  ["Customers", UsersIcon],
  ["Products", HexagonIcon],
  ["Reports", ChartLineIcon],
];
const ORDERS: [string, string, string, "Paid" | "Late"][] = [
  ["#1042", "Ada Lovelace", "€128.00", "Paid"],
  ["#1041", "Grace Hopper", "€64.50", "Late"],
  ["#1040", "Alan Turing", "€212.90", "Paid"],
  ["#1039", "Linus Pauling", "€39.00", "Late"],
];
const small = (Drawn: LucideIcon) => <Drawn className="size-3.5 shrink-0" aria-hidden />;

const admin = () => (
  <div className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#0d0d12] text-zinc-200 antialiased shadow-2xl [font-family:Inter,system-ui,sans-serif]">
    {/* A browser's bar, as Safari draws it: the three lights, then the address, centred. */}
    <div className="flex items-center gap-3 border-b border-white/[.07] bg-white/[.03] px-3 py-2">
      <span className="flex gap-1.5"><span className="size-2.5 rounded-full bg-[#ff5f57]"></span><span className="size-2.5 rounded-full bg-[#febc2e]"></span><span className="size-2.5 rounded-full bg-[#28c840]"></span></span>
      <span className="mx-auto flex min-w-0 items-center gap-1.5 rounded-md bg-white/[.06] px-3 py-1 text-[11px] text-zinc-400">
        <LockIcon className="size-3" strokeWidth={2.2} aria-hidden />
        <span className="truncate">shop.example.com/_/orders</span>
      </span>
      <span className="w-[2.1rem]"></span>
    </div>
    <div className="grid flex-1 grid-cols-[8rem_1fr] text-[12px]">
      <div data-build="" className="grid content-start gap-0.5 border-r border-white/[.07] bg-white/[.02] p-2">
        {NAV.map(([name, d], i) => (
          <span className={`flex items-center gap-1.5 rounded-md px-2 py-1.5 ${i === 0 ? "bg-violet-500/15 font-medium text-violet-200" : "text-zinc-400"}`}>{small(d)}{name}</span>
        ))}
      </div>
      <div className="grid gap-2 p-3">
        <div data-build="" className="flex items-center gap-2">
          <span className="text-[14px] font-semibold text-white">Orders</span>
          <span className="rounded-full bg-white/[.06] px-1.5 text-[11px] text-zinc-400">4</span>
          <span className="ml-auto rounded-md bg-violet-600 px-2 py-1 text-[12px] font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/.25)]">New order</span>
        </div>
        <div data-build="" className="overflow-hidden rounded-lg border border-white/[.07]">
          <div className="grid grid-cols-[2.6rem_1fr_3.6rem_3.2rem] gap-2 border-b border-white/[.07] bg-white/[.03] px-2 py-1 text-[12px] font-medium text-zinc-500"><span>Order</span><span>Customer</span><span className="text-right">Total</span><span>Status</span></div>
          {ORDERS.map(([id, who, total, status]) => (
            <div className="grid grid-cols-[2.6rem_1fr_3.6rem_3.2rem] items-center gap-2 border-b border-white/[.05] px-2 py-1.5 last:border-0">
              <span className="font-mono text-zinc-500">{id}</span>
              <span className="truncate text-zinc-200">{who}</span>
              <span className="text-right tabular-nums text-zinc-300">{total}</span>
              <span className={`inline-flex w-fit items-center gap-1 rounded-full px-1.5 py-0.5 text-[12px] font-medium ${status === "Late" ? "bg-amber-400/15 text-amber-300" : "bg-emerald-400/15 text-emerald-300"}`}>
                <span className={`size-1.5 rounded-full ${status === "Late" ? "bg-amber-400" : "bg-emerald-400"}`}></span>{status}
              </span>
            </div>
          ))}
        </div>
        <div data-build="" className="flex items-start gap-2 rounded-lg border border-violet-400/25 bg-violet-500/10 p-2">
          <span className="grid size-5 shrink-0 place-items-center rounded-md bg-gradient-to-br from-violet-400 to-fuchsia-500 text-white">{small(SparkleIcon)}</span>
          <div className="grid gap-1.5">
            <span data-words="" className="leading-snug text-zinc-100">Added a Status column and marked two late orders.</span>
            <span className="flex gap-1.5">
              <span className="rounded-md bg-white px-2 py-0.5 text-[12px] font-semibold text-zinc-900">Approve</span>
              <span className="rounded-md border border-white/15 px-2 py-0.5 text-[12px] text-zinc-300">Undo</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
);

export default function Scene({ which }: { which: "terminal" | "agent" | "binary" | "packages" }) {
  if (which === "terminal") return <TerminalReplay
    title="~"
    loop={2.5}
    // As `sluurp serve` prints it (its log lines left out).
    lines={[
      { text: "sluurp serve --public ./shop", typed: true },
      { text: " " },
      { text: "  SLUURP v0.3.0  ready in 41 ms", tone: "good", wait: 0.35 },
      { text: " " },
      { text: "  ➜ App:     http://localhost:8090/" },
      { text: "  ➜ Admin:   http://localhost:8090/_/" },
      { text: "  ➜ API:     http://localhost:8090/api/" },
      { text: "  ➜ Network:  use --addr 0.0.0.0:8090 to expose" },
      { text: "  ➜ Hot reload is on", wait: 1 },
    ]}
  />;
  if (which === "agent") return <BuildUp loop={2}>{admin()}</BuildUp>;
  if (which === "binary") return <IsoGrid
    columns={3}
    tile={116}
    items={[
      { name: "Database", icon: <ICON icon={DatabaseIcon} /> },
      { name: "Sign-in", icon: <ICON icon={LockIcon} /> },
      { name: "Files", icon: <ICON icon={FileIcon} /> },
      { name: "Email", icon: <ICON icon={MailIcon} /> },
      { name: "Jobs", icon: <ICON icon={ClockIcon} /> },
      { name: "AI", icon: <ICON icon={SparkleIcon} /> },
    ]}
  />;
  return <FanOut targets={["motion", "zod", "date-fns", "three", "marked"]} command="sluurp add" className="[zoom:1.35]" mark={<svg viewBox="0 0 24 24" className="size-10" fill="none" stroke="#f97316" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="Sluurp"><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg>} />;
}
