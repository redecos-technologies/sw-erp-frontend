import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDateTimeFormatter } from "@/hooks/use-datetime-format";
import type {
  AdjustToolLifeRequest,
  ConsumeToolLifeRequest,
  CreateToolResharpeningRequest,
  ToolAdjustmentType,
  ToolCondition,
  ToolDetailDto,
  ToolServiceType,
  ToolStatus,
  UpdateToolConditionRequest,
  UpdateToolStatusRequest,
} from "@/types/api";

const HOURS_REGEX = /^\d{1,8}(\.\d{1,2})?$/;
const MONEY_REGEX = /^\d{1,12}(\.\d{1,2})?$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;

  const CONDITION_TARGETS: Record<ToolCondition, ToolCondition[]> = {
    NEW: ["USED", "RESHARPENED", "REFURBISHED", "DAMAGED"],
    USED: ["RESHARPENED", "REFURBISHED", "DAMAGED"],
    RESHARPENED: ["USED", "REFURBISHED", "DAMAGED"],
    REFURBISHED: ["USED", "RESHARPENED", "DAMAGED"],
    DAMAGED: ["RESHARPENED", "REFURBISHED"],
  };

export function UpdateConditionDialog({
  open,
  onOpenChange,
  currentCondition,
  isPending,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentCondition: ToolCondition;
  isPending: boolean;
  onConfirm: (body: UpdateToolConditionRequest) => Promise<void>;
}) {
  const choices = CONDITION_TARGETS[currentCondition];
  const [toolCondition, setToolCondition] = useState<ToolCondition>(choices[0] ?? "USED");
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setToolCondition(CONDITION_TARGETS[currentCondition][0] ?? "USED");
    setRemarks("");
    setError(null);
  }, [open, currentCondition]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
      if (!remarks.trim()) {
        setError("Remarks / reason is required.");
        return;
      }
      setError(null);
      try {
        await onConfirm({
          toolCondition,
          remarks: remarks.trim(),
        });
        onOpenChange(false);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Failed to update condition";
        setError(msg);
        toast.error(msg);
      }
    }

    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update physical condition</DialogTitle>
            <DialogDescription>
              Condition changes are logged in tool history and never alter remaining tool life.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {error}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="tool-cond-select">New condition</Label>
              <Select
                value={toolCondition}
                onValueChange={(v) => setToolCondition(v as ToolCondition)}
              >
                <SelectTrigger id="tool-cond-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {choices.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tool-cond-remarks">Remarks *</Label>
              <Textarea
                id="tool-cond-remarks"
                rows={2}
                placeholder="Edge inspection findings or reason for condition change"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={isPending}>
                {isPending ? "Updating…" : "Update condition"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    );
  }

    const STATUS_TARGETS: Record<ToolStatus, ToolStatus[]> = {
      AVAILABLE: ["UNDER_RESHARPENING", "DAMAGED", "RETIRED", "LOST"],
      IN_USE: ["AVAILABLE", "UNDER_RESHARPENING", "DAMAGED", "LOST"],
      UNDER_RESHARPENING: ["AVAILABLE", "DAMAGED", "RETIRED", "LOST"],
      DAMAGED: ["UNDER_RESHARPENING", "RETIRED", "LOST"],
      RETIRED: [],
      LOST: [],
    };

  export function UpdateToolStatusDialog({
    open,
    onOpenChange,
    currentStatus,
    isPending,
    onConfirm,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    currentStatus: ToolStatus;
    isPending: boolean;
    onConfirm: (body: UpdateToolStatusRequest) => Promise<void>;
  }) {
    const choices = STATUS_TARGETS[currentStatus];
    const [status, setStatus] = useState<ToolStatus>(choices[0] ?? "UNDER_RESHARPENING");
    const [remarks, setRemarks] = useState("");
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
      if (!open) return;
      setStatus(STATUS_TARGETS[currentStatus][0] ?? "UNDER_RESHARPENING");
      setRemarks("");
      setError(null);
    }, [open, currentStatus]);

    async function handleSubmit(event: React.FormEvent) {
      event.preventDefault();
        if (!remarks.trim()) {
          setError("Remarks / reason is required.");
          return;
        }
        setError(null);
        try {
          await onConfirm({
            status,
            remarks: remarks.trim(),
          });
          onOpenChange(false);
        } catch (err) {
          const msg = err instanceof Error ? err.message : "Failed to update status";
          setError(msg);
          toast.error(msg);
        }
      }

      return (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Update tool status</DialogTitle>
              <DialogDescription>
                Transition tool availability. IN_USE is reserved for production allocation; RETIRED and
                LOST are permanent.
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {error}
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="tool-status-select">New status</Label>
                  <Select value={status} onValueChange={(v) => setStatus(v as ToolStatus)}>
                    <SelectTrigger id="tool-status-select">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {choices.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s.replace(/_/g, " ")}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tool-status-remarks">Remarks *</Label>
                <Textarea
                  id="tool-status-remarks"
                  rows={2}
                  placeholder="Sent for external flute regrind"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isPending}>
                  {isPending ? "Updating…" : "Update status"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      );
    }

    export function ConsumeLifeDialog({
      open,
      onOpenChange,
      remainingLifeHours,
      isPending,
      onConfirm,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      remainingLifeHours: string;
      isPending: boolean;
      onConfirm: (body: ConsumeToolLifeRequest) => Promise<void>;
    }) {
      const [actualUsageHours, setActualUsageHours] = useState("");
      const [reference, setReference] = useState("");
      const [remarks, setRemarks] = useState("");
      const [error, setError] = useState<string | null>(null);

      useEffect(() => {
        if (!open) return;
        setActualUsageHours("");
        setReference("");
        setRemarks("");
        setError(null);
      }, [open]);

      async function handleSubmit(event: React.FormEvent) {
        event.preventDefault();
          if (!HOURS_REGEX.test(actualUsageHours.trim()) || Number(actualUsageHours) <= 0) {
            setError("Usage hours must be a positive decimal (e.g. 2.50).");
            return;
          }
            if (!remarks.trim()) {
              setError("Remarks / reason is required.");
              return;
            }
            setError(null);
            try {
              await onConfirm({
                actualUsageHours: actualUsageHours.trim(),
                remarks: remarks.trim(),
                ...(reference.trim() ? { reference: reference.trim() } : {}),
              });
              onOpenChange(false);
            } catch (err) {
              const msg = err instanceof Error ? err.message : "Failed to consume tool life";
              setError(msg);
              toast.error(msg);
            }
          }

          return (
            <Dialog open={open} onOpenChange={onOpenChange}>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle>Record life consumption</DialogTitle>
                  <DialogDescription>
                    Current remaining life: <strong>{remainingLifeHours} h</strong>. Consumption is
                    row-locked and atomic.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                      {error}
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <Label htmlFor="consume-hours">Actual usage hours *</Label>
                    <Input
                      id="consume-hours"
                      placeholder="2.50"
                      value={actualUsageHours}
                      onChange={(e) => setActualUsageHours(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="consume-ref">Reference</Label>
                    <Input
                      id="consume-ref"
                      placeholder="OP-1024 / Trial Cut"
                      value={reference}
                      onChange={(e) => setReference(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="consume-remarks">Remarks *</Label>
                    <Textarea
                      id="consume-remarks"
                      rows={2}
                      placeholder="Roughing pass on VMC-1"
                      value={remarks}
                      onChange={(e) => setRemarks(e.target.value)}
                    />
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={isPending}>
                      {isPending ? "Recording…" : "Record consumption"}
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          );
        }

        export function AdjustLifeDialog({
          open,
          onOpenChange,
          remainingLifeHours,
          isPending,
          onConfirm,
        }: {
          open: boolean;
          onOpenChange: (open: boolean) => void;
          remainingLifeHours: string;
          isPending: boolean;
          onConfirm: (body: AdjustToolLifeRequest) => Promise<void>;
        }) {
          const [adjustmentType, setAdjustmentType] = useState<ToolAdjustmentType>("INCREASE");
          const [adjustmentHours, setAdjustmentHours] = useState("");
          const [remarks, setRemarks] = useState("");
          const [error, setError] = useState<string | null>(null);

          useEffect(() => {
            if (!open) return;
            setAdjustmentType("INCREASE");
            setAdjustmentHours("");
            setRemarks("");
            setError(null);
          }, [open]);

          async function handleSubmit(event: React.FormEvent) {
            event.preventDefault();
            if (!HOURS_REGEX.test(adjustmentHours.trim())) {
              setError("Hours must be a valid non-negative decimal.");
              return;
            }
            if (adjustmentType !== "SET" && Number(adjustmentHours) <= 0) {
              setError("Adjustment hours must be greater than zero.");
              return;
            }
              if (!remarks.trim()) {
                setError("Remarks / reason is required.");
                return;
              }
              setError(null);
              try {
                await onConfirm({
                  adjustmentType,
                  adjustmentHours: adjustmentHours.trim(),
                  remarks: remarks.trim(),
                });
                onOpenChange(false);
              } catch (err) {
                const msg = err instanceof Error ? err.message : "Failed to adjust life";
                setError(msg);
                toast.error(msg);
              }
            }

            return (
              <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="sm:max-w-md">
                  <DialogHeader>
                    <DialogTitle>Adjust remaining life</DialogTitle>
                    <DialogDescription>
                      Current remaining life: <strong>{remainingLifeHours} h</strong>. Appends an immutable
                      adjustment entry to tool history.
                    </DialogDescription>
                  </DialogHeader>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                      <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                        {error}
                      </div>
                    )}
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="adj-type">Adjustment type</Label>
                        <Select
                          value={adjustmentType}
                          onValueChange={(v) => setAdjustmentType(v as ToolAdjustmentType)}
                        >
                          <SelectTrigger id="adj-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="INCREASE">Increase (+)</SelectItem>
                            <SelectItem value="DECREASE">Decrease (−)</SelectItem>
                            <SelectItem value="SET">Set exact value</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="adj-hours">Hours *</Label>
                        <Input
                          id="adj-hours"
                          placeholder="10.00"
                          value={adjustmentHours}
                          onChange={(e) => setAdjustmentHours(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="adj-remarks">Remarks *</Label>
                      <Textarea
                        id="adj-remarks"
                        rows={2}
                        placeholder="Recalculated remaining life after optical edge inspection"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isPending}>
                        {isPending ? "Adjusting…" : "Apply adjustment"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            );
          }

          export function ResharpeningDialog({
            open,
            onOpenChange,
            tool,
            isPending,
            onConfirm,
          }: {
            open: boolean;
            onOpenChange: (open: boolean) => void;
            tool: ToolDetailDto;
            isPending: boolean;
            onConfirm: (body: CreateToolResharpeningRequest) => Promise<void>;
          }) {
            const { getTodayDateKey } = useDateTimeFormatter();
            const [serviceType, setServiceType] = useState<ToolServiceType>("RESHARPENING");
            const [serviceDate, setServiceDate] = useState(() => getTodayDateKey());
            const [serviceProvider, setServiceProvider] = useState("");
            const [cost, setCost] = useState("");
            const [currencyCode, setCurrencyCode] = useState("");
            const [lifeRestoredHours, setLifeRestoredHours] = useState("");
            const [markAvailable, setMarkAvailable] = useState(
              tool.status === "UNDER_RESHARPENING" || tool.status === "DAMAGED",
            );
            const [remarks, setRemarks] = useState("");
            const [error, setError] = useState<string | null>(null);

            useEffect(() => {
              if (!open) return;
              setServiceType("RESHARPENING");
              setServiceDate(getTodayDateKey());
              setServiceProvider("");
              setCost("");
              setCurrencyCode("");
              setLifeRestoredHours("");
              setMarkAvailable(tool.status === "UNDER_RESHARPENING" || tool.status === "DAMAGED");
              setRemarks("");
              setError(null);
          }, [open, tool]);

          async function handleSubmit(event: React.FormEvent) {
            event.preventDefault();
            if (!serviceDate) {
              setError("Service date is required.");
              return;
            }
              if (!remarks.trim()) {
                setError("Remarks / reason is required.");
                return;
              }
              if (lifeRestoredHours.trim()) {
                if (!HOURS_REGEX.test(lifeRestoredHours.trim()) || Number(lifeRestoredHours) <= 0) {
                  setError("Life restored hours must be positive.");
                  return;
                }
              }
              if (cost.trim() && !MONEY_REGEX.test(cost.trim())) {
                setError("Cost must be a valid non-negative decimal.");
                return;
              }
              if (currencyCode.trim() && !CURRENCY_REGEX.test(currencyCode.trim().toUpperCase())) {
                setError("Currency code must be a 3-letter ISO code.");
                return;
              }

              setError(null);
              try {
                await onConfirm({
                  serviceType,
                  serviceDate,
                  remarks: remarks.trim(),
                  markAvailable,
                  ...(serviceProvider.trim() ? { serviceProvider: serviceProvider.trim() } : {}),
                  ...(cost.trim() ? { cost: cost.trim() } : {}),
                  ...(currencyCode.trim() ? { currencyCode: currencyCode.trim().toUpperCase() } : {}),
                  ...(lifeRestoredHours.trim() ? { lifeRestoredHours: lifeRestoredHours.trim() } : {}),
                });
                onOpenChange(false);
              } catch (err) {
                const msg = err instanceof Error ? err.message : "Failed to log resharpening";
                setError(msg);
                toast.error(msg);
              }
            }

            return (
              <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
                  <DialogHeader>
                    <DialogTitle>Record resharpening / refurbishment</DialogTitle>
                    <DialogDescription>
                      Preserves previous usage logs, updates condition to{" "}
                      {serviceType === "REFURBISHMENT" ? "REFURBISHED" : "RESHARPENED"}, and additively
                      restores hours when specified.
                    </DialogDescription>
                  </DialogHeader>

                  <form onSubmit={handleSubmit} className="space-y-4">
                    {error && (
                      <div className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                        {error}
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor="resharp-type">Service type</Label>
                        <Select
                          value={serviceType}
                          onValueChange={(v) => setServiceType(v as ToolServiceType)}
                        >
                          <SelectTrigger id="resharp-type">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="RESHARPENING">Resharpening</SelectItem>
                            <SelectItem value="REFURBISHMENT">Refurbishment</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="resharp-date">Service date *</Label>
                        <Input
                          id="resharp-date"
                          type="date"
                          value={serviceDate}
                          onChange={(e) => setServiceDate(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5 sm:col-span-2">
                        <Label htmlFor="resharp-provider">Service provider</Label>
                        <Input
                          id="resharp-provider"
                          placeholder="Internal Tool Room / External Grinding Vendor"
                          value={serviceProvider}
                          onChange={(e) => setServiceProvider(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="resharp-cost">Cost</Label>
                        <Input
                          id="resharp-cost"
                          placeholder="500.00"
                          value={cost}
                          onChange={(e) => setCost(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label htmlFor="resharp-curr">Currency</Label>
                        <Input
                          id="resharp-curr"
                          maxLength={3}
                          placeholder="INR"
                          value={currencyCode}
                          onChange={(e) => setCurrencyCode(e.target.value.toUpperCase())}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="resharp-life">
                        Life restored (hours) — current: {tool.remainingLifeHours} h
                      </Label>
                      <Input
                        id="resharp-life"
                        placeholder="Optional hours added (e.g. 50.00)"
                        value={lifeRestoredHours}
                        onChange={(e) => setLifeRestoredHours(e.target.value)}
                      />
                    </div>

                      {(tool.status === "UNDER_RESHARPENING" || tool.status === "DAMAGED") && (
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="resharp-avail"
                            checked={markAvailable}
                            onCheckedChange={(checked) => setMarkAvailable(Boolean(checked))}
                          />
                          <Label htmlFor="resharp-avail" className="cursor-pointer text-sm">
                            Mark tool status as AVAILABLE after completion
                          </Label>
                        </div>
                      )}

                    <div className="space-y-1.5">
                      <Label htmlFor="resharp-remarks">Remarks *</Label>
                      <Textarea
                        id="resharp-remarks"
                        rows={2}
                        placeholder="Flute regrind and coating restored"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                      />
                    </div>

                    <DialogFooter>
                      <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                        Cancel
                      </Button>
                      <Button type="submit" disabled={isPending}>
                        {isPending ? "Saving…" : "Save resharpening"}
                      </Button>
                    </DialogFooter>
                  </form>
                </DialogContent>
              </Dialog>
            );
          }
