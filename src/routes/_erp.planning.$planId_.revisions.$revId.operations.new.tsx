import { createFileRoute } from "@tanstack/react-router";
import { OperationWorkspace } from "@/components/planning/operation-workspace";

export const Route = createFileRoute(
  "/_erp/planning/$planId_/revisions/$revId/operations/new",
)({
  component: NewOperationPage,
});

function NewOperationPage() {
  const { planId, revId } = Route.useParams();
  return <OperationWorkspace mode="create" planId={planId} revId={revId} />;
}
