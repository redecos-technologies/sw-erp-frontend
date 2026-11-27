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
import { Unauthorized } from "@/components/common/states";
import { COMPANY, TIMEZONES } from "@/data/company";
import { useErp } from "@/context/erp-context";

export const Route = createFileRoute("/_erp/company/")({
  head: () => ({ meta: [{ title: "Company · Single Window ERP" }, { name: "description", content: "Company profile and settings." }, { property: "og:title", content: "Company · Single Window ERP" }, { property: "og:description", content: "Company profile and settings." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CompanyPage,
});

function CompanyPage() {
  const { role, timezone, setTimezone } = useErp();
  if (role !== "owner" && role !== "admin") return <Unauthorized />;
  return (
    <>
      <PageHeader eyebrow={<span className="font-mono">{COMPANY.slug}</span>} title={COMPANY.name} description={COMPANY.industry}
        actions={<Button asChild size="sm"><Link to="/company/edit"><Pencil className="size-4" />Edit company</Link></Button>} />
      <Tabs defaultValue="profile">
        <TabsList className="h-9"><TabsTrigger value="profile" className="text-xs">Company profile</TabsTrigger><TabsTrigger value="settings" className="text-xs">Company settings</TabsTrigger></TabsList>
        <TabsContent value="profile" className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Section title="Company details"><dl className="px-4">
            <DetailRow label="Company name">{COMPANY.name}</DetailRow>
            <DetailRow label="Company slug"><span className="font-mono">{COMPANY.slug}</span></DetailRow>
            <DetailRow label="Industry">{COMPANY.industry}</DetailRow>
            <DetailRow label="GSTIN"><span className="font-mono">{COMPANY.gstin}</span></DetailRow>
            <DetailRow label="Address">{COMPANY.address}</DetailRow>
            <DetailRow label="Phone">{COMPANY.phone}</DetailRow>
            <DetailRow label="Email">{COMPANY.email}</DetailRow>
            <DetailRow label="Account status"><StatusBadge status={COMPANY.status} /></DetailRow>
          </dl></Section>
          <Section title="Account"><dl className="px-4">
            <DetailRow label="Plan">{COMPANY.plan}</DetailRow>
            <DetailRow label="Registered">{COMPANY.createdAt}</DetailRow>
            <DetailRow label="Employees">{COMPANY.employees}</DetailRow>
            <DetailRow label="Shifts">{COMPANY.shifts}</DetailRow>
            <DetailRow label="Timezone">{timezone}</DetailRow>
          </dl></Section>
        </TabsContent>
        <TabsContent value="settings">
          <Section title="Regional & operational settings">
            <div className="grid gap-5 p-4 md:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="tz">Company timezone</Label>
                <Select value={timezone} onValueChange={(v) => { setTimezone(v); toast.success(`Timezone set to ${v}`); }}>
                  <SelectTrigger id="tz" className="h-9"><SelectValue /></SelectTrigger>
                  <SelectContent>{TIMEZONES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Determines “today” on every calendar.</p></div>
              <div className="space-y-1.5"><Label>Week numbering</Label><p className="h-9 rounded-md border bg-muted/40 px-3 py-2 text-sm">ISO 8601 · Monday start</p></div>
              {[["Require QC acceptance before invoicing", true], ["Notify Owner on new device enrollment", true], ["Allow operators to view next operation", true], ["Auto-close work order after final payment", false]].map(([l, v]) => (
                <div key={String(l)} className="flex items-center justify-between gap-4 rounded-md border p-3"><Label className="text-sm font-normal">{l}</Label><Switch defaultChecked={Boolean(v)} /></div>
              ))}
            </div>
          </Section>
        </TabsContent>
      </Tabs>
    </>
  );
}
