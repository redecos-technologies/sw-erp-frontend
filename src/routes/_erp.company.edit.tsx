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
import { COMPANY } from "@/data/company";

export const Route = createFileRoute("/_erp/company/edit")({
  head: () => ({ meta: [{ title: "Edit Company · Single Window ERP" }, { name: "description", content: "Edit company profile." }, { property: "og:title", content: "Edit Company · Single Window ERP" }, { property: "og:description", content: "Edit company profile." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: EditCompany,
});

const schema = z.object({
  name: z.string().trim().min(3, "Enter the registered company name").max(120),
  industry: z.string().trim().min(2).max(80),
  address: z.string().trim().min(10, "Enter the full address").max(300),
  phone: z.string().trim().regex(/^\+?[0-9 ()-]{8,20}$/, "Enter a valid phone number"),
  email: z.string().trim().email("Enter a valid email"),
});
type Values = z.infer<typeof schema>;

function EditCompany() {
  const navigate = useNavigate();
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { name: COMPANY.name, industry: COMPANY.industry, address: COMPANY.address, phone: COMPANY.phone, email: COMPANY.email } });
  const field = (name: keyof Values, label: string, multi = false) => (
    <FormField control={form.control} name={name} render={({ field: f }) => (
      <FormItem className={multi ? "sm:col-span-2" : ""}><FormLabel>{label}</FormLabel><FormControl>{multi ? <Textarea rows={3} {...f} /> : <Input {...f} />}</FormControl><FormMessage /></FormItem>
    )} />
  );
  return (
    <>
      <PageHeader title="Edit company" description="Changes apply across all workspaces." />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(() => { toast.success("Company profile saved (demo)"); navigate({ to: "/company" }); })} className="rounded-lg border bg-card px-5 shadow-card">
          <FormSection title="Identity" description="The company slug is permanent and used for employee login.">
            {field("name", "Company name")}{field("industry", "Industry")}
            <div className="space-y-2"><p className="text-sm font-medium">Company slug</p><Input value={COMPANY.slug} disabled className="font-mono" /></div>
          </FormSection>
          <FormSection title="Contact">{field("phone", "Phone")}{field("email", "Email")}{field("address", "Address", true)}</FormSection>
          <div className="flex justify-end gap-2 py-4"><Button type="button" variant="outline" asChild><Link to="/company">Cancel</Link></Button><Button type="submit">Save changes</Button></div>
        </form>
      </Form>
    </>
  );
}
