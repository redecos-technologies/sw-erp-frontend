import { createFileRoute, Link } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { DeviceActions } from "@/components/security/device-actions";
import { AUDIT } from "@/data/security";
import { roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import { useDeviceQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/devices/$deviceId")({
  head: () => ({ meta: [{ title: "Device Details · Single Window ERP" }, { name: "description", content: "Device credential details." }, { property: "og:title", content: "Device Details · Single Window ERP" }, { property: "og:description", content: "Device credential details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DeviceDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">Device not found. <Link to="/devices" className="text-primary underline">Back to devices</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this device.</div>,
});

function DeviceDetail() {
  const { deviceId } = Route.useParams();
  const { role, isAuthenticated } = useErp();
  const { data: d, isLoading, isError, error, refetch } = useDeviceQuery(deviceId);

  if (role !== "owner") return <Unauthorized message="Device management is restricted to the company Owner." />;
  if (isAuthenticated && isLoading) return <LoadingState rows={6} />;
  if (isAuthenticated && isError) {
    return <ErrorState title="Could not load device" description={error?.message} onRetry={() => void refetch()} />;
  }
  if (!d) {
    return (
      <div className="py-20 text-center text-sm">
        Device not found. <Link to="/devices" className="text-primary underline">Back to devices</Link>
      </div>
    );
  }

  const events = isAuthenticated ? [] : AUDIT.filter((a) => a.actor === d.userName || a.event.includes(d.name));

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/devices"><ArrowLeft className="size-4" />All devices</Link></Button>
      <PageHeader eyebrow={<span className="font-mono">{d.id}</span>} title={d.name} description={`${d.userName} · ${roleLabel(d.role)}`} actions={<DeviceActions device={d} />} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Section title="Credential details">
          <dl className="px-4">
            <DetailRow label="Status"><StatusBadge status={d.status} /></DetailRow>
            <DetailRow label="Associated user"><Link to="/users/$userId" params={{ userId: d.userId }} className="text-primary hover:underline">{d.userName}</Link></DetailRow>
            <DetailRow label="Role">{roleLabel(d.role)}</DetailRow>
            <DetailRow label="Authenticator">{d.authenticator}</DetailRow>
            {d.platform && <DetailRow label="Platform">{d.platform}</DetailRow>}
            {d.credentialId && <DetailRow label="Credential ID"><span className="break-all font-mono text-xs">{d.credentialId}</span></DetailRow>}
            {d.counter !== undefined && <DetailRow label="Sign-in counter">{d.counter}</DetailRow>}
            <DetailRow label="Registered">{format(parseISO(d.registeredAt), "d MMM yyyy, HH:mm")}</DetailRow>
            <DetailRow label="Last used">{d.lastUsedAt ? format(parseISO(d.lastUsedAt), "d MMM yyyy, HH:mm") : "Never"}</DetailRow>
            <DetailRow label="Onboarding">
              {d.trustedOnboarding ? (
                <span className="inline-flex items-center gap-1 text-teal"><ShieldCheck className="size-4" />Trusted initial Owner credential</span>
              ) : (
                "Requires Owner approval"
              )}
            </DetailRow>
          </dl>
        </Section>
        <Section title="Lifecycle timestamps">
          <ol className="space-y-3 p-4 text-xs">
            <li>
              <p className="font-medium">Registered</p>
              <p className="text-muted-foreground">{format(parseISO(d.registeredAt), "d MMM yyyy, HH:mm")}</p>
            </li>
            {d.approvedAt && (
              <li>
                <p className="font-medium text-success">Approved</p>
                <p className="text-muted-foreground">{format(parseISO(d.approvedAt), "d MMM yyyy, HH:mm")}</p>
              </li>
            )}
            {d.rejectedAt && (
              <li>
                <p className="font-medium text-destructive">Rejected</p>
                <p className="text-muted-foreground">{format(parseISO(d.rejectedAt), "d MMM yyyy, HH:mm")}</p>
              </li>
            )}
            {d.revokedAt && (
              <li>
                <p className="font-medium text-destructive">Revoked</p>
                <p className="text-muted-foreground">{format(parseISO(d.revokedAt), "d MMM yyyy, HH:mm")}</p>
              </li>
            )}
            {events.map((e) => (
              <li key={e.at}>
                <p className="font-medium">{e.event}</p>
                <p className="text-muted-foreground">{format(parseISO(e.at), "d MMM, HH:mm")}</p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </>
  );
}
