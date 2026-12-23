import { useEffect, useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Search, Trash2, UserPlus } from "lucide-react";
import { z } from "zod";

import { FormSection } from "@/components/common/page-header";
import { CreateCustomerDialog } from "@/components/customers/create-customer-dialog";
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
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import { ApiError } from "@/lib/api-client";
import type {
  CreateWorkOrderRequest,
  CustomerDetailDto,
  CustomerListItemDto,
  UpdateWorkOrderRequest,
  WorkOrderDetailDto,
  WorkOrderPriority,
  WorkOrderUnitOfMeasure,
} from "@/types/api";

export const WORK_ORDER_PRIORITY_OPTIONS: Array<{ value: WorkOrderPriority; label: string }> = [
  { value: "STRICT", label: "Strict" },
  { value: "FLEXIBLE", label: "Flexible" },
  { value: "URGENT", label: "Urgent" },
];

export const WORK_ORDER_UOM_OPTIONS: Array<{ value: WorkOrderUnitOfMeasure; label: string }> = [
  { value: "NOS", label: "NOS (Integer)" },
  { value: "PCS", label: "PCS (Integer)" },
  { value: "SET", label: "SET (Integer)" },
  { value: "KG", label: "KG (Decimal)" },
  { value: "M", label: "M (Decimal)" },
];

const INTEGER_UOMS = new Set<WorkOrderUnitOfMeasure>(["NOS", "PCS", "SET"]);
const QTY_REGEX = /^\d{1,9}(\.\d{1,3})?$/;

function isWorkOrderPriority(value: string): boolean {
  return value === "STRICT" || value === "FLEXIBLE" || value === "URGENT";
}

const initialPartRowSchema = z
  .object({
    partNumber: z.string().trim().min(1, "Part # is required").max(120),
    partName: z.string().trim().max(150),
    drawingNumber: z.string().trim().max(120),
    drawingRevision: z.string().trim().max(40),
    material: z.string().trim().min(1, "Material is required").max(120),
    requiredQuantity: z
      .string()
      .trim()
      .regex(QTY_REGEX, "Positive number with up to 3 decimals")
      .refine((v) => Number(v) > 0, "Quantity must be greater than zero"),
    unitOfMeasure: z.enum(["NOS", "PCS", "SET", "KG", "M"]),
    priority: z.string().refine(isWorkOrderPriority, "Select part priority"),
    dueDate: z.string().trim().min(1, "Part due date is required"),
    technicalNotes: z.string().trim().max(2000),
  })
  .superRefine((val, ctx) => {
    if (INTEGER_UOMS.has(val.unitOfMeasure) && !Number.isInteger(Number(val.requiredQuantity))) {
      ctx.addIssue({
        code: "custom",
        path: ["requiredQuantity"],
        message: `${val.unitOfMeasure} requires an integer quantity`,
      });
    }
  });

const workOrderFormSchema = z
  .object({
    customerId: z.string().min(1, "Customer is required"),
    title: z.string().trim().max(180, "Title must be at most 180 characters"),
    customerPoNumber: z.string().trim().max(100, "PO number must be at most 100 characters"),
    customerPoDate: z.string().trim(),
    orderDate: z.string().trim().min(1, "Order date is required"),
    dueDate: z.string().trim(),
    notes: z.string().trim().max(2000, "Notes must be at most 2000 characters"),
    parts: z.array(initialPartRowSchema),
  })
  .superRefine((values, ctx) => {
    if (values.orderDate && values.dueDate && values.dueDate < values.orderDate) {
      ctx.addIssue({
        code: "custom",
        path: ["dueDate"],
        message: "Order reference due date cannot precede order date",
      });
    }
    values.parts.forEach((part, idx) => {
      if (values.orderDate && part.dueDate && part.dueDate < values.orderDate) {
        ctx.addIssue({
          code: "custom",
          path: ["parts", idx, "dueDate"],
          message: "Part due date cannot precede order date",
        });
      }
    });
  });

export type WorkOrderFormValues = z.infer<typeof workOrderFormSchema>;

