import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck, Factory, CalendarDays } from "lucide-react";
import { LogoMark } from "@/components/common/logo";

export function AuthLayout({ title, description, children, badge }: { title: string; description?: string; children: ReactNode; badge?: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-space bg-tech-grid p-10 text-sidebar-foreground lg:flex">
        <Link to="/" className="flex items-center gap-2.5"><LogoMark className="size-9" /><span className="text-base font-semibold text-sidebar-accent-foreground">Single Window ERP</span></Link>
        <div className="space-y-6">
          <h2 className="max-w-sm text-2xl font-semibold leading-snug text-sidebar-accent-foreground">One window for every work order, machine, batch and <span className="text-neon-gradient">invoice.</span></h2>
          <ul className="space-y-3 text-sm">
            {[[Factory, "Shop floor to dispatch in one workflow"], [CalendarDays, "ISO-week operations calendar for every role"], [ShieldCheck, "Passkey sign-in with Owner-approved devices"]].map(([I, t]) => {
              const Icon = I as typeof Factory;
              return <li key={t as string} className="flex items-center gap-2.5"><Icon className="size-4 text-teal" />{t as string}</li>;
            })}
          </ul>
        </div>
        <p className="text-xs text-sidebar-foreground/60">Built for CNC machine shops, mould makers and precision manufacturers.</p>
      </aside>
      <main className="flex items-center justify-center p-5 sm:p-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-8 flex items-center gap-2 lg:hidden"><LogoMark className="size-8" /><span className="font-semibold">Single Window ERP</span></Link>
          {badge && <div className="mb-3">{badge}</div>}
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
          <div className="mt-6">{children}</div>
          <p className="mt-8 border-t pt-4 text-[11px] text-muted-foreground">Protected by WebAuthn passkeys &amp; Owner-approved devices. <Link to="/workspaces" className="text-primary hover:underline">Open demo workspaces</Link></p>
        </div>
      </main>
    </div>
  );
}

export function FutureBadge() {
  return <span className="rounded border border-dashed border-warning/60 bg-warning/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warning">Future feature · preview</span>;
}
