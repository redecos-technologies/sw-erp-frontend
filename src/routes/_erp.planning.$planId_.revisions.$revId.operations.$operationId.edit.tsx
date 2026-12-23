import { createFileRoute } from "@tanstack/react-router";
import { OperationWorkspace } from "@/components/planning/operation-workspace";

export const Route = createFileRoute(
  "/_erp/planning/$planId_/revisions/$revId/operations/$operationId/edit",
)({
  component: EditOperationPage,
});

function EditOperationPage() {
  const { planId, revId, operationId } = Route.useParams();
  return (
    <OperationWorkspace
      mode="edit"
      planId={planId}
      revId={revId}
      operationId={operationId}
    />
  );
}
