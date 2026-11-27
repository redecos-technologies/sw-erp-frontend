import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { FormSection, PageHeader } from "@/components/common/page-header";
import { Unauthorized } from "@/components/common/states";
import { useErp } from "@/context/erp-context";
import { ROLES } from "@/config/roles";
import { EMPLOYEE_ROLES } from "@/components/users/permissions";
import { COMPANY } from "@/data/company";

export const Route = createFileRoute("/_erp/users/new")({
  head: () => ({ meta: [{ title: "Create User · Single Window ERP" }, { name: "description", content: "Create an Admin or employee user." }, { property: "og:title", content: "Create User · Single Window ERP" }, { property: "og:description", content: "Create an Admin or employee user." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CreateUser,
});

const schema = z.object({
  fullName: z.string().trim().min(2, "Enter the full name").max(80),
  login: z.string().trim().min(3, "At least 3 characters").max(80),
  role: z.string().min(1, "Choose a role"),
  password: z.string().min(12, "Use at least 12 characters").regex(/[A-Z]/, "Include an uppercase letter").regex(/[0-9]/, "Include a number"),
});
type Values = z.infer<typeof schema>;

function CreateUser() {
  const { role } = useErp();
  const navigate = useNavigate();
  const isOwner = role === "owner";
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { fullName: "", login: "", role: isOwner ? "admin" : "shopfloor", password: "" } });
  if (role !== "owner" && role !== "admin") return <Unauthorized />;
  const options = isOwner ? ROLES.filter((r) => r.id === "admin") : ROLES.filter((r) => EMPLOYEE_ROLES.includes(r.id));
  return (
    <>
      <PageHeader title={isOwner ? "Create admin" : "Create employee user"} description={isOwner ? "Admins sign in with email and password." : `Employees sign in with company slug “${COMPANY.slug}”, username and password.`} />
      <Form {...form}>
        <form onSubmit={form.handleSubmit((v) => { toast.success(`${v.fullName} created (demo)`); navigate({ to: "/users" }); })} className="rounded-lg border bg-card px-5 shadow-card">
          <FormSection title="Profile">
            <FormField control={form.control} name="fullName" render={({ field }) => <FormItem><FormLabel>Full name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
            <FormField control={form.control} name="login" render={({ field }) => <FormItem><FormLabel>{isOwner ? "Email" : "Username"}</FormLabel><FormControl><Input {...field} placeholder={isOwner ? "name@precisioncnc.in" : "firstname.l"} /></FormControl><FormMessage /></FormItem>} />
          </FormSection>
          <FormSection title="Access" description={isOwner ? "Owner creates Admin accounts." : "Admin creates accounts with roles 3–6."}>
            <FormField control={form.control} name="role" render={({ field }) => (
              <FormItem><FormLabel>Role</FormLabel><Select value={field.value} onValueChange={field.onChange}><FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl><SelectContent>{options.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent></Select><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="password" render={({ field }) => <FormItem><FormLabel>Temporary password</FormLabel><FormControl><Input type="password" autoComplete="new-password" {...field} /></FormControl><FormDescription>User must change it at first sign-in.</FormDescription><FormMessage /></FormItem>} />
          </FormSection>
          <div className="flex justify-end gap-2 py-4"><Button variant="outline" asChild><Link to="/users">Cancel</Link></Button><Button type="submit">Create user</Button></div>
        </form>
      </Form>
    </>
  );
}
