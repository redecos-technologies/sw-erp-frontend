import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Copy } from "lucide-react";
import { z } from "zod";

import { FormSection } from "@/components/common/page-header";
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
import { ApiError } from "@/lib/api-client";
import type {
  CreateCustomerRequest,
  CustomerAddressDto,
  CustomerAddressInput,
  CustomerDetailDto,
  UpdateCustomerRequest,
} from "@/types/api";

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
const PHONE_REGEX = /^[+0-9()\s-]{5,30}$/;

const optionalText = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters`);

const addressSchema = z.object({
  addressLine1: optionalText(200, "Address line 1"),
  addressLine2: optionalText(200, "Address line 2"),
  city: optionalText(100, "City"),
  district: optionalText(100, "District"),
  state: optionalText(100, "State"),
  stateCode: optionalText(10, "State code"),
  postalCode: optionalText(20, "Postal code"),
  country: optionalText(80, "Country"),
});

const customerFormSchema = z.object({
  customerName: z
    .string()
    .trim()
    .min(1, "Customer name is required")
    .max(150, "Customer name must be at most 150 characters"),
  customerType: z.enum(["COMPANY", "INDIVIDUAL"]),
  displayName: optionalText(150, "Display name"),
  contactPerson: optionalText(120, "Contact person"),
  email: z
    .string()
    .trim()
    .max(254, "Email must be at most 254 characters")
    .refine((value) => value === "" || z.string().email().safeParse(value).success, {
      message: "Enter a valid email address",
    }),
  phone: z
    .string()
    .trim()
    .refine((value) => value === "" || PHONE_REGEX.test(value), {
      message: "Phone must be 5–30 characters using digits, spaces, +, -, or ()",
    }),
  alternatePhone: z
    .string()
    .trim()
    .refine((value) => value === "" || PHONE_REGEX.test(value), {
      message: "Alternate phone must be 5–30 characters using digits, spaces, +, -, or ()",
    }),
  website: z
    .string()
    .trim()
    .max(255, "Website must be at most 255 characters")
    .refine(
      (value) => value === "" || /^https?:\/\/.+/i.test(value),
      "Website must start with http:// or https://",
    ),
  gstin: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => value === "" || GSTIN_REGEX.test(value), {
      message: "GSTIN must be a valid 15-character uppercase GSTIN",
    }),
  pan: z
    .string()
    .trim()
    .transform((value) => value.toUpperCase())
    .refine((value) => value === "" || PAN_REGEX.test(value), {
      message: "PAN must match 5 letters, 4 digits, 1 letter (e.g. AABCA1234F)",
    }),
  billingAddress: addressSchema,
  shippingAddress: addressSchema,
  notes: optionalText(2000, "Notes"),
  status: z.enum(["ACTIVE", "INACTIVE"]),
});

export type CustomerFormValues = z.infer<typeof customerFormSchema>;

type AddressFormValues = CustomerFormValues["billingAddress"];

const EMPTY_ADDRESS: AddressFormValues = {
  addressLine1: "",
  addressLine2: "",
  city: "",
  district: "",
  state: "",
  stateCode: "",
  postalCode: "",
  country: "",
};

function mapAddressToForm(address?: CustomerAddressDto | null): AddressFormValues {
  if (!address) return { ...EMPTY_ADDRESS };
  return {
    addressLine1: address.addressLine1 ?? "",
    addressLine2: address.addressLine2 ?? "",
    city: address.city ?? "",
    district: address.district ?? "",
    state: address.state ?? "",
    stateCode: address.stateCode ?? "",
    postalCode: address.postalCode ?? "",
    country: address.country ?? "",
  };
}

function getDefaultValues(customer?: CustomerDetailDto | null): CustomerFormValues {
  return {
    customerName: customer?.customerName ?? "",
    customerType: customer?.customerType ?? "COMPANY",
    displayName: customer?.displayName ?? "",
    contactPerson: customer?.contactPerson ?? "",
    email: customer?.email ?? "",
    phone: customer?.phone ?? "",
    alternatePhone: customer?.alternatePhone ?? "",
    website: customer?.website ?? "",
    gstin: customer?.gstin ?? "",
    pan: customer?.pan ?? "",
    billingAddress: mapAddressToForm(customer?.billingAddress),
    shippingAddress: mapAddressToForm(customer?.shippingAddress),
    notes: customer?.notes ?? "",
    status: customer?.status ?? "ACTIVE",
  };
}

function toNullable(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

function hasAnyAddressValue(address: AddressFormValues): boolean {
  return Object.values(address).some((value) => value.trim() !== "");
}

function hadAnyAddressValue(address?: CustomerAddressDto | null): boolean {
  if (!address) return false;
  return Object.values(address).some((value) => value !== null && value !== "");
}

function toAddressPayload(
  address: AddressFormValues,
  includeEmptyAsNull: boolean,
): CustomerAddressInput {
  const result: CustomerAddressInput = {};
  const keys: Array<keyof AddressFormValues> = [
    "addressLine1",
    "addressLine2",
    "city",
    "district",
    "state",
    "stateCode",
    "postalCode",
    "country",
  ];

  for (const key of keys) {
    const trimmed = address[key].trim();
    if (trimmed !== "") {
      result[key] = trimmed;
    } else if (includeEmptyAsNull) {
      result[key] = null;
    }
  }
  return result;
}

export function buildCreateCustomerPayload(values: CustomerFormValues): CreateCustomerRequest {
  const payload: CreateCustomerRequest = {
    customerName: values.customerName.trim(),
    customerType: values.customerType,
  };

  if (values.displayName.trim()) payload.displayName = values.displayName.trim();
  if (values.contactPerson.trim()) payload.contactPerson = values.contactPerson.trim();
  if (values.email.trim()) payload.email = values.email.trim();
  if (values.phone.trim()) payload.phone = values.phone.trim();
  if (values.alternatePhone.trim()) payload.alternatePhone = values.alternatePhone.trim();
  if (values.website.trim()) payload.website = values.website.trim();
  if (values.gstin.trim()) payload.gstin = values.gstin.trim().toUpperCase();
  if (values.pan.trim()) payload.pan = values.pan.trim().toUpperCase();
  if (values.notes.trim()) payload.notes = values.notes.trim();

  if (hasAnyAddressValue(values.billingAddress)) {
    payload.billingAddress = toAddressPayload(values.billingAddress, false);
  }
  if (hasAnyAddressValue(values.shippingAddress)) {
    payload.shippingAddress = toAddressPayload(values.shippingAddress, false);
  }

  return payload;
}

export function buildUpdateCustomerPayload(
  values: CustomerFormValues,
  existing?: CustomerDetailDto | null,
): UpdateCustomerRequest {
  const payload: UpdateCustomerRequest = {
    customerName: values.customerName.trim(),
    customerType: values.customerType,
    displayName: toNullable(values.displayName),
    contactPerson: toNullable(values.contactPerson),
    email: toNullable(values.email),
    phone: toNullable(values.phone),
    alternatePhone: toNullable(values.alternatePhone),
    website: toNullable(values.website),
    gstin: toNullable(values.gstin.toUpperCase()),
    pan: toNullable(values.pan.toUpperCase()),
    notes: toNullable(values.notes),
    status: values.status,
  };

  if (hasAnyAddressValue(values.billingAddress)) {
    payload.billingAddress = toAddressPayload(values.billingAddress, true);
  } else if (hadAnyAddressValue(existing?.billingAddress)) {
    payload.billingAddress = null;
  }

  if (hasAnyAddressValue(values.shippingAddress)) {
    payload.shippingAddress = toAddressPayload(values.shippingAddress, true);
  } else if (hadAnyAddressValue(existing?.shippingAddress)) {
    payload.shippingAddress = null;
  }

  return payload;
}

const KNOWN_FIELD_PATHS = new Set<keyof CustomerFormValues>([
  "customerName",
  "customerType",
  "displayName",
  "contactPerson",
  "email",
  "phone",
  "alternatePhone",
  "website",
  "gstin",
  "pan",
  "notes",
  "status",
]);

interface CustomerFormProps {
  mode: "create" | "edit";
  initialCustomer?: CustomerDetailDto | null | undefined;
  submitLabel: string;
  isSubmitting: boolean;
  onCancel: () => void;
  onSubmit: (values: CustomerFormValues) => Promise<void>;
}

export function CustomerForm({
  mode,
  initialCustomer,
  submitLabel,
  isSubmitting,
  onCancel,
  onSubmit,
}: CustomerFormProps) {
  const form = useForm<CustomerFormValues>({
    resolver: zodResolver(customerFormSchema),
    defaultValues: getDefaultValues(initialCustomer),
  });

  useEffect(() => {
    if (initialCustomer) {
      form.reset(getDefaultValues(initialCustomer));
    }
  }, [initialCustomer, form]);

  async function handleSubmit(values: CustomerFormValues) {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        for (const detail of error.fieldErrors) {
          const field = detail.path;
          const message = detail.message;
          if (!message) continue;

          if (KNOWN_FIELD_PATHS.has(field as keyof CustomerFormValues)) {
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
      <form onSubmit={form.handleSubmit(handleSubmit)} className="divide-y">
        {form.formState.errors.root?.message && (
          <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {form.formState.errors.root.message}
          </div>
        )}

        <FormSection
          title="Identity"
          description="Legal name, customer classification, and display label used across orders and dispatch."
        >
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
            name="displayName"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Display name</FormLabel>
                <FormControl>
                  <Input placeholder="Apex Aerospace" {...field} />
                </FormControl>
                <FormDescription>Optional short name shown in lists.</FormDescription>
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
          title="Tax registration"
          description="GSTIN and PAN identifiers used on invoices and e-way bills."
        >
          <FormField
            control={form.control}
            name="gstin"
            render={({ field }) => (
              <FormItem>
                <FormLabel>GSTIN</FormLabel>
                <FormControl>
                  <Input
                    placeholder="29AABCA1234F1Z5"
                    maxLength={15}
                    value={field.value}
                    onChange={(event) => field.onChange(event.target.value.toUpperCase())}
                    onBlur={field.onBlur}
                    name={field.name}
                    ref={field.ref}
                  />
                </FormControl>
                <FormDescription>15 characters, unique within your company.</FormDescription>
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
