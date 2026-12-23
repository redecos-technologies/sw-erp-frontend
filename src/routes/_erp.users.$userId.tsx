import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DetailRow, PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { UserActions } from "@/components/users/user-actions";
import { roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useDevicesQuery, useUserQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/users/$userId")({
  head: () => ({ meta: [{ title: "User Details · Single Window ERP" }, { name: "description", content: "User account details." }, { property: "og:title", content: "User Details · Single Window ERP" }, { property: "og:description", content: "User account details." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: UserDetail,
  notFoundComponent: () => <div className="py-20 text-center text-sm">User not found. <Link to="/users" className="text-primary underline">Back to users</Link></div>,
  errorComponent: () => <div className="py-20 text-center text-sm">Could not load this user.</div>,
});

function UserDetail() {
  const { userId } = Route.useParams();
  const navigate = useNavigate();
  const { role, isAuthenticated } = useErp();
  const { formatDate, formatDateTime } = useDateTimeFormatter();
  const { data: user, isLoading, isError, error, refetch } = useUserQuery(userId);
  const { data: devices = [] } = useDevicesQuery({ userId });

  if (role !== "owner" && role !== "admin") return <Unauthorized />;
  if (isAuthenticated && isLoading) return <LoadingState rows={6} />;
  if (isAuthenticated && isError) {
    return <ErrorState title="Could not load user" description={error?.message} onRetry={() => void refetch()} />;
  }
  if (!user) {
    return (
      <div className="py-20 text-center text-sm">
        User not found. <Link to="/users" className="text-primary underline">Back to users</Link>
      </div>
    );
  }

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 w-fit"><Link to="/users"><ArrowLeft className="size-4" />All users</Link></Button>
      <PageHeader
        eyebrow={<span className="font-mono">{user.id}</span>}
        title={user.fullName}
        description={user.department ? `${roleLabel(user.role)} · ${user.department}` : roleLabel(user.role)}
        actions={<UserActions user={user} variant="buttons" onDeleted={() => void navigate({ to: "/users" })} />}
      />
      <Tabs defaultValue="account">
        <TabsList className="h-9">
          <TabsTrigger value="account" className="text-xs">Account</TabsTrigger>
          {role === "owner" && <TabsTrigger value="devices" className="text-xs">Devices ({devices.length})</TabsTrigger>}
        </TabsList>
        <TabsContent value="account">
          <Section title="Account details">
            <dl className="px-4">
              <DetailRow label="Full name">{user.fullName}</DetailRow>
              <DetailRow label={user.login.includes("@") ? "Email" : "Username"}><span className="font-mono">{user.login}</span></DetailRow>
              <DetailRow label="Role">{roleLabel(user.role)}</DetailRow>
              <DetailRow label="Status"><StatusBadge status={user.status} /></DetailRow>
              {user.phone && <DetailRow label="Phone">{user.phone}</DetailRow>}
              <DetailRow label="Created">{formatDate(user.createdAt)}</DetailRow>
              <DetailRow label="Last login">{user.lastLogin ? formatDateTime(user.lastLogin) : "Never"}</DetailRow>
            </dl>
          </Section>
        </TabsContent>
        {role === "owner" && (
          <TabsContent value="devices">
            <Section title="Registered devices">
              <ul className="divide-y">
                {devices.map((d) => (
                  <li key={d.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0">
                      <Link to="/devices/$deviceId" params={{ deviceId: d.id }} className="truncate text-sm font-medium hover:text-primary hover:underline">
                        {d.name}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {d.authenticator}{d.platform ? ` · ${d.platform}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={d.status} />
                  </li>
                ))}
                {devices.length === 0 && <li className="px-4 py-6 text-sm text-muted-foreground">No devices registered.</li>}
              </ul>
            </Section>
          </TabsContent>
        )}
      </Tabs>
    </>
  );
}
