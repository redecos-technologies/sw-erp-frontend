import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props { label: string; value: string | number; hint?: string; icon?: LucideIcon; tone?: "default" | "success" | "warning" | "danger" | "teal"; trend?: string }
const TONE = { default: "text-primary bg-primary/10", success: "text-success bg-success/10", warning: "text-warning bg-warning/10", danger: "text-destructive bg-destructive/10", teal: "text-teal bg-teal/10" };

export function KpiCard({ label, value, hint, icon: Icon, tone = "default", trend }: Props) {
  return (
    <div className="relative overflow-hidden rounded-lg border bg-card p-3.5 shadow-card"><span aria-hidden className="absolute inset-x-0 top-0 h-px bg-neon-gradient opacity-70" />
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        {Icon && <span className={cn("grid size-7 shrink-0 place-items-center rounded-md", TONE[tone])}><Icon className="size-3.5" /></span>}
      </div>
      <p className="tabular mt-1 text-xl font-semibold tracking-tight">{value}</p>
      {(hint || trend) && (
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          {trend && <span className={cn("mr-1 font-medium", trend.startsWith("-") ? "text-destructive" : "text-success")}>{trend}</span>}
          {hint}
        </p>
      )}
    </div>
  );
}

export function KpiGrid({ children, cols = 4 }: { children: React.ReactNode; cols?: 3 | 4 | 5 | 6 }) {
  const c = { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5", 6: "lg:grid-cols-6" }[cols];
  return <div className={cn("grid grid-cols-2 gap-3 md:grid-cols-3", c)}>{children}</div>;
}
