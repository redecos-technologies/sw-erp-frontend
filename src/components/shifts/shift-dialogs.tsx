import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Moon, Palette } from "lucide-react";
import { toast } from "sonner";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import {
  useAssignShiftSchedulesMutation,
  useCreateShiftDefinitionMutation,
  useOverrideDateScheduleMutation,
  useUpdateShiftDefinitionMutation,
} from "@/hooks/use-shift-queries";
import { cn } from "@/lib/utils";
import type { ShiftDefinitionDto } from "@/types/api";

const PRESET_COLORS = [
  "#2563EB",
  "#0D9488",
  "#7C3AED",
  "#D97706",
  "#DC2626",
  "#059669",
  "#4F46E5",
  "#DB2777",
];

function computeTimingSummary(startTime: string, endTime: string) {
  const [sh, sm] = startTime.split(":").map(Number);
  const [eh, em] = endTime.split(":").map(Number);
  if (
    sh === undefined ||
    sm === undefined ||
    eh === undefined ||
    em === undefined ||
    Number.isNaN(sh) ||
    Number.isNaN(sm) ||
    Number.isNaN(eh) ||
    Number.isNaN(em)
  ) {
    return null;
  }
  const startMin = sh * 60 + sm;
  const endMin = eh * 60 + em;
  if (startMin === endMin) {
    return { valid: false, isOvernight: false, label: "Start and end times cannot match" };
  }
  const isOvernight = endMin < startMin;
  const durationMinutes = isOvernight ? 1440 - startMin + endMin : endMin - startMin;
  const hours = Math.floor(durationMinutes / 60);
  const mins = durationMinutes % 60;
  return {
    valid: true,
    isOvernight,
    label: `${hours}h ${String(mins).padStart(2, "0")}m${isOvernight ? " (Overnight)" : ""}`,
  };
}