function getDefaultValues(
  workOrder: WorkOrderDetailDto | null | undefined,
  defaultOrderDate: string,
): WorkOrderFormValues {
  return {
    customerId: workOrder?.customerId ?? "",
    title: workOrder?.title ?? "",
    customerPoNumber: workOrder?.customerPoNumber ?? "",
    customerPoDate: workOrder?.customerPoDate ?? "",
    orderDate: workOrder?.orderDate ?? defaultOrderDate,
    dueDate: workOrder?.dueDate ?? "",
    notes: workOrder?.notes ?? "",
    parts: [],
  };
}

function nullableTrim(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function buildCreateWorkOrderPayload(values: WorkOrderFormValues): CreateWorkOrderRequest {
  const payload: CreateWorkOrderRequest = {
    customerId: values.customerId,
    orderDate: values.orderDate,
    dueDate: nullableTrim(values.dueDate),
  };
  if (values.title.trim()) payload.title = values.title.trim();
  if (values.customerPoNumber.trim()) payload.customerPoNumber = values.customerPoNumber.trim();
  if (values.customerPoDate.trim()) payload.customerPoDate = values.customerPoDate.trim();
  if (values.notes.trim()) payload.notes = values.notes.trim();
  if (values.parts.length > 0) {
    payload.parts = values.parts.map((p, idx) => ({
      positionNumber: idx + 1,
      partNumber: p.partNumber.trim(),
      material: p.material.trim(),
      requiredQuantity: p.requiredQuantity.trim(),
      unitOfMeasure: p.unitOfMeasure,
      priority: p.priority as WorkOrderPriority,
      dueDate: p.dueDate.trim(),
      ...(p.partName.trim() ? { partName: p.partName.trim() } : {}),
      ...(p.drawingNumber.trim() ? { drawingNumber: p.drawingNumber.trim() } : {}),
      ...(p.drawingRevision.trim() ? { drawingRevision: p.drawingRevision.trim() } : {}),
      ...(p.technicalNotes.trim() ? { technicalNotes: p.technicalNotes.trim() } : {}),
    }));
  }
  return payload;
}

export function buildUpdateWorkOrderPayload(
  values: WorkOrderFormValues,
  releasedMode: boolean,
): UpdateWorkOrderRequest {
  if (releasedMode) {
    return {
      dueDate: nullableTrim(values.dueDate),
      customerPoNumber: nullableTrim(values.customerPoNumber),
      customerPoDate: values.customerPoDate.trim() || null,
      notes: nullableTrim(values.notes),
    };
  }
  return {
    customerId: values.customerId,
    title: nullableTrim(values.title),
    customerPoNumber: nullableTrim(values.customerPoNumber),
    customerPoDate: values.customerPoDate.trim() || null,
    orderDate: values.orderDate,
    dueDate: nullableTrim(values.dueDate),
    notes: nullableTrim(values.notes),
  };
}

const KNOWN_FIELDS = new Set<keyof WorkOrderFormValues>([
  "customerId",
  "title",
  "customerPoNumber",
  "customerPoDate",
  "orderDate",
  "dueDate",
  "notes",
]);

export function WorkOrderForm({
  mode,
  customers,
  initialWorkOrder,
  submitLabel,
  isSubmitting,
  allowCreateCustomer = mode !== "edit-released",
  onCancel,
  onSubmit,
}: {
  mode: "create" | "edit-draft" | "edit-released";
  customers: CustomerListItemDto[];
  initialWorkOrder?: WorkOrderDetailDto | null | undefined;
  submitLabel: string;
  isSubmitting: boolean;
  allowCreateCustomer?: boolean | undefined;
  onCancel: () => void;
  onSubmit: (values: WorkOrderFormValues) => Promise<void>;
}) {
  const { getTodayDateKey } = useDateTimeFormatter();
  const isReleasedEdit = mode === "edit-released";
  const [customerSearch, setCustomerSearch] = useState("");
  const [newlyCreatedCustomers, setNewlyCreatedCustomers] = useState<CustomerListItemDto[]>([]);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);

  const form = useForm<WorkOrderFormValues>({
    resolver: zodResolver(workOrderFormSchema),
    defaultValues: getDefaultValues(initialWorkOrder, getTodayDateKey()),
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "parts",
  });

  const initialWorkOrderId = initialWorkOrder?.id;
  useEffect(() => {
    if (initialWorkOrder) {
      form.reset(getDefaultValues(initialWorkOrder, getTodayDateKey()));
    }
    // Only reset when target work order identity changes so background customer refetches preserve form state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWorkOrderId, form]);

  const mergedCustomers = useMemo(() => {
    const map = new Map<string, CustomerListItemDto>();
    for (const c of newlyCreatedCustomers) {
      map.set(c.id, c);
    }
    for (const c of customers) {
      map.set(c.id, c);
    }
    return Array.from(map.values());
  }, [customers, newlyCreatedCustomers]);

  const filteredCustomers = useMemo(() => {
    const query = customerSearch.trim().toLowerCase();
    if (!query) return mergedCustomers;
    return mergedCustomers.filter(
      (c) =>
        c.customerName.toLowerCase().includes(query) ||
        c.customerCode.toLowerCase().includes(query) ||
        (c.displayName ?? "").toLowerCase().includes(query) ||
        (c.gstin ?? "").toLowerCase().includes(query),
    );
  }, [mergedCustomers, customerSearch]);

  function handleCustomerCreated(created: CustomerDetailDto) {
    const summary: CustomerListItemDto = {
      id: created.id,
      customerCode: created.customerCode,
      customerName: created.customerName,
      displayName: created.displayName,
      customerType: created.customerType,
      contactPerson: created.contactPerson,
      phone: created.phone,
      email: created.email,
      city: created.billingAddress.city,
      state: created.billingAddress.state,
      gstin: created.gstin,
      status: created.status,
      createdAt: created.createdAt,
    };
    setNewlyCreatedCustomers((prev) => [summary, ...prev.filter((item) => item.id !== created.id)]);
    setCustomerSearch("");
    form.setValue("customerId", created.id, { shouldValidate: true, shouldDirty: true });
  }

  async function handleSubmit(values: WorkOrderFormValues) {
    try {
      await onSubmit(values);
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors) {
        for (const detail of error.fieldErrors) {
          if (detail.message && KNOWN_FIELDS.has(detail.path as keyof WorkOrderFormValues)) {
            form.setError(detail.path as keyof WorkOrderFormValues, { message: detail.message });
          }
        }
      }
      if (error instanceof Error) {
        form.setError("root", { message: error.message });
      }
    }
  }

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="divide-y">
        {form.formState.errors.root?.message && (
          <div className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {form.formState.errors.root.message}
          </div>
        )}

        <FormSection
          title="Work order details"
          description={
            isReleasedEdit
              ? "Released orders lock customer, order date, title, and parts. Only optional order reference due date, customer PO, and notes may be updated."
              : "Link an active customer and specify order metadata. Manufacturing priority and target due dates are set individually per part."
          }
        >
          <FormField
            control={form.control}
            name="customerId"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <FormLabel>Customer *</FormLabel>
                  {allowCreateCustomer && !isReleasedEdit && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs"
                      onClick={() => setCreateDialogOpen(true)}
                    >
                      <UserPlus className="mr-1.5 size-3.5" />
                      Create New Customer
                    </Button>
                  )}
                </div>
                {!isReleasedEdit && (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 size-3.5 text-muted-foreground" />
                    <Input
                      type="search"
                      aria-label="Search customers"
                      placeholder="Search active customers by name, code, or GSTIN..."
                      className="h-8 pl-8 text-xs"
                      value={customerSearch}
                      onChange={(event) => setCustomerSearch(event.target.value)}
                    />
                  </div>
                )}
                <Select
                  value={field.value}
                  onValueChange={(value) => {
                    if (value === "__CREATE_NEW__") {
                      setCreateDialogOpen(true);
                      return;
                    }
                    field.onChange(value);
                  }}
                  disabled={isReleasedEdit}
                >
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select active customer" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {allowCreateCustomer && !isReleasedEdit && (
                      <SelectItem value="__CREATE_NEW__" className="font-medium text-primary">
                        + Create New Customer
                      </SelectItem>
                    )}
                    {filteredCustomers.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.customerCode} — {c.customerName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {filteredCustomers.length === 0 && (
                  <FormDescription>
                    No matching customers found. Use Create New Customer to add one without leaving this form.
                  </FormDescription>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="title"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Work order title / summary</FormLabel>
                <FormControl>
                  <Input
                    disabled={isReleasedEdit}
                    placeholder="Hydraulic Manifold Batch #12"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="customerPoNumber"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer PO number</FormLabel>
                <FormControl>
                  <Input placeholder="PO-2026-1042" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="customerPoDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Customer PO date</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="orderDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Order date *</FormLabel>
                <FormControl>
                  <Input type="date" disabled={isReleasedEdit} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="dueDate"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Order reference due date (optional)</FormLabel>
                <FormControl>
                  <Input type="date" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </FormSection>

        {mode === "create" && (
          <FormSection
            title="Initial parts (optional)"
            description="You can attach parts now or add them later while the work order remains DRAFT. Release requires at least one part."
          >
            <div className="space-y-3 sm:col-span-2">
              {fields.map((row, index) => (
                <div key={row.id} className="space-y-3 rounded-md border bg-muted/20 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Position #{index + 1}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:text-destructive"
                      onClick={() => remove(index)}
                    >
                      <Trash2 className="mr-1 size-3.5" />
                      Remove
                    </Button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField
                      control={form.control}
                      name={`parts.${index}.partNumber`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Part # *</FormLabel>
                          <FormControl>
                            <Input placeholder="BRK-101-A" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`parts.${index}.partName`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Part name</FormLabel>
                          <FormControl>
                            <Input placeholder="Mounting Bracket" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`parts.${index}.material`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Material *</FormLabel>
                          <FormControl>
                            <Input placeholder="SS316L / Al 6061-T6" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`parts.${index}.drawingNumber`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Drawing #</FormLabel>
                          <FormControl>
                            <Input placeholder="DRW-101" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`parts.${index}.drawingRevision`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Revision</FormLabel>
                          <FormControl>
                            <Input placeholder="R01" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <FormField
                        control={form.control}
                        name={`parts.${index}.requiredQuantity`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Qty *</FormLabel>
                            <FormControl>
                              <Input placeholder="10" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name={`parts.${index}.unitOfMeasure`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>UOM</FormLabel>
                            <Select value={field.value} onValueChange={field.onChange}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                {WORK_ORDER_UOM_OPTIONS.map((opt) => (
                                  <SelectItem key={opt.value} value={opt.value}>
                                    {opt.value}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    <FormField
                      control={form.control}
                      name={`parts.${index}.priority`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Priority *</FormLabel>
                          <Select value={field.value} onValueChange={field.onChange}>
                            <FormControl>
                              <SelectTrigger>
                                <SelectValue placeholder="Select priority" />
                              </SelectTrigger>
                            </FormControl>
                            <SelectContent>
                              {WORK_ORDER_PRIORITY_OPTIONS.map((opt) => (
                                <SelectItem key={opt.value} value={opt.value}>
                                  {opt.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name={`parts.${index}.dueDate`}
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Part due date *</FormLabel>
                          <FormControl>
                            <Input type="date" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name={`parts.${index}.technicalNotes`}
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Technical notes</FormLabel>
                        <FormControl>
                          <Input placeholder="Heat treatment, anodizing, bore tolerance..." {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  append({
                    partNumber: "",
                    partName: "",
                    drawingNumber: "",
                    drawingRevision: "",
                    material: "",
                    requiredQuantity: "1",
                    unitOfMeasure: "NOS",
                    priority: "",
                    dueDate: "",
                    technicalNotes: "",
                  })
                }
              >
                <Plus className="mr-1.5 size-4" />
                Add part line
              </Button>
            </div>
          </FormSection>
        )}

        <FormSection title="Notes">
          <FormField
            control={form.control}
            name="notes"
            render={({ field }) => (
              <FormItem className="sm:col-span-2">
                <FormLabel>Work order notes</FormLabel>
                <FormDescription>
                  Special packaging, quality, or customer delivery remarks.
                </FormDescription>
                <FormControl>
                  <Textarea rows={3} placeholder="Internal or customer instructions..." {...field} />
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
    {allowCreateCustomer && !isReleasedEdit && (
      <CreateCustomerDialog
        open={createDialogOpen}
        onOpenChange={setCreateDialogOpen}
        onCreated={handleCustomerCreated}
      />
    )}
    </>
  );
}
