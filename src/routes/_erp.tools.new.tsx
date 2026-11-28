import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import {
  buildCreateToolPayload,
  PhysicalToolForm,
  type ToolFormValues,
} from "@/components/tools/tool-form";
import { useErp } from "@/context/erp-context";
import { canManageTools, useCreateToolMutation } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/tools/new")({
  component: NewToolPage,
});

function NewToolPage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();
  const createTool = useCreateToolMutation();

  if (!canManageTools(role)) {
    return <Unauthorized message="Only owners and admins can add physical tools." />;
  }

  async function handleSubmit(values: ToolFormValues) {
    const payload = buildCreateToolPayload(values);
    if (!isAuthenticated) {
      toast.success(`Physical tool "${payload.toolName}" created (demo)`);
      void navigate({ to: "/tools" });
      return;
    }

    const created = await createTool.mutateAsync(payload);
    toast.success(`Physical tool "${created.toolName}" created (${created.toolCode})`);
    void navigate({ to: "/tools/$toolId", params: { toolId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/tools" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Tools
          </Link>
        }
        title="Add physical tool"
        description="Register an individual physical cutting tool with geometry specs, ISO suitability, and starting tool life."
      />

      <Section
        title="Physical tool record"
        description="A unique TOOL-XXXXXX code is generated automatically on save."
      >
        <div className="p-5">
            <PhysicalToolForm
            mode="create"
            submitLabel="Create physical tool"
            isSubmitting={createTool.isPending}
            onCancel={() => void navigate({ to: "/tools" })}
            onSubmit={handleSubmit}
          />
        </div>
      </Section>
    </div>
  );
}
