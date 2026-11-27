import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { CheckCircle2, Construction, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, Section } from "@/components/common/page-header";
import { MODULES } from "@/config/modules";

export const Route = createFileRoute("/_erp/modules/$module")({
  loader: ({ params }) => { const m = MODULES[params.module]; if (!m) throw notFound(); return { module: m }; },
  head: ({ loaderData }) => {
    const t = loaderData ? `${loaderData.module.title} · Single Window ERP` : "Module · Single Window ERP";
    const d = loaderData?.module.description ?? "Single Window ERP module";
    return { meta: [{ title: t }, { name: "description", content: d }, { property: "og:title", content: t }, { property: "og:description", content: d }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] };
  },
  component: ModulePage,
  notFoundComponent: () => (
    <div className="py-20 text-center"><p className="text-sm font-medium">Module not found</p><Button asChild size="sm" className="mt-4"><Link to="/dashboard">Back to dashboard</Link></Button></div>
  ),
  errorComponent: () => <div className="py-20 text-center text-sm">This module could not be loaded.</div>,
});

function ModulePage() {
  const { module: m } = Route.useLoaderData();
  return (
    <>
      <PageHeader eyebrow={m.group} title={m.title} description={m.description}
        actions={<span className="inline-flex items-center gap-1.5 rounded border border-dashed border-warning/60 bg-warning/5 px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-warning"><Construction className="size-3.5" />Planned module · next release</span>} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Section title="Planned capabilities">
          <ul className="divide-y">{m.features.map((f) => <li key={f} className="flex items-center gap-2 px-4 py-2.5 text-sm"><CheckCircle2 className="size-4 text-muted-foreground" />{f}</li>)}</ul>
        </Section>
        <Section title="Business rules" description="Enforced when this module is implemented">
          {m.rules?.length ? <ul className="divide-y">{m.rules.map((r) => <li key={r} className="flex items-start gap-2 px-4 py-2.5 text-sm"><Scale className="mt-0.5 size-4 shrink-0 text-primary" />{r}</li>)}</ul>
            : <p className="px-4 py-6 text-sm text-muted-foreground">Rules for this module will be defined with the detailed design.</p>}
        </Section>
      </div>
      <div className="rounded-lg border border-dashed bg-card p-10 text-center">
        <p className="text-sm font-medium">The {m.title} workspace will be built in a subsequent release.</p>
        <p className="mt-1 text-xs text-muted-foreground">Navigation, permissions and layout are already in place. Related activities appear on the dashboard calendar today.</p>
        <Button asChild size="sm" variant="outline" className="mt-4"><Link to="/calendar">Open operations calendar</Link></Button>
      </div>
    </>
  );
}
