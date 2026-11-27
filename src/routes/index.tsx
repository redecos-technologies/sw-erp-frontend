import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Activity, CalendarDays, Cpu, Gauge, ShieldCheck, Truck, ClipboardCheck, Boxes, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/common/logo";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [
    { title: "Single Window ERP — The command center for precision manufacturing" },
    { name: "description", content: "Futuristic ERP for CNC machine shops and mould makers: live shop floor, ISO-week planning, QC and dispatch in one window." },
    { property: "og:title", content: "Single Window ERP — Command center for precision manufacturing" },
    { property: "og:description", content: "Live shop floor, ISO-week planning, QC and dispatch in one window." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Landing,
});

const FEATURES = [
  [Cpu, "Live machine telemetry", "Spindle status, cycle times and OEE streamed from every CNC cell."],
  [CalendarDays, "ISO-week planning", "Week-numbered schedules every role reads the same way, across year boundaries."],
  [ClipboardCheck, "Inline quality control", "First-article, in-process and final inspection gated before dispatch."],
  [Truck, "Dispatch & invoicing", "Packing, e-way bills and invoices released the moment QC passes."],
  [Boxes, "Batch & material trace", "Every heat number and mould insert traced from inward to customer."],
  [ShieldCheck, "Passkey security", "Owner-approved devices, WebAuthn sign-in and live session control."],
] as const;

const STATS = [["98.4%", "On-time dispatch"], ["−32%", "Machine idle time"], ["6", "Role workspaces"], ["1", "Window for all"]];

function Landing() {
  return (
    <div className="min-h-screen overflow-hidden bg-space text-space-foreground">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-tech-grid [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 size-[700px] -translate-x-1/2 rounded-full bg-primary/30 blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute right-[-200px] top-[400px] size-[500px] rounded-full bg-neon-violet/20 blur-3xl" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between gap-3 px-5 py-5">
        <div className="flex min-w-0 items-center gap-2.5"><LogoMark className="size-8 shrink-0" /><span className="truncate font-semibold tracking-tight">Single Window ERP</span></div>
        <nav className="flex shrink-0 items-center gap-2">
          <Button asChild size="sm" variant="ghost" className="text-space-foreground hover:bg-space-foreground/10 hover:text-space-foreground"><Link to="/login">Sign in</Link></Button>
          <Button asChild size="sm" className="bg-neon-gradient text-primary-foreground shadow-glow"><Link to="/workspaces">Launch demo</Link></Button>
        </nav>
      </header>

      <main className="relative z-10">
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-12 lg:grid-cols-2 lg:pt-20">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-neon/30 bg-neon/10 px-3 py-1 text-xs font-medium text-neon">
              <span className="size-1.5 rounded-full bg-neon animate-pulse-ring" />Manufacturing OS · v2026
            </span>
            <h1 className="mt-5 text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              The command center for <span className="text-neon-gradient">precision manufacturing.</span>
            </h1>
            <p className="mt-5 max-w-lg text-base text-space-foreground/70">
              Work orders, CNC cells, quality checks and dispatch — synchronised in real time, in one window, for every role on your shop floor.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="bg-neon-gradient text-primary-foreground shadow-glow"><Link to="/workspaces">Explore the workspaces<ArrowRight className="size-4" /></Link></Button>
              <Button asChild size="lg" variant="outline" className="border-space-foreground/20 bg-transparent text-space-foreground hover:bg-space-foreground/10 hover:text-space-foreground"><Link to="/register">Register your company</Link></Button>
            </div>
          </div>

          <HeroConsole />
        </section>

        <section className="border-y border-space-foreground/10 bg-space-foreground/[0.03]">
          <div className="mx-auto grid max-w-6xl grid-cols-2 gap-6 px-5 py-8 md:grid-cols-4">
            {STATS.map(([v, l]) => (
              <div key={l}><p className="tabular text-3xl font-semibold text-neon-gradient">{v}</p><p className="mt-1 text-xs uppercase tracking-widest text-space-foreground/60">{l}</p></div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-neon">Capabilities</p>
          <h2 className="mt-2 max-w-xl text-3xl font-semibold tracking-tight">Every machine, batch and invoice — one signal.</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, t, d]) => (
              <div key={t} className="group relative overflow-hidden rounded-xl border border-space-foreground/10 bg-space-foreground/[0.04] p-5 transition-colors hover:border-neon/40">
                <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-neon-gradient opacity-0 transition-opacity group-hover:opacity-100" />
                <span className="grid size-10 place-items-center rounded-lg border border-neon/30 bg-neon/10 text-neon"><Icon className="size-5" /></span>
                <p className="mt-4 font-semibold">{t}</p>
                <p className="mt-1 text-sm text-space-foreground/65">{d}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 pb-24">
          <div className="relative overflow-hidden rounded-2xl border border-neon/30 bg-tech-grid p-10 text-center">
            <div aria-hidden className="absolute inset-0 bg-primary/10" />
            <div className="relative">
              <Sparkles className="mx-auto size-6 text-neon" />
              <h2 className="mt-3 text-3xl font-semibold tracking-tight">Step into the single window.</h2>
              <p className="mx-auto mt-2 max-w-md text-sm text-space-foreground/70">Open the Owner, Admin, Planner, Shop Floor, QC or Dispatch workspace and see your factory differently.</p>
              <Button asChild size="lg" className="mt-6 bg-neon-gradient text-primary-foreground shadow-glow"><Link to="/workspaces">Launch demo<ArrowRight className="size-4" /></Link></Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="relative z-10 border-t border-space-foreground/10 py-6 text-center text-xs text-space-foreground/50">© 2026 Single Window ERP · Built for CNC machine shops and mould makers</footer>
    </div>
  );
}

function HeroConsole() {
  const machines = [["VMC-01", 92, "Running"], ["HMC-02", 78, "Running"], ["EDM-03", 45, "Setup"], ["CNC-L4", 100, "Running"]] as const;
  return (
    <div className="relative animate-float">
      <div aria-hidden className="absolute -inset-4 rounded-3xl bg-neon-gradient opacity-25 blur-2xl" />
      <div className="relative overflow-hidden rounded-2xl border border-space-foreground/15 bg-space/80 p-5 shadow-glow backdrop-blur-md">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-linear-to-b from-neon/15 to-transparent animate-scan" />
        <div className="flex items-center justify-between">
          <p className="flex items-center gap-2 text-xs font-medium text-space-foreground/70"><Activity className="size-3.5 text-neon" />Shop floor · live</p>
          <span className="font-mono text-[10px] text-neon">WK 48 · 2026</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[["OEE", "86%"], ["WOs", "42"], ["QC pass", "99.1%"]].map(([l, v]) => (
            <div key={l} className="rounded-lg border border-space-foreground/10 bg-space-foreground/5 p-3"><p className="text-[10px] uppercase tracking-wider text-space-foreground/50">{l}</p><p className="tabular mt-1 text-lg font-semibold">{v}</p></div>
          ))}
        </div>
        <div className="mt-4 space-y-3">
          {machines.map(([m, p, s]) => (
            <div key={m}>
              <div className="flex justify-between text-xs"><span className="font-mono">{m}</span><span className={s === "Setup" ? "text-warning" : "text-neon"}>{s} · {p}%</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-space-foreground/10"><div className="h-full rounded-full bg-neon-gradient" style={{ width: `${p}%` }} /></div>
            </div>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-neon/20 bg-neon/5 p-2.5 text-xs"><Gauge className="size-4 text-neon" />Spindle load nominal across 4 cells</div>
      </div>
    </div>
  );
}
