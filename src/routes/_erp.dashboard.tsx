import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/page-header";
import { useErp } from "@/context/erp-context";
import { ROLES, roleUser } from "@/config/roles";
import { OwnerDashboard } from "@/components/dashboard/owner-dashboard";
import { AdminDashboard } from "@/components/dashboard/admin-dashboard";
import { PlannerDashboard } from "@/components/dashboard/planner-dashboard";
import { ShopFloorDashboard } from "@/components/dashboard/shopfloor-dashboard";
import { QcDashboard } from "@/components/dashboard/qc-dashboard";
import { DispatchDashboard } from "@/components/dashboard/dispatch-dashboard";

export const Route = createFileRoute("/_erp/dashboard")({
  head: () => ({ meta: [
    { title: "Dashboard · Single Window ERP" }, { name: "description", content: "Role-based manufacturing operations dashboard." },
    { property: "og:title", content: "Dashboard · Single Window ERP" }, { property: "og:description", content: "Role-based manufacturing operations dashboard." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Dashboard,
});

const VIEWS = { owner: OwnerDashboard, admin: AdminDashboard, planner: PlannerDashboard, shopfloor: ShopFloorDashboard, qc: QcDashboard, dispatch: DispatchDashboard };

function Dashboard() {
  const { role, isAuthenticated, authUser } = useErp();
  const meta = ROLES.find((r) => r.id === role);
  const View = VIEWS[role];
  const displayName = isAuthenticated && authUser ? authUser.fullName : roleUser(role);
  return (
    <>
      <PageHeader eyebrow={`${meta?.label} workspace`} title={`Good day, ${displayName.split(" ")[0]}`} description={meta?.description} />
      <View />
    </>
  );
}
