import { z } from "zod";
import type {
  CreateCustomerRequest,
  CustomerAddressDto,
  CustomerAddressInput,
  CustomerDetailDto,
  GstCacheDto,
  UpdateCustomerRequest,
} from "@/types/api";

export const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
export const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/;
export const PHONE_REGEX = /^[+0-9()\s-]{5,30}$/;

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

export const customerFormSchema = z.object({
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
export type AddressFormValues = CustomerFormValues["billingAddress"];

export const CUSTOMER_KNOWN_FIELD_PATHS = new Set<keyof CustomerFormValues>([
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

export function getDefaultValues(customer?: CustomerDetailDto | null): CustomerFormValues {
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

export function applyGstCacheToCustomerForm(
  record: GstCacheDto,
  currentValues: CustomerFormValues,
): CustomerFormValues {
  const normalizedGstin = record.gstin.trim().toUpperCase();
  return {
    ...currentValues,
    gstin: normalizedGstin,
    customerName: record.legalName || currentValues.customerName,
    displayName: record.tradeName ?? currentValues.displayName,
    pan: currentValues.pan || normalizedGstin.slice(2, 12),
    billingAddress: {
      ...currentValues.billingAddress,
      addressLine1: record.registeredAddress ?? currentValues.billingAddress.addressLine1,
      city: record.city ?? currentValues.billingAddress.city,
      district: record.district ?? currentValues.billingAddress.district,
      state: record.state ?? currentValues.billingAddress.state,
      stateCode: record.stateCode ?? normalizedGstin.slice(0, 2),
      postalCode: record.pincode ?? currentValues.billingAddress.postalCode,
      country: currentValues.billingAddress.country || "India",
    },
  };
}
