import { useEffect } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { FormSection, PageHeader } from "@/components/common/page-header";
import { LoadingState, Spinner, Unauthorized } from "@/components/common/states";
import { COMPANY } from "@/data/company";
import { useErp } from "@/context/erp-context";
import { useCompanyQuery, useUpdateCompanyMutation } from "@/hooks/use-erp-queries";
import { ApiError } from "@/lib/api-client";

export const Route = createFileRoute("/_erp/company/edit")({
  head: () => ({ meta: [{ title: "Edit Company · Single Window ERP" }, { name: "description", content: "Edit company profile." }, { property: "og:title", content: "Edit Company · Single Window ERP" }, { property: "og:description", content: "Edit company profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: EditCompany,
});

const optionalRange = (min: number, max: number, label: string) =>
  z.string().trim().refine((v) => v === "" || (v.length >= min && v.length <= max), {
    message: `${label} must be ${min}–${max} characters`,
  });

const schema = z.object({
  name: z.string().trim().min(2, "Enter the registered company name").max(150),
  industry: optionalRange(1, 100, "Industry"),
  address: optionalRange(1, 300, "Address"),
  phone: optionalRange(5, 30, "Phone"),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .refine((v) => v === "" || z.string().email().safeParse(v).success, {
      message: "Enter a valid email",
    }),
});
type Values = z.infer<typeof schema>;

function EditCompany() {
  const navigate = useNavigate();
  const { role, isAuthenticated } = useErp();
  const { data: company, isLoading } = useCompanyQuery();
  const mutation = useUpdateCompanyMutation();

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: company?.name ?? COMPANY.name,
      industry: company?.industry ?? "",
      address: company?.address ?? "",
      phone: company?.phone ?? "",
      email: company?.email ?? "",
    },
  });

  useEffect(() => {
    if (company) {
      form.reset({
        name: company.name,
        industry: company.industry ?? "",
        address: company.address ?? "",
        phone: company.phone ?? "",
        email: company.email ?? "",
      });
    }
  }, [company, form]);

  if (role !== "owner" && role !== "admin") return <Unauthorized />;
  if (isAuthenticated && isLoading && !company) return <LoadingState rows={5} />;

  const slug = company?.slug ?? COMPANY.slug;

  const onSubmit = async (values: Values) => {
    if (!isAuthenticated) {
      toast.success("Company profile saved (demo)");
      await navigate({ to: "/company" });
      return;
    }

    try {
      await mutation.mutateAsync({
        name: values.name,
        industry: values.industry || null,
        address: values.address || null,
        phone: values.phone || null,
        email: values.email || null,
      });
      toast.success("Company details updated successfully");
      await navigate({ to: "/company" });
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors?.length) {
        for (const f of e.fieldErrors) {
          if (f.path === "name" || f.path === "industry" || f.path === "address" || f.path === "phone" || f.path === "email") {
            form.setError(f.path, { message: f.message });
          }
        }
      }
      toast.error(e instanceof Error ? e.message : "Could not update company details.");
    }
  };

  const field = (name: keyof Values, label: string, multi = false) => (
    <FormField
      control={form.control}
      name={name}
      render={({ field: f }) => (
        <FormItem className={multi ? "sm:col-span-2" : ""}>
          <FormLabel>{label}</FormLabel>
          <FormControl>{multi ? <Textarea rows={3} {...f} /> : <Input {...f} />}</FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );

  return (
    <>
      <PageHeader title="Edit company" description="Changes apply across all workspaces." />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-lg border bg-card px-5 shadow-card">
          <FormSection title="Identity" description="The company slug is permanent and used for employee login.">
            {field("name", "Company name")}
            {field("industry", "Industry")}
            <div className="space-y-2">
              <p className="text-sm font-medium">Company slug</p>
              <Input value={slug} disabled className="font-mono" />
            </div>
          </FormSection>
          <FormSection title="Contact">
            {field("phone", "Phone")}
            {field("email", "Email")}
            {field("address", "Address", true)}
          </FormSection>
          <div className="flex justify-end gap-2 py-4">
            <Button type="button" variant="outline" asChild>
              <Link to="/company">Cancel</Link>
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              Save changes
            </Button>
          </div>
        </form>
      </Form>
    </>
  );
}
