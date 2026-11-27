import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRight, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/common/logo";
import { useErp } from "@/context/erp-context";
import { ROLES } from "@/config/roles";
import { COMPANY } from "@/data/company";

export const Route = createFileRoute("/workspaces")({
  head: () => ({ meta: [
    { title: "Single Window ERP — Demo workspace selector" },
    { name: "description", content: "Review all six Single Window ERP role workspaces for CNC and mould manufacturing." },
    { property: "og:title", content: "Single Window ERP — Demo workspace selector" },
    { property: "og:description", content: "Review all six Single Window ERP role workspaces for CNC and mould manufacturing." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: RoleSelector,
});

const SCREENS: [string, string][] = [["device-setup", "First device setup"], ["webauthn", "WebAuthn"], ["device-enroll", "Additional device"], ["device-pending", "Device pending"], ["device-rejected", "Device rejected"], ["device-revoked", "Device revoked"], ["session-expired", "Session expired"], ["unauthorized", "Unauthorized"], ["forgot-password", "Forgot password (future)"], ["reset-password", "Reset password (future)"], ["recovery-codes", "Recovery codes (future)"], ["owner-recovery", "Owner recovery (future)"]];

function RoleSelector() {
  const { setRole, isAuthenticated, clearAuthSession } = useErp();
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-sidebar text-sidebar-foreground">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-5 py-3">
          <div className="flex items-center gap-2.5"><LogoMark className="size-8" /><div className="leading-tight"><p className="text-sm font-semibold text-sidebar-accent-foreground">Single Window ERP</p><p className="text-[11px]">{COMPANY.name}</p></div></div>
          <Button asChild size="sm" variant="secondary"><Link to="/login"><LogIn className="size-4" />Sign-in screens</Link></Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-10">
        <span className="rounded border border-dashed border-warning/60 bg-warning/5 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-warning">Demonstration mode · no authentication</span>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">Choose a workspace to review</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Each role sees its own navigation, dashboard and calendar. You can switch roles at any time from the top bar.</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ROLES.map((r, i) => (
            <button key={r.id} type="button" onClick={() => { if (isAuthenticated) clearAuthSession(); setRole(r.id); navigate({ to: "/dashboard" }); }}
              className="group rounded-lg border bg-card p-4 text-left shadow-card transition-colors hover:border-primary focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring">
              <div className="flex items-center justify-between"><span className="rounded bg-sidebar px-1.5 py-0.5 font-mono text-[10px] font-semibold text-sidebar-accent-foreground">ROLE {i + 1}</span><ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" /></div>
              <p className="mt-3 text-sm font-semibold">{r.label}</p>
              <p className="mt-0.5 text-xs text-muted-foreground">{r.description}</p>
              <p className="mt-3 border-t pt-2 text-[11px] text-muted-foreground">Signed in as <span className="font-medium text-foreground">{r.user}</span></p>
            </button>
          ))}
        </div>
        <div className="mt-10 rounded-lg border bg-card p-4 shadow-card">
          <p className="text-sm font-semibold">Authentication & security screen designs</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link to="/login" className="rounded border px-2 py-1 hover:border-primary hover:text-primary">Login</Link>
            <Link to="/register" className="rounded border px-2 py-1 hover:border-primary hover:text-primary">Company & Owner registration</Link>
            {SCREENS.map(([s, l]) => <Link key={s} to="/auth/$screen" params={{ screen: s }} className="rounded border px-2 py-1 hover:border-primary hover:text-primary">{l}</Link>)}
          </div>
        </div>
      </main>
    </div>
  );
}
