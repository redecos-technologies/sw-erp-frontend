import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { Unauthorized } from "@/components/common/states";
import { DeviceActions } from "@/components/security/device-actions";
import { AUDIT, DEVICES } from "@/data/security";
import { roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";

export const Route = createFileRoute("/_erp/devices/$deviceId")({
  loader: ({ params }) => { const device = DEVICES.find((d) => d.id === params.deviceId); if (!device) throw notFound(); return { device }; },
  head: ({ loaderData }) => { const t = loaderData ? `${loaderData.device.name} · Devices` : "Device · Single Window ERP"; return { meta: [{ title: t }, { name: "description", content: "Device credential details." }, { property: "og:title", content: t }, { property: "og:description", content: "Device credential details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }; },
  component: DeviceDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">Device not found. <Link to="/devices" className="text-primary underline">Back to devices</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this device.</div>,
});

function DeviceDetail() {
  const { device: d } = Route.useLoaderData();
  const { role } = useErp();
  if (role !== "owner") return <Unauthorized message="Device management is restricted to the company Owner." />;
  const events = AUDIT.filter((a) => a.actor === d.userName || a.event.includes(d.name));
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/devices"><ArrowLeft className="size-4" />All devices</Link></Button>
      <PageHeader eyebrow={<span className="font-mono">{d.id}</span>} title={d.name} description={`${d.userName} · ${roleLabel(d.role)}`} actions={<DeviceActions device={d} />} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Credential details"><dl className="px-4">
          <DetailRow label="Status"><StatusBadge status={d.status} /></DetailRow>
          <DetailRow label="Associated user"><Link to="/users/$userId" params={{ userId: d.userId }} className="text-primary hover:underline">{d.userName}</Link></DetailRow>
          <DetailRow label="Role">{roleLabel(d.role)}</DetailRow>
          <DetailRow label="Authenticator">{d.authenticator}</DetailRow>
          <DetailRow label="Platform">{d.platform}</DetailRow>
          <DetailRow label="Registered">{format(parseISO(d.registeredAt), "d MMM yyyy, HH:mm")}</DetailRow>
          <DetailRow label="Last used">{format(parseISO(d.lastUsedAt), "d MMM yyyy, HH:mm")}</DetailRow>
          <DetailRow label="Onboarding">{d.trustedOnboarding ? <span className="inline-flex items-center gap-1 text-teal"><ShieldCheck className="size-4" />Trusted initial Owner credential</span> : "Approved by Owner"}</DetailRow>
        </dl></Section>
        <Section title="Activity">
          <ol className="space-y-3 p-4">{events.map((e) => <li key={e.at} className="text-xs"><p className="font-medium">{e.event}</p><p className="text-muted-foreground">{format(parseISO(e.at), "d MMM, HH:mm")}</p></li>)}
            {events.length === 0 && <li className="text-xs text-muted-foreground">No recorded events.</li>}</ol>
        </Section>
      </div>
    </>
  );
}
