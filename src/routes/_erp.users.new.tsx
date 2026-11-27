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
import { Spinner, Unauthorized } from "@/components/common/states";
import { useErp } from "@/context/erp-context";
import { useCreateUserMutation } from "@/hooks/use-erp-queries";
import { ROLES } from "@/config/roles";
import { EMPLOYEE_ROLES } from "@/components/users/permissions";
import { COMPANY } from "@/data/company";
import { roleToRoleId } from "@/types/api";
import type { Role } from "@/types/erp";
import { ApiError } from "@/lib/api-client";

export const Route = createFileRoute("/_erp/users/new")({
  head: () => ({ meta: [{ title: "Create User · Single Window ERP" }, { name: "description", content: "Create an Admin or employee user." }, { property: "og:title", content: "Create User · Single Window ERP" }, { property: "og:description", content: "Create an Admin or employee user." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: CreateUser,
});

function CreateUser() {
  const { role, isAuthenticated, company } = useErp();
  const navigate = useNavigate();
  const mutation = useCreateUserMutation();
  const isOwner = role === "owner";

  const schema = z
    .object({
      fullName: z.string().trim().min(2, "Enter the full name (2–120 chars)").max(120),
      login: z.string().trim(),
      role: z.string().min(1, "Choose a role"),
      password: z.string().min(8, "Use at least 8 characters").max(128),
    })
    .superRefine((v, ctx) => {
      if (isOwner) {
        if (!z.string().email().safeParse(v.login.toLowerCase()).success) {
          ctx.addIssue({ code: "custom", path: ["login"], message: "Enter a valid email address" });
        }
      } else {
        if (v.login.length < 3 || v.login.length > 64 || !/^[a-zA-Z0-9._-]+$/.test(v.login)) {
          ctx.addIssue({
            code: "custom",
            path: ["login"],
            message: "Username must be 3–64 characters (letters, numbers, ., _, -)",
          });
        }
      }
    });
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: "", login: "", role: isOwner ? "admin" : "shopfloor", password: "" },
  });

  if (role !== "owner" && role !== "admin") return <Unauthorized />;
  const options = isOwner ? ROLES.filter((r) => r.id === "admin") : ROLES.filter((r) => EMPLOYEE_ROLES.includes(r.id));
  const companySlug = company?.slug ?? COMPANY.slug;

  const onSubmit = async (v: Values) => {
    if (!isAuthenticated) {
      toast.success(`${v.fullName} created (demo)`);
      await navigate({ to: "/users" });
      return;
    }

    try {
      if (isOwner) {
        await mutation.mutateAsync({
          roleId: 2,
          fullName: v.fullName,
          email: v.login.toLowerCase(),
          password: v.password,
        });
      } else {
        const mappedRole = roleToRoleId(v.role as Role) as 3 | 4 | 5 | 6;
        await mutation.mutateAsync({
          roleId: mappedRole,
          fullName: v.fullName,
          username: v.login,
          password: v.password,
        });
      }
      toast.success("User created successfully", {
        description: "They must enroll a passkey device and await Owner approval before signing in.",
      });
      await navigate({ to: "/users" });
    } catch (e) {
      if (e instanceof ApiError && e.fieldErrors?.length) {
        for (const f of e.fieldErrors) {
          if (f.path === "fullName" || f.path === "password" || f.path === "role") {
            form.setError(f.path, { message: f.message });
          } else if (f.path === "email" || f.path === "username") {
            form.setError("login", { message: f.message });
          }
        }
      }
      toast.error(e instanceof Error ? e.message : "Could not create user.");
    }
  };

  return (
    <>
      <PageHeader
        title={isOwner ? "Create admin" : "Create employee user"}
        description={
          isOwner
            ? "Admins sign in with email and password."
            : `Employees sign in with company slug “${companySlug}”, username and password.`
        }
      />
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="rounded-lg border bg-card px-5 shadow-card">
          <FormSection title="Profile">
            <FormField control={form.control} name="fullName" render={({ field }) => <FormItem><FormLabel>Full name</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>} />
            <FormField
              control={form.control}
              name="login"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{isOwner ? "Email" : "Username"}</FormLabel>
                  <FormControl><Input {...field} placeholder={isOwner ? "anita@company.com" : "karthik.qc"} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>
          <FormSection title="Access" description={isOwner ? "Owner creates Admin accounts." : "Admin creates accounts with roles 3–6."}>
            <FormField
              control={form.control}
              name="role"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Role</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl><SelectTrigger><SelectValue /></SelectTrigger></FormControl>
                    <SelectContent>{options.map((r) => <SelectItem key={r.id} value={r.id}>{r.label}</SelectItem>)}</SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Initial password</FormLabel>
                  <FormControl><Input type="password" autoComplete="new-password" {...field} /></FormControl>
                  <FormDescription>8–128 characters. User will also enroll a passkey device on first sign-in.</FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />
          </FormSection>
          <div className="flex justify-end gap-2 py-4">
            <Button variant="outline" asChild><Link to="/users">Cancel</Link></Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Spinner />}
              Create user
            </Button>
          </div>
        </form>
      </Form>
    </>
  );
}
