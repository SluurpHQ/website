// The components, drawn live: shadcn's and Sluurp's registry, working, in this page's theme.
import { useState, type ReactNode } from "react";
import { MailIcon } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "../components/ui/badge.tsx";
import { Button } from "../components/ui/button.tsx";
import { Checkbox } from "../components/ui/checkbox.tsx";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../components/ui/dialog.tsx";
import { Input } from "../components/ui/input.tsx";
import { Label } from "../components/ui/label.tsx";
import { Progress } from "../components/ui/progress.tsx";
import { RadioGroup, RadioGroupItem } from "../components/ui/radio-group.tsx";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select.tsx";
import { Slider } from "../components/ui/slider.tsx";
import { Toaster } from "../components/ui/sonner.tsx";
import { Switch } from "../components/ui/switch.tsx";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs.tsx";
import { Tooltip, TooltipContent, TooltipTrigger } from "../components/ui/tooltip.tsx";
import { Chart } from "../components/sluurp/chart-basic.tsx";
import { DatePicker } from "../components/sluurp/date-picker.tsx";
import { CATEGORIES, ORDERS } from "../components/northwind.ts";

const byCategory = CATEGORIES.map((category) => ({
  category,
  shipped: ORDERS.filter((o) => o.category === category && o.shipped).length,
  waiting: ORDERS.filter((o) => o.category === category && !o.shipped).length,
}));

const SHIPPERS = [
  { value: "speedy", label: "Speedy Express" },
  { value: "united", label: "United Package" },
  { value: "federal", label: "Federal Shipping" },
];

function Cell({ title, children, className = "" }: { title: string; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex flex-col gap-3 rounded-xl border p-4 ${className}`}>
      <div className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{title}</div>
      {children}
    </div>
  );
}

export default function KitShowcase() {
  const [discount, setDiscount] = useState(15);
  const [asking, setAsking] = useState(false);

  return (
    <>
    {/* Outside the grid: its (empty) area for toasts is not a cell. */}
    <Toaster />
    <div className="not-prose my-6 grid gap-3 sm:grid-cols-2">
      <Cell title="Buttons and badges">
        <div className="flex items-center gap-2">
          <Button onClick={() => toast("Order saved", { description: "Chai, 12 boxes, to Berlin" })}>Save</Button>
          <Button variant="outline" onClick={() => setAsking(true)}>Cancel…</Button>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Email the invoice" onClick={() => toast("Invoice sent", { description: "To orders@alfreds.example" })} />}>
              <MailIcon />
            </TooltipTrigger>
            <TooltipContent>Email the invoice</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge>Shipped</Badge>
          <Badge variant="secondary">Waiting</Badge>
          <Badge variant="outline">Beverages</Badge>
          <Badge variant="destructive">Overdue</Badge>
        </div>
      </Cell>

      <Cell title="Form controls">
        <Input placeholder="Company name" />
        <div className="flex items-center gap-2">
          <Switch id="kit-notify" defaultChecked />
          <Label htmlFor="kit-notify">Email me when it ships</Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox id="kit-terms" />
          <Label htmlFor="kit-terms">Gift wrap</Label>
        </div>
      </Cell>

      <Cell title="Choices">
        <Select items={SHIPPERS} defaultValue="speedy">
          <SelectTrigger className="w-full" aria-label="Shipper">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {SHIPPERS.map((s) => <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>)}
            </SelectGroup>
          </SelectContent>
        </Select>
        <RadioGroup defaultValue="monthly">
          <div className="flex items-center gap-2"><RadioGroupItem value="monthly" id="kit-monthly" /><Label htmlFor="kit-monthly">Pay monthly</Label></div>
          <div className="flex items-center gap-2"><RadioGroupItem value="yearly" id="kit-yearly" /><Label htmlFor="kit-yearly">Pay yearly</Label></div>
        </RadioGroup>
        <Tabs defaultValue="list" className="self-start">
          <TabsList>
            <TabsTrigger value="list">List</TabsTrigger>
            <TabsTrigger value="grid">Grid</TabsTrigger>
          </TabsList>
        </Tabs>
      </Cell>

      <Cell title="Numbers and dates">
        <Label>Discount: {discount}%</Label>
        <Slider value={[discount]} onValueChange={(v) => setDiscount(Array.isArray(v) ? v[0]! : v)} max={50} step={5} aria-label="Discount" />
        <Progress value={discount * 2} />
        <DatePicker placeholder="Delivery date" />
      </Cell>

      <Cell title="Tabs and a chart" className="sm:col-span-2">
        <Tabs defaultValue="orders">
          <TabsList>
            <TabsTrigger value="orders">Orders by category</TabsTrigger>
            <TabsTrigger value="about">About</TabsTrigger>
          </TabsList>
          <TabsContent value="orders">
            <Chart type="bar" data={byCategory} x="category" stacked height={180} config={{ shipped: { label: "Shipped" }, waiting: { label: "Waiting" } }} />
          </TabsContent>
          <TabsContent value="about">
            <p className="text-sm text-muted-foreground">Every chart, control, and dialog in this demo uses registry components directly.</p>
          </TabsContent>
        </Tabs>
      </Cell>

      <Dialog open={asking} onOpenChange={setAsking}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this order?</DialogTitle>
            <DialogDescription>The customer will be notified by email and the items will return to inventory.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAsking(false)}>Keep order</Button>
            <Button variant="destructive" onClick={() => { setAsking(false); toast("Order canceled"); }}>Cancel order</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
    </>
  );
}
