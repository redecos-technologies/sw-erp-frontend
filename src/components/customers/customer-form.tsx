import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Copy, Info, Search } from "lucide-react";

import { FormSection } from "@/components/common/page-header";
import { StatusBadge } from "@/components/common/status-badge";
import {
  applyGstCacheToCustomerForm,
  CUSTOMER_KNOWN_FIELD_PATHS,
  customerFormSchema,
  getDefaultValues,
  GSTIN_REGEX,
  type AddressFormValues,
  type CustomerFormValues,
} from "@/components/customers/customer-form.utils";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useGstLookupMutation } from "@/hooks/use-erp-queries";
import { ApiError } from "@/lib/api-client";
import type {
  CustomerDetailDto,
  GstSource,
  GstVerificationStatus,
} from "@/types/api";

interface CustomerFormProps {
  mode: "create" | "edit";
  initialCustomer?: CustomerDetailDto | null | undefined;
  submitLabel: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (values: CustomerFormValues) => Promise<void>;
}

type GstLookupUiState =
  | { kind: "idle" }
  | {
    kind: "found";
    gstin: string;
    source: GstSource;
    verificationStatus: GstVerificationStatus;
  }
  | { kind: "not-found"; gstin: string; message: string };

export function CustomerForm({
  mode,
  initialCustomer,
  submitLabel,
  isSubmitting,
  onCancel,
  onSubmit,
}: CustomerFormProps) {
  const gstLookup = useGstLookupMutation();
  const [lookupState, setLookupState] = useState<GstLookupUiState>({ kind: "idle" });

  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: getDefaultValues(initialCustomer),
  });

  useEffect(() => {
    if (initialCustomer) {
      form.reset(getDefaultValues(initialCustomer));
      setLookupState({ kind: "idle" });
    }
  }, [initialCustomer, form]);

  async function handleGstinLookup() {
    const raw = form.getValues("gstin") ?? "";
    const normalized = raw.trim().replace(/\s+/g, "").toUpperCase();
    form.setValue("gstin", normalized, { shouldDirty: true });

    if (!GSTIN_REGEX.test(normalized)) {
      form.setError("gstin", {
        message: "Enter a valid 15-character uppercase GSTIN before searching.",
      });
      setLookupState({ kind: "idle" });
      return;
    }

    form.clearErrors("gstin");
    try {
      const result = await gstLookup.mutateAsync(normalized);
      if (result.found && result.record) {
        const nextValues = applyGstCacheToCustomerForm(result.record, form.getValues());
        form.reset(nextValues, { keepDefaultValues: true });
        setLookupState({
          kind: "found",
          gstin: result.normalizedGstin,
          source: result.record.source,
          verificationStatus: result.record.verificationStatus,
        });
      } else {
        // Fill PAN (chars 3-12) and State Code (first 2 digits) helpers cleanly if blank
        if (!form.getValues("pan")) {
          form.setValue("pan", normalized.slice(2, 12), { shouldDirty: true });
        }
        if (!form.getValues("billingAddress.stateCode")) {
          form.setValue("billingAddress.stateCode", normalized.slice(0, 2), { shouldDirty: true });
        }
        setLookupState({
          kind: "not-found",
          gstin: result.normalizedGstin,
          message: result.message,
        });
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : "GSTIN lookup failed.";
      form.setError("gstin", { message: msg });
      setLookupState({ kind: "idle" });
    }
  }

  async function handleSubmit(values: CustomerFormValues) {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        for (const detail of error.fieldErrors) {
          const field = detail.path;
          const message = detail.message;
          if (!message) continue;

          if (CUSTOMER_KNOWN_FIELD_PATHS.has(field as keyof CustomerFormValues)) {
            form.setError(field as keyof CustomerFormValues, { message });
          } else if (field.startsWith("billingAddress.") || field.startsWith("shippingAddress.")) {
            form.setError(
              field as `billingAddress.${keyof AddressFormValues}` | `shippingAddress.${keyof AddressFormValues}`,
              { message },
            );
          }
        }
      }
      if (error instanceof Error) {
        form.setError("root", { message: error.message });
      }
    }
  }

  function copyBillingToShipping() {
    const billing = form.getValues("billingAddress");
    form.setValue("shippingAddress", { ...billing }, { shouldDirty: true, shouldValidate: true });
  }

  return (
    <Form {...form}>
      <form
        onSubmit={(event) => {
          event.stopPropagation();
          void form.handleSubmit(handleSubmit)(event);
        }}
        className="divide-y"
      >
        {form.formState.errors.root?.message && (
          <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {form.formState.errors.root.message}
          </div>
        )}

        <FormSection
          title="GSTIN Lookup & Identity"
          description="Search internal company GST cache first, or enter customer legal details manually (stored as unverified manual cache)."
        >
          <FormField
            control={form.control}
            name="gstin"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>GSTIN</FormLabel>
                <div className="flex flex-wrap items-center gap-2">
                  <FormControl>
                    <Input
                      className="flex-1 font-mono"
                      placeholder="29AABCA1234F1Z5"
                      maxLength={15}
                      value={field.value}
                      onChange={(event) => {
                        field.onChange(event.target.value.toUpperCase());
                        if (lookupState.kind !== "idle") setLookupState({ kind: "idle" });
                      }}
                      onBlur={field.onBlur}
                      name={field.name}
                      ref={field.ref}
                    />
                  </FormControl>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={gstLookup.isPending}
                    onClick={() => void handleGstinLookup()}
                  >
                    <Search className="mr-1.5 size-4" />
                    {gstLookup.isPending ? "Searching…" : "Search GSTIN"}
                  </Button>
                </div>
                <FormDescription>
                  15 characters, unique within your company. Search checks internal cached GST records.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {lookupState.kind === "found" && (
            <div className="sm:col-span-2">
              <Alert>
                <CheckCircle2 className="size-4 text-success" />
                <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span>
                    Populated details from internal GST cache for{" "}
                    <span className="font-mono font-semibold">{lookupState.gstin}</span>. You may
                    review and edit fields below.
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <StatusBadge status={lookupState.source} />
                    <StatusBadge
                      status={
                        lookupState.verificationStatus === "VERIFIED" ? "APPROVED" : "PENDING"
                      }
                    />
                    <span className="font-medium">{lookupState.verificationStatus}</span>
                  </span>
                </AlertDescription>
              </Alert>
            </div>
          )}

          {lookupState.kind === "not-found" && (
            <div className="sm:col-span-2">
              <Alert>
                <Info className="size-4" />
                <AlertDescription className="text-xs">
                  {lookupState.message} Saved entries are stored internally as{" "}
                  <span className="font-semibold">MANUAL / UNVERIFIED</span>.
                </AlertDescription>
              </Alert>
            </div>
          )}

          <FormField
            control={form.control}
            name="customerName"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Customer name *</FormLabel>
                <FormControl>
                  <Input placeholder="Apex Aerospace Components Pvt Ltd" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="displayName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Trade / Display name</FormLabel>
                <FormControl>
                  <Input placeholder="Apex Aerospace" {...field} />
                </FormControl>
                <FormDescription>Optional short or trade name shown in lists.</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="customerType"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer type</FormLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select customer type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="COMPANY">Company</SelectItem>
                    <SelectItem value="INDIVIDUAL">Individual</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="pan"
            render={({ field }) => (
              <FormItem>
                <FormLabel>PAN</FormLabel>
                <FormControl>
                  <Input
                    placeholder="AABCA1234F"
                    maxLength={10}
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                </FormControl>
                <FormDescription>10 characters (e.g. AABCA1234F).</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          {mode === "edit" && (
            <FormField
              control={form.control}
              name="status"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Status</FormLabel>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select status" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="ACTIVE">Active</SelectItem>
                      <SelectItem value="INACTIVE">Inactive (Archived)</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </FormSection>

        <FormSection
          title="Primary contact"
          description="Point of contact details for quotes, inspection updates, and dispatch alerts."
        >
          <FormField
            control={form.control}
            name="contactPerson"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contact person</FormLabel>
                <FormControl>
                  <Input placeholder="Raghavendra Rao" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="email"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Email</FormLabel>
                <FormControl>
                  <Input type="email" placeholder="procurement@customer.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="phone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Phone</FormLabel>
                <FormControl>
                  <Input placeholder="+91 98450 11223" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="alternatePhone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Alternate phone</FormLabel>
                <FormControl>
                  <Input placeholder="+91 80 2839 4410" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="website"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Website</FormLabel>
                <FormControl>
                  <Input placeholder="https://example.com" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <FormSection
          title="Billing address"
          description="Registered address for invoicing and GST compliance."
        >
          <AddressFields control={form.control} prefix="billingAddress" />
        </FormSection>

        <FormSection
          title="Shipping address"
          description="Delivery site or receiving dock address."
        >
          <div className="sm:col-span-2 flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={copyBillingToShipping}
            >
              <Copy className="mr-1.5 size-3.5" />
              Copy billing address
            </Button>
          </div>
          <AddressFields control={form.control} prefix="shippingAddress" />
        </FormSection>

        <FormSection
          title="Notes"
          description="Internal dispatch instructions, quality terms, or account remarks."
        >
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea
                    rows={3}
                    placeholder="Add packaging, inspection, or billing remarks..."
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        <div className="flex items-center justify-end gap-2 pt-5">
          <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : submitLabel}
          </Button>
        </div>
      </form>
    </Form>
  );
}

function AddressFields({
  control,
  prefix,
}: {
  control: ReturnType<typeof useForm<CustomerFormValues>>["control"];
  prefix: "billingAddress" | "shippingAddress";
}) {
  return (
    <>
      <FormField
        control={control}
        name={`${prefix}.addressLine1`}
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Address line 1</FormLabel>
            <FormControl>
              <Input placeholder="Plot 14, Industrial Estate" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.addressLine2`}
        render={({ field }) => (
          <FormItem className="sm:col-span-2">
            <FormLabel>Address line 2</FormLabel>
            <FormControl>
              <Input placeholder="Phase II, Peenya" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.city`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>City</FormLabel>
            <FormControl>
              <Input placeholder="Bengaluru" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.district`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>District</FormLabel>
            <FormControl>
              <Input placeholder="Bengaluru Urban" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.state`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>State</FormLabel>
            <FormControl>
              <Input placeholder="Karnataka" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.stateCode`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>State code</FormLabel>
            <FormControl>
              <Input placeholder="29" maxLength={10} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.postalCode`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Postal code</FormLabel>
            <FormControl>
              <Input placeholder="560058" maxLength={20} {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name={`${prefix}.country`}
        render={({ field }) => (
          <FormItem>
            <FormLabel>Country</FormLabel>
            <FormControl>
              <Input placeholder="India" {...field} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
