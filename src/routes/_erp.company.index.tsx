import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { COMPANY, TIMEZONES } from "@/data/company";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useCompanyQuery, useUpdateCompanyMutation } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/company/")({
  head: () => ({ meta: [{ title: "Company · Single Window ERP" }, { name: "description", content: "Company profile and settings." }, { property: "og:title", content: "Company · Single Window ERP" }, { property: "og:description", content: "Company profile and settings." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CompanyPage,
});

function CompanyPage() {
  const { role, companyTimezone, setTimezone, isAuthenticated } = useErp();
  const { formatDate, formatTimestampWithTimezone } = useDateTimeFormatter();
  const { data: company, isLoading, isError, error, refetch } = useCompanyQuery();
  const updateCompany = useUpdateCompanyMutation();

  if (role !== "owner" && role !== "admin") return <Unauthorized />;

  if (isAuthenticated && isLoading && !company) {
    return <LoadingState rows={6} />;
  }

  if (isAuthenticated && isError && !company) {
    return <ErrorState title="Could not load company profile" description={error?.message} onRetry={() => void refetch()} />;
  }

  const c = company ?? {
    id: "demo",
    name: COMPANY.name,
    slug: COMPANY.slug,
    industry: COMPANY.industry,
    address: COMPANY.address,
    phone: COMPANY.phone,
    email: COMPANY.email,
    timezone: companyTimezone,
    isActive: true,
    createdAt: COMPANY.createdAt,
    updatedAt: COMPANY.createdAt,
  };

  const activeCompanyTz = c.timezone ?? companyTimezone;
  const tzOptions = TIMEZONES.includes(activeCompanyTz) ? TIMEZONES : [activeCompanyTz, ...TIMEZONES];

  const handleTimezoneChange = async (nextTz: string) => {
    if (!isAuthenticated) {
      setTimezone(nextTz);
      toast.success(`Company timezone set to ${nextTz}`);
      return;
    }
    try {
      await updateCompany.mutateAsync({ timezone: nextTz });
      toast.success(`Company timezone saved as ${nextTz}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update company timezone");
    }
  };

  return (
    <>
      <PageHeader
        eyebrow={<span className="font-mono">{c.slug}</span>}
        title={c.name}
        description={c.industry ?? "Company profile and settings"}
        actions={<Button asChild size="sm"><Link to="/company/edit"><Pencil className="size-4" />Edit company</Link></Button>}
      />
      <Tabs defaultValue="profile">
        <TabsList className="h-9">
          <TabsTrigger value="profile" className="text-xs">Company profile</TabsTrigger>
          <TabsTrigger value="settings" className="text-xs">Company settings</TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Section title="Company details">
            <dl className="px-4">
              <DetailRow label="Company name">{c.name}</DetailRow>
              <DetailRow label="Company slug"><span className="font-mono">{c.slug}</span></DetailRow>
              <DetailRow label="Industry">{c.industry ?? "—"}</DetailRow>
              {!isAuthenticated && <DetailRow label="GSTIN"><span className="font-mono">{COMPANY.gstin}</span></DetailRow>}
              <DetailRow label="Address">{c.address ?? "—"}</DetailRow>
              <DetailRow label="Phone">{c.phone ?? "—"}</DetailRow>
              <DetailRow label="Email">{c.email ?? "—"}</DetailRow>
              <DetailRow label="Account status"><StatusBadge status={c.isActive ? "ACTIVE" : "INACTIVE"} /></DetailRow>
            </dl>
          </Section>
          <Section title="Account">
            <dl className="px-4">
              {!isAuthenticated && (
                <>
                  <DetailRow label="Plan">{COMPANY.plan}</DetailRow>
                  <DetailRow label="Employees">{COMPANY.employees}</DetailRow>
                  <DetailRow label="Shifts">{COMPANY.shifts}</DetailRow>
                </>
              )}
              <DetailRow label="Registered">
                {formatDate(c.createdAt)}
              </DetailRow>
              <DetailRow label="Last updated">
                {formatTimestampWithTimezone(c.updatedAt)}
              </DetailRow>
              <DetailRow label="Company timezone">{activeCompanyTz}</DetailRow>
            </dl>
          </Section>
        </TabsContent>
        <TabsContent value="settings">
          <Section title="Regional & operational settings">
            <div className="grid gap-5 p-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="tz">Company timezone</Label>
                <Select
                  value={activeCompanyTz}
                  disabled={updateCompany.isPending}
                  onValueChange={(v) => void handleTimezoneChange(v)}
                >
                  <SelectTrigger id="tz" className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{tzOptions.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Default IANA timezone for factory dates, shifts, and business timestamps unless overridden per user.</p>
              </div>
              <div className="space-y-1.5">
                <Label>Week numbering</Label>
                <p className="h-9 rounded-md border bg-muted/40 px-3 py-2 text-sm">ISO 8601 · Monday start</p>
              </div>
              {[
                ["Require QC acceptance before invoicing", true],
                ["Notify Owner on new device enrollment", true],
                ["Allow operators to view next operation", true],
                ["Auto-close work order after final payment", false],
              ].map(([l, v]) => (
                <div key={String(l)} className="flex items-center justify-between gap-4 rounded-md border p-3">
                  <Label className="text-sm font-normal">{l}</Label>
                  <Switch defaultChecked={Boolean(v)} />
                </div>
              ))}
            </div>
          </Section>
        </TabsContent>
      </Tabs>
    </>
  );
}
