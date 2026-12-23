import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { MonitorSmartphone, Hourglass, CheckCircle2, XCircle, Ban, ShieldCheck } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageHeader, Section } from "@/components/common/page-header";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { DeviceActions } from "@/components/security/device-actions";
import { roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useDevicesQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/devices/")({
  head: () => ({ meta: [{ title: "Device Management · Single Window ERP" }, { name: "description", content: "Owner-only device approval and governance." }, { property: "og:title", content: "Device Management · Single Window ERP" }, { property: "og:description", content: "Owner-only device approval and governance." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: DevicesPage,
});

const th = "h-8 px-3 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap";
const TABS = ["ALL", "PENDING", "APPROVED", "REJECTED", "REVOKED"] as const;

function DevicesPage() {
  const { role, isAuthenticated } = useErp();
  const { formatDate, formatDateTime } = useDateTimeFormatter();
  const [tab, setTab] = useState<(typeof TABS)[number]>("PENDING");
  const { data: devices = [], isLoading, isError, error, refetch } = useDevicesQuery();

  if (role !== "owner") return <Unauthorized message="Device management is restricted to the company Owner." />;

  const n = (s: string) => devices.filter((d) => d.status === s).length;
  const rows = tab === "ALL" ? devices : devices.filter((d) => d.status === tab);

  return (
    <>
      <PageHeader title="Device management" description="Approve WebAuthn credentials (passkeys and security keys) enrolled by company users." />
      <KpiGrid cols={5}>
        <KpiCard label="Total devices" value={devices.length} icon={MonitorSmartphone} />
        <KpiCard label="Pending approval" value={n("PENDING")} icon={Hourglass} tone="warning" />
        <KpiCard label="Approved" value={n("APPROVED")} icon={CheckCircle2} tone="success" />
        <KpiCard label="Rejected" value={n("REJECTED")} icon={XCircle} tone="danger" />
        <KpiCard label="Revoked" value={n("REVOKED")} icon={Ban} />
      </KpiGrid>
      <Section
        title="Devices"
        actions={
          <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
            <TabsList className="h-8">
              {TABS.map((t) => (
                <TabsTrigger key={t} value={t} className="h-6 px-2 text-[11px]">
                  {t === "ALL" ? "All" : t[0] + t.slice(1).toLowerCase()}
                  <span className="ml-1 text-muted-foreground">{t === "ALL" ? devices.length : n(t)}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      >
        {isAuthenticated && isLoading ? (
          <LoadingState rows={5} />
        ) : isAuthenticated && isError ? (
          <ErrorState title="Failed to load devices" description={error?.message} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No devices in this state" />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  {["Device", "User", "Role", "Registered", "Last used", "Status", "Onboarding", ""].map((h) => (
                    <TableHead key={h} className={th}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((d) => (
                  <TableRow key={d.id}>
                    <TableCell className="px-3 py-2 text-xs font-medium">
                      <Link to="/devices/$deviceId" params={{ deviceId: d.id }} className="hover:text-primary hover:underline">
                        {d.name}
                      </Link>
                      <span className="block text-[11px] font-normal text-muted-foreground">{d.authenticator}</span>
                    </TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2 text-xs">{d.userName}</TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2 text-xs">{roleLabel(d.role)}</TableCell>
                    <TableCell className="tabular whitespace-nowrap px-3 py-2 text-xs">{formatDate(d.registeredAt)}</TableCell>
                    <TableCell className="tabular whitespace-nowrap px-3 py-2 text-xs">
                      {d.lastUsedAt ? formatDateTime(d.lastUsedAt) : <span className="text-muted-foreground">Never</span>}
                    </TableCell>
                    <TableCell className="px-3 py-2"><StatusBadge status={d.status} /></TableCell>
                    <TableCell className="px-3 py-2 text-xs">
                      {d.trustedOnboarding ? (
                        <span className="inline-flex items-center gap-1 text-teal">
                          <ShieldCheck className="size-3.5" />Trusted initial
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Owner approval</span>
                      )}
                    </TableCell>
                    <TableCell className="px-3 py-1.5"><DeviceActions device={d} size="xs" /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>
      <p className="text-[11px] text-muted-foreground">
        The first Owner credential is approved automatically during initial onboarding. Every subsequent credential requires Owner approval.
      </p>
    </>
  );
}
