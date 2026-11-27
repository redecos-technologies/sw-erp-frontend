import { Fragment, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONE = { info: "bg-primary/10 text-primary", success: "bg-success/10 text-success", warning: "bg-warning/10 text-warning", danger: "bg-destructive/10 text-destructive", teal: "bg-teal/10 text-teal" };

export function StatusPanel({ icon: Icon, tone, children }: { icon: LucideIcon; tone: keyof typeof TONE; children?: ReactNode }) {
  return (
    <div className="space-y-5">
      <span className={cn("grid size-12 place-items-center rounded-full", TONE[tone])}><Icon className="size-6" /></span>
      {children}
    </div>
  );
}

export function InfoList({ rows }: { rows: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[120px_minmax(0,1fr)] gap-y-2 rounded-md border bg-card p-3 text-sm">
      {rows.map(([k, v]) => <Fragment key={k}><dt className="text-muted-foreground">{k}</dt><dd className="font-medium">{v}</dd></Fragment>)}
    </dl>
  );
}
