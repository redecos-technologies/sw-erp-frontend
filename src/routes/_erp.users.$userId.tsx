import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { format, parseISO } from "date-fns";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { UserActions } from "@/components/users/user-actions";
import { DEVICES, USERS } from "@/data/security";
import { roleLabel } from "@/config/roles";

export const Route = createFileRoute("/_erp/users/$userId")({
  loader: ({ params }) => { const user = USERS.find((u) => u.id === params.userId); if (!user) throw notFound(); return { user }; },
  head: ({ loaderData }) => { const t = loaderData ? `${loaderData.user.fullName} · Users` : "User · Single Window ERP"; return { meta: [{ title: t }, { name: "description", content: "User account details." }, { property: "og:title", content: t }, { property: "og:description", content: "User account details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }; },
  component: UserDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">User not found. <Link to="/users" className="text-primary underline">Back to users</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this user.</div>,
});

function UserDetail() {
  const { user } = Route.useLoaderData();
  const devices = DEVICES.filter((d) => d.userId === user.id);
  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/users"><ArrowLeft className="size-4" />All users</Link></Button>
      <PageHeader eyebrow={<span className="font-mono">{user.id}</span>} title={user.fullName} description={`${roleLabel(user.role)} · ${user.department}`} actions={<UserActions user={user} variant="buttons" />} />
      <Tabs defaultValue="account">
        <TabsList className="h-9"><TabsTrigger value="account" className="text-xs">Account</TabsTrigger><TabsTrigger value="devices" className="text-xs">Devices ({devices.length})</TabsTrigger></TabsList>
        <TabsContent value="account"><Section title="Account details"><dl className="px-4">
          <DetailRow label="Full name">{user.fullName}</DetailRow>
          <DetailRow label={user.login.includes("@") ? "Email" : "Username"}><span className="font-mono">{user.login}</span></DetailRow>
          <DetailRow label="Role">{roleLabel(user.role)}</DetailRow>
          <DetailRow label="Status"><StatusBadge status={user.status} /></DetailRow>
          <DetailRow label="Phone">{user.phone}</DetailRow>
          <DetailRow label="Created">{format(parseISO(user.createdAt), "d MMM yyyy")}</DetailRow>
          <DetailRow label="Last login">{format(parseISO(user.lastLogin), "d MMM yyyy, HH:mm")}</DetailRow>
        </dl></Section></TabsContent>
        <TabsContent value="devices"><Section title="Registered devices">
          <ul className="divide-y">{devices.map((d) => (
            <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5"><div className="min-w-0"><p className="truncate text-sm font-medium">{d.name}</p><p className="text-xs text-muted-foreground">{d.authenticator} · {d.platform}</p></div><StatusBadge status={d.status} /></li>
          ))}{devices.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">No devices registered.</li>}</ul>
        </Section></TabsContent>
      </Tabs>
    </>
  );
}