export function ShiftDefinitionDialog({
  open,
  onOpenChange,
  shift,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shift?: ShiftDefinitionDto | null;
}) {
  const isEdit = Boolean(shift);
  const createMutation = useCreateShiftDefinitionMutation();
  const updateMutation = useUpdateShiftDefinitionMutation();

  const [shiftCode, setShiftCode] = useState("");
  const [shiftName, setShiftName] = useState("");
  const [startTime, setStartTime] = useState("06:00");
  const [endTime, setEndTime] = useState("14:00");
  const [colorHex, setColorHex] = useState("#2563EB");
  const [description, setDescription] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    if (shift) {
      setShiftCode(shift.shiftCode);
      setShiftName(shift.shiftName);
      setStartTime(shift.startTime);
      setEndTime(shift.endTime);
      setColorHex(shift.colorHex);
      setDescription(shift.description ?? "");
    } else {
      setShiftCode("");
      setShiftName("");
      setStartTime("06:00");
      setEndTime("14:00");
      setColorHex("#2563EB");
      setDescription("");
    }
  }, [open, shift]);

  const timing = useMemo(() => computeTimingSummary(startTime, endTime), [startTime, endTime]);
  const isPending = createMutation.isPending || updateMutation.isPending;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMsg(null);

    if (!isEdit && shiftCode.trim().length < 2) {
      setErrorMsg("Shift code must be at least 2 characters.");
      return;
    }
    if (shiftName.trim().length < 2) {
      setErrorMsg("Shift name must be at least 2 characters.");
      return;
    }
    if (!timing || !timing.valid) {
      setErrorMsg(timing?.label ?? "Enter valid start and end times.");
      return;
    }

    try {
      if (isEdit && shift) {
        await updateMutation.mutateAsync({
          shiftId: shift.id,
          body: {
            shiftName: shiftName.trim(),
            startTime,
            endTime,
            colorHex: colorHex.toUpperCase(),
            description: description.trim() || null,
          },
        });
        toast.success(
          `Shift "${shiftName.trim()}" updated. Existing scheduled dates keep their saved time snapshot.`,
        );
      } else {
        await createMutation.mutateAsync({
          shiftCode: shiftCode.trim().toUpperCase(),
          shiftName: shiftName.trim(),
          startTime,
          endTime,
          colorHex: colorHex.toUpperCase(),
          description: description.trim() || null,
        });
        toast.success(`Shift "${shiftName.trim()}" created`);
      }
      onOpenChange(false);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Failed to save shift definition");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit Shift Definition" : "Create Shift Definition"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Updating a definition applies to future assignments. Previously scheduled dates preserve their original time snapshot."
              : "Configure shift timings and timeline color. Overnight shifts automatically carry across midnight when end time is earlier than start time."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shift-code">Shift Code *</Label>
              <Input
                id="shift-code"
                value={shiftCode}
                onChange={(e) => setShiftCode(e.target.value.toUpperCase())}
                placeholder="NIGHT"
                maxLength={32}
                disabled={isEdit}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-name">Shift Name *</Label>
              <Input
                id="shift-name"
                value={shiftName}
                onChange={(e) => setShiftName(e.target.value)}
                placeholder="Night Shift"
                maxLength={100}
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="shift-start">Start Time *</Label>
              <Input
                id="shift-start"
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="shift-end">End Time *</Label>
              <Input
                id="shift-end"
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
              />
            </div>
          </div>

          {timing && (
            <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs">
              <span
                className="size-3 rounded-full shrink-0"
                style={{ backgroundColor: colorHex }}
              />
              <span className="font-medium">Duration: {timing.label}</span>
              {timing.isOvernight && (
                <span className="ml-auto inline-flex items-center gap-1 rounded bg-purple-500/15 px-1.5 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300">
                  <Moon className="size-3" />
                  Midnight Crossing
                </span>
              )}
            </div>
          )}

          <div className="space-y-2">
            <Label className="inline-flex items-center gap-1.5">
              <Palette className="size-3.5 text-muted-foreground" />
              Shift Colour *
            </Label>
            <div className="flex flex-wrap items-center gap-2">
              {PRESET_COLORS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Select color ${hex}`}
                  onClick={() => setColorHex(hex)}
                  className={cn(
                    "size-7 rounded-full border-2 transition-transform",
                    colorHex.toUpperCase() === hex
                      ? "scale-110 border-foreground ring-2 ring-ring"
                      : "border-transparent opacity-85 hover:opacity-100",
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <Input
                aria-label="Custom shift color hex"
                type="text"
                value={colorHex}
                onChange={(e) => setColorHex(e.target.value.toUpperCase())}
                maxLength={7}
                className="ml-auto h-8 w-28 font-mono text-xs"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="shift-desc">Description</Label>
            <Textarea
              id="shift-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional production shift notes or handover details..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Saving..." : isEdit ? "Save Shift" : "Create Shift"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ShiftCheckboxList({
  shifts,
  selectedIds,
  onToggle,
}: {
  shifts: ShiftDefinitionDto[];
  selectedIds: string[];
  onToggle: (id: string) => void;
}) {
  const activeShifts = shifts.filter((s) => s.isActive);
  if (activeShifts.length === 0) {
    return (
      <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
        No active shift definitions available. Create or activate a shift first.
      </p>
    );
  }
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {activeShifts.map((shift) => {
        const checked = selectedIds.includes(shift.id);
        return (
          <label
            key={shift.id}
            className={cn(
              "flex cursor-pointer items-center gap-2.5 rounded-md border p-2.5 text-xs transition-colors",
              checked ? "border-primary bg-primary/5" : "hover:bg-muted/40",
            )}
          >
            <input
              type="checkbox"
              className="size-4 accent-primary"
              checked={checked}
              onChange={() => onToggle(shift.id)}
            />
            <span
              className="size-3 shrink-0 rounded-full"
              style={{ backgroundColor: shift.colorHex }}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-medium truncate">
                <span>{shift.shiftName}</span>
                {shift.isOvernight && (
                  <span className="rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                    Overnight
                  </span>
                )}
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">
                {shift.startTime} – {shift.endTime}
              </p>
            </div>
          </label>
        );
      })}
    </div>
  );
}

export function AssignShiftScheduleDialog({
  open,
  onOpenChange,
  shifts,
  initialStartDate,
  initialEndDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  shifts: ShiftDefinitionDto[];
  initialStartDate: string;
  initialEndDate?: string;
}) {
  const assignMutation = useAssignShiftSchedulesMutation();
  const [startDate, setStartDate] = useState(initialStartDate);
  const [endDate, setEndDate] = useState(initialEndDate ?? initialStartDate);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStartDate(initialStartDate);
    setEndDate(initialEndDate ?? initialStartDate);
    setSelectedIds([]);
    setNotes("");
    setErrorMsg(null);
  }, [open, initialStartDate, initialEndDate]);

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErrorMsg(null);
    if (!startDate) {
      setErrorMsg("Start date is required.");
      return;
    }
    if (endDate && endDate < startDate) {
      setErrorMsg("End date cannot be earlier than start date.");
      return;
    }
    if (selectedIds.length === 0) {
      setErrorMsg("Select at least one shift to schedule.");
      return;
    }
    try {
      const result = await assignMutation.mutateAsync({
        startDate,
        endDate: endDate || startDate,
        shiftDefinitionIds: selectedIds,
        notes: notes.trim() || null,
      });
      toast.success(
        `Scheduled ${result.schedules.length} shift slot(s) from ${result.startDate} to ${result.endDate}`,
      );
      onOpenChange(false);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Failed to assign shifts");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Schedule Shifts for Date or Range</DialogTitle>
          <DialogDescription>
            Assign one or more shifts across a single date, week, month, or custom date range. Overlapping shifts are automatically rejected.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
            </Alert>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="assign-start">Start Date *</Label>
              <Input
                id="assign-start"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="assign-end">End Date *</Label>
              <Input
                id="assign-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Select Shifts *</Label>
            <ShiftCheckboxList
              shifts={shifts}
              selectedIds={selectedIds}
              onToggle={toggleId}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="assign-notes">Notes</Label>
            <Input
              id="assign-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional scheduling note..."
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={assignMutation.isPending}>
              {assignMutation.isPending ? "Scheduling..." : "Assign Shifts"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function OverrideDateScheduleDialog({
  open,
  onOpenChange,
  date,
  shifts,
  currentShiftIds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  shifts: ShiftDefinitionDto[];
  currentShiftIds: string[];
}) {
  const overrideMutation = useOverrideDateScheduleMutation();
  const [selectedIds, setSelectedIds] = useState<string[]>(currentShiftIds);
  const [notes, setNotes] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedIds(currentShiftIds);
    setNotes("");
    setErrorMsg(null);
  }, [open, currentShiftIds, date]);

  function toggleId(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  async function submitOverride(ids: string[]) {
    setErrorMsg(null);
    try {
      await overrideMutation.mutateAsync({
        date,
        shiftDefinitionIds: ids,
        notes: notes.trim() || null,
      });
      toast.success(
        ids.length === 0
          ? `${date} marked Unscheduled (off-day override)`
          : `Override saved for ${date}`,
      );
      onOpenChange(false);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Failed to save date override");
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Override Shift Schedule — {date}</DialogTitle>
          <DialogDescription>
            Customize shifts for this date only. Other scheduled dates and your recurring weekly template remain untouched.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {errorMsg && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" />
              <AlertDescription className="text-xs">{errorMsg}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-1.5">
            <Label>Shifts for {date}</Label>
            <ShiftCheckboxList
              shifts={shifts}
              selectedIds={selectedIds}
              onToggle={toggleId}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="override-notes">Override Reason / Notes</Label>
            <Input
              id="override-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Preventive maintenance, extra weekend production..."
            />
          </div>

          <DialogFooter className="flex-wrap gap-2 sm:justify-between">
            <Button
              type="button"
              variant="outline"
              disabled={overrideMutation.isPending}
              onClick={() => void submitOverride([])}
            >
              Clear Date (Mark Unscheduled)
            </Button>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                Cancel
              </Button>
              <Button
                type="button"
                disabled={overrideMutation.isPending}
                onClick={() => void submitOverride(selectedIds)}
              >
                {overrideMutation.isPending ? "Saving..." : "Save Override"}
              </Button>
            </div>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  );
}
