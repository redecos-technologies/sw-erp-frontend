import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageHeader, Section } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import { EmptyState, ErrorState, LoadingState, Unauthorized } from "@/components/common/states";
import { UserActions } from "@/components/users/user-actions";
import { ROLES, roleLabel } from "@/config/roles";
import { useErp } from "@/context/erp-context";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { useUsersQuery } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/users/")({
  head: () => ({ meta: [{ title: "User Management · Single Window ERP" }, { name: "description", content: "Manage company users and roles." }, { property: "og:title", content: "User Management · Single Window ERP" }, { property: "og:description", content: "Manage company users and roles." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: UsersPage,
});

const th = "h-8 px-3 text-[11px] font-semibold uppercase tracking-wide whitespace-nowrap";

function UsersPage() {
  const { role, isAuthenticated } = useErp();
  const { formatDate, formatDateTime } = useDateTimeFormatter();
  const [q, setQ] = useState("");
  const [rf, setRf] = useState("all");
  const { data: users = [], isLoading, isError, error, refetch } = useUsersQuery();

  if (role !== "owner" && role !== "admin") return <Unauthorized />;

  const rows = users.filter(
    (u) => (rf === "all" || u.role === rf) && `${u.fullName} ${u.login}`.toLowerCase().includes(q.toLowerCase()),
  );

  return (
    <>
      <PageHeader
        title="User management"
        description={role === "owner" ? "As Owner you create Admin accounts and manage ownership." : "As Admin you create employee accounts with operational roles."}
        actions={
          <Button asChild size="sm">
            <Link to="/users/new">
              <UserPlus className="size-4" />
              {role === "owner" ? "Create admin" : "Create employee user"}
            </Link>
          </Button>
        }
      />
      <Section
        title="All users"
        description={`${rows.length} of ${users.length} accounts`}
        actions={
          <>
            <div className="relative">
              <Search className="absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Search users" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or login" className="h-8 w-48 pl-7 text-xs" />
            </div>
            <Select value={rf} onValueChange={setRf}>
              <SelectTrigger aria-label="Filter role" className="h-8 w-40 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All roles</SelectItem>
                {ROLES.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}
              </SelectContent>
            </Select>
          </>
        }
      >
        {isAuthenticated && isLoading ? (
          <LoadingState rows={5} />
        ) : isAuthenticated && isError ? (
          <ErrorState title="Failed to load users" description={error?.message} onRetry={() => void refetch()} />
        ) : rows.length === 0 ? (
          <EmptyState title="No users match" description="Try a different search or role filter." />
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/50 hover:bg-muted/50">
                  {["Full name", "Email / username", "Role", "Status", "Created", "Last login", ""].map((h) => (
                    <TableHead key={h} className={th}>{h}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u) => (
                  <TableRow key={u.id}>
                    <TableCell className="px-3 py-2 text-xs font-medium">
                      <Link to="/users/$userId" params={{ userId: u.id }} className="hover:text-primary hover:underline">
                        {u.fullName}
                      </Link>
                      {u.department && <span className="block text-[11px] font-normal text-muted-foreground">{u.department}</span>}
                    </TableCell>
                    <TableCell className="px-3 py-2 font-mono text-[11px]">{u.login}</TableCell>
                    <TableCell className="whitespace-nowrap px-3 py-2 text-xs">{roleLabel(u.role)}</TableCell>
                    <TableCell className="px-3 py-2"><StatusBadge status={u.status} /></TableCell>
                    <TableCell className="tabular whitespace-nowrap px-3 py-2 text-xs">{formatDate(u.createdAt)}</TableCell>
                    <TableCell className="tabular whitespace-nowrap px-3 py-2 text-xs">
                      {u.lastLogin ? formatDateTime(u.lastLogin) : <span className="text-muted-foreground">Never</span>}
                    </TableCell>
                    <TableCell className="px-2 py-1 text-right"><UserActions user={u} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </Section>
    </>
  );
}
