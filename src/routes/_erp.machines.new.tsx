import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";

import { PageHeader, Section } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import {
  buildCreateMachinePayload,
  MachineForm,
  type MachineFormValues,
} from "@/components/machines/machine-form";
import { useErp } from "@/context/erp-context";
import { canManageMachines, useCreateMachineMutation } from "@/hooks/use-erp-queries";

export const Route = createFileRoute("/_erp/machines/new")({
  component: NewMachinePage,
});

function NewMachinePage() {
  const navigate = useNavigate();
  const { isAuthenticated, role } = useErp();
  const createMachine = useCreateMachineMutation();

  if (!canManageMachines(role)) {
    return <Unauthorized message="Only owners and admins can register machines." />;
  }

  async function handleSubmit(values: MachineFormValues) {
    const payload = buildCreateMachinePayload(values);

    if (!isAuthenticated) {
      toast.success(`Machine "${payload.machineName}" registered (demo)`);
      void navigate({ to: "/machines" });
      return;
    }

    const created = await createMachine.mutateAsync(payload);
    toast.success(`Machine "${created.machineName}" registered (${created.machineCode})`);
    void navigate({ to: "/machines/$machineId", params: { machineId: created.id } });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={
          <Link to="/machines" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" />
            Machines
          </Link>
        }
        title="Register machine"
        description="Add a machine profile with capacity specs, installation dates, and acquisition details."
      />

      <Section
        title="Machine specification & profile"
        description="Enter your company's machine code along with capacity specs, installation dates, and acquisition details."
      >
        <div className="p-5">
          <MachineForm
            submitLabel="Register machine"
            isSubmitting={createMachine.isPending}
            onCancel={() => void navigate({ to: "/machines" })}
            onSubmit={handleSubmit}
          />
        </div>
      </Section>
    </div>
  );
}
