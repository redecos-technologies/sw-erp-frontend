import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  addDays,
  addMonths,
  endOfMonth,
  endOfWeek,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
  subDays,
  subMonths,
} from "date-fns";
import {
  CalendarPlus,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Moon,
  Plus,
  Power,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";

import { MachineShiftTimeline } from "@/components/machines/machine-shift-timeline";
import { KpiCard, KpiGrid } from "@/components/common/kpi-card";
import { PageHeader, Section } from "@/components/common/page-header";
import { EmptyState, LoadingState, Unauthorized } from "@/components/common/states";
import { StatusBadge } from "@/components/common/status-badge";
import {
  AssignShiftScheduleDialog,
  OverrideDateScheduleDialog,
  ShiftDefinitionDialog,
} from "@/components/shifts/shift-dialogs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useErp, useRoleActivities } from "@/context/erp-context";
import {
  canManageShifts,
  canReadShifts,
  useApplyWeeklyTemplateMutation,
  usePutWeeklyTemplateMutation,
  useShiftDefinitionsQuery,
  useShiftSchedulesQuery,
  useUpdateShiftDefinitionMutation,
  useWeeklyTemplateQuery,
} from "@/hooks/use-shift-queries";
import { cn } from "@/lib/utils";
import type { ShiftDefinitionDto, ShiftScheduleDaySummaryDto } from "@/types/api";

export const Route = createFileRoute("/_erp/shifts/")({
  component: ShiftsPage,
});

type SchedulerViewMode = "day" | "week" | "month" | "custom";

function hexTint(hex: string, alpha = 0.12): string {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return "rgba(100,116,139,0.12)";
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function ShiftsPage() {
  const { role } = useErp();
  const roleActivities = useRoleActivities();
  const canRead = canReadShifts(role);
  const canManage = canManageShifts(role);

  const [viewMode, setViewMode] = useState<SchedulerViewMode>("week");
  const [anchorDate, setAnchorDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [customStartDate, setCustomStartDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [customEndDate, setCustomEndDate] = useState(() =>
    format(addDays(new Date(), 13), "yyyy-MM-dd"),
  );

  const range = useMemo(() => {
    const parsed = parseISO(anchorDate);
    if (viewMode === "day") {
      return { startDate: anchorDate, endDate: anchorDate };
    }
    if (viewMode === "week") {
      const start = startOfWeek(parsed, { weekStartsOn: 1 });
      const end = endOfWeek(parsed, { weekStartsOn: 1 });
      return {
        startDate: format(start, "yyyy-MM-dd"),
        endDate: format(end, "yyyy-MM-dd"),
      };
    }
    if (viewMode === "month") {
      return {
        startDate: format(startOfMonth(parsed), "yyyy-MM-dd"),
        endDate: format(endOfMonth(parsed), "yyyy-MM-dd"),
      };
    }
    const validEnd = customEndDate >= customStartDate ? customEndDate : customStartDate;
    return { startDate: customStartDate, endDate: validEnd };
  }, [viewMode, anchorDate, customStartDate, customEndDate]);

  const definitionsQuery = useShiftDefinitionsQuery();
  const schedulesQuery = useShiftSchedulesQuery(range.startDate, range.endDate);
  const templateQuery = useWeeklyTemplateQuery("DEFAULT");

  const updateDefinition = useUpdateShiftDefinitionMutation();
  const putTemplate = usePutWeeklyTemplateMutation();
  const applyTemplate = useApplyWeeklyTemplateMutation();

  const [shiftDialogOpen, setShiftDialogOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<ShiftDefinitionDto | null>(null);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [overrideTarget, setOverrideTarget] = useState<ShiftScheduleDaySummaryDto | null>(null);

  const [draftTemplate, setDraftTemplate] = useState<Record<number, string[]>>({});
  const [applyStartDate, setApplyStartDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [applyEndDate, setApplyEndDate] = useState(() =>
    format(addDays(new Date(), 29), "yyyy-MM-dd"),
  );
  const [preserveOverrides, setPreserveOverrides] = useState(true);

  useEffect(() => {
    if (!templateQuery.data) return;
    const next: Record<number, string[]> = {};
    for (const day of templateQuery.data) {
      next[day.dayOfWeek] = day.shifts.map((s) => s.shiftDefinitionId);
    }
    setDraftTemplate(next);
  }, [templateQuery.data]);

  if (!canRead) {
    return (
      <Unauthorized message="Shift scheduling and visibility are restricted to Owner and Admin roles." />
    );
  }

  const definitions = definitionsQuery.data ?? [];
  const activeDefinitions = definitions.filter((d) => d.isActive);
  const scheduleDays = schedulesQuery.data?.days ?? [];
  const scheduledDaysCount = scheduleDays.filter((d) => !d.isUnscheduled).length;
  const unscheduledDaysCount = scheduleDays.filter((d) => d.isUnscheduled).length;
  const overrideDaysCount = scheduleDays.filter((d) => d.hasOverride).length;

  function stepAnchor(direction: -1 | 1) {
    const parsed = parseISO(anchorDate);
    if (viewMode === "day") {
      setAnchorDate(
        format(direction === 1 ? addDays(parsed, 1) : subDays(parsed, 1), "yyyy-MM-dd"),
      );
    } else if (viewMode === "week") {
      setAnchorDate(
        format(direction === 1 ? addDays(parsed, 7) : subDays(parsed, 7), "yyyy-MM-dd"),
      );
    } else if (viewMode === "month") {
      setAnchorDate(
        format(direction === 1 ? addMonths(parsed, 1) : subMonths(parsed, 1), "yyyy-MM-dd"),
      );
    }
  }

  function toggleTemplateShift(dayOfWeek: number, shiftId: string) {
    setDraftTemplate((prev) => {
      const current = prev[dayOfWeek] ?? [];
      const exists = current.includes(shiftId);
      return {
        ...prev,
        [dayOfWeek]: exists ? current.filter((id) => id !== shiftId) : [...current, shiftId],
      };
    });
  }

  async function handleSaveTemplate() {
    const days = Array.from({ length: 7 }, (_, dayOfWeek) => ({
      dayOfWeek,
      shiftDefinitionIds: draftTemplate[dayOfWeek] ?? [],
    }));
    try {
      await putTemplate.mutateAsync({ templateName: "DEFAULT", days });
      toast.success("Weekly & weekend shift template saved");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to save template");
    }
  }

  async function handleApplyTemplate() {
    if (!applyStartDate || !applyEndDate || applyEndDate < applyStartDate) {
      toast.error("Provide a valid start and end date range.");
      return;
    }
    try {
      const result = await applyTemplate.mutateAsync({
        templateName: "DEFAULT",
        startDate: applyStartDate,
        endDate: applyEndDate,
        preserveOverrides,
      });
      toast.success(
        `Applied weekly template across ${result.startDate} to ${result.endDate}`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to apply weekly template");
    }
  }

  async function handleToggleActive(shift: ShiftDefinitionDto) {
    try {
      await updateDefinition.mutateAsync({
        shiftId: shift.id,
        body: { isActive: !shift.isActive },
      });
      toast.success(
        `${shift.shiftName} marked ${shift.isActive ? "Inactive" : "Active"}`,
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update shift status");
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Manufacturing"
        title="Shift Management"
        description="Configure shift definitions, weekday/weekend recurring templates, and date overrides."
        actions={
          canManage ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setEditingShift(null);
                  setShiftDialogOpen(true);
                }}
              >
                <Plus className="mr-1.5 size-4" />
                New Shift
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setAssignDialogOpen(true)}
              >
                <CalendarPlus className="mr-1.5 size-4" />
                Schedule Range
              </Button>
            </div>
          ) : (
            <span className="rounded-md border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground">
              Owner read-only visibility
            </span>
          )
        }
      />

      <KpiGrid>
        <KpiCard
          label="Active Shifts"
          value={activeDefinitions.length}
          hint={`${definitions.length} total configured`}
        />
        <KpiCard
          label="Scheduled Days"
          value={scheduledDaysCount}
          hint={`${range.startDate} → ${range.endDate}`}
          tone="success"
        />
        <KpiCard
          label="Unscheduled Days"
          value={unscheduledDaysCount}
          hint="Explicit off days / unscheduled"
        />
        <KpiCard
          label="Date Overrides"
          value={overrideDaysCount}
          hint="Single-date customizations in range"
          tone="teal"
        />
      </KpiGrid>

      <Tabs defaultValue="scheduler" className="space-y-4">
        <TabsList>
          <TabsTrigger value="scheduler">Shift Scheduler</TabsTrigger>
          <TabsTrigger value="templates">Weekly &amp; Weekend Templates</TabsTrigger>
          <TabsTrigger value="definitions">Shift Definitions</TabsTrigger>
        </TabsList>

        <TabsContent value="scheduler" className="space-y-4">
          <Section
            title="Schedule Calendar & Overrides"
            description="Switch between Day, Week, Month, or Custom Range. Dates without assignments show explicitly as Unscheduled."
            actions={
              <div className="flex flex-wrap items-center gap-1.5">
                {(["day", "week", "month", "custom"] as const).map((mode) => (
                  <Button
                    key={mode}
                    type="button"
                    size="sm"
                    variant={viewMode === mode ? "default" : "outline"}
                    className="h-7 px-2.5 text-xs capitalize"
                    onClick={() => setViewMode(mode)}
                  >
                    {mode === "custom" ? "Custom Range" : mode}
                  </Button>
                ))}
              </div>
            }
          >
            <div className="space-y-4 p-4">
              {viewMode !== "custom" ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => stepAnchor(-1)}
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                    <Input
                      type="date"
                      value={anchorDate}
                      onChange={(e) => setAnchorDate(e.target.value)}
                      className="h-8 w-40 text-xs"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="size-8"
                      onClick={() => stepAnchor(1)}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-8 text-xs"
                      onClick={() => setAnchorDate(format(new Date(), "yyyy-MM-dd"))}
                    >
                      Today
                    </Button>
                  </div>
                  <span className="font-mono text-xs text-muted-foreground">
                    Showing {range.startDate} to {range.endDate}
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="custom-start" className="text-xs">
                      Start Date
                    </Label>
                    <Input
                      id="custom-start"
                      type="date"
                      value={customStartDate}
                      onChange={(e) => setCustomStartDate(e.target.value)}
                      className="h-8 w-40 text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="custom-end" className="text-xs">
                      End Date
                    </Label>
                    <Input
                      id="custom-end"
                      type="date"
                      value={customEndDate}
                      onChange={(e) => setCustomEndDate(e.target.value)}
                      className="h-8 w-40 text-xs"
                    />
                  </div>
                </div>
              )}

              {schedulesQuery.isLoading ? (
                <LoadingState rows={4} />
              ) : scheduleDays.length === 0 ? (
                <EmptyState
                  title="No dates in range"
                  description="Select a valid date range to inspect or assign shifts."
                />
              ) : (
                <div
                  className={cn(
                    "grid gap-3",
                    viewMode === "day"
                      ? "grid-cols-1"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7",
                  )}
                >
                  {scheduleDays.map((day) => {
                    const weekdayLabel = format(parseISO(day.date), "EEE, dd MMM");
                    return (
                      <div
                        key={day.date}
                        className={cn(
                          "flex flex-col justify-between rounded-md border p-3 text-xs transition-colors",
                          day.isUnscheduled
                            ? "border-dashed bg-muted/30"
                            : "bg-card",
                          day.isWeekend && "ring-1 ring-amber-500/20",
                        )}
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-1.5">
                            <div>
                              <p className="font-semibold text-foreground">{weekdayLabel}</p>
                              <p className="font-mono text-[11px] text-muted-foreground">
                                {day.date}
                              </p>
                            </div>
                            <div className="flex flex-wrap justify-end gap-1">
                              {day.isWeekend && (
                                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                  Weekend
                                </span>
                              )}
                              {day.hasOverride && <StatusBadge status="OVERRIDE" />}
                            </div>
                          </div>

                          {day.isUnscheduled ? (
                            <div className="rounded border border-dashed bg-muted/50 px-2 py-2.5 text-center text-[11px] text-muted-foreground">
                              Unscheduled — No active shift
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              {day.shifts.map((slot) => (
                                <div
                                  key={slot.id}
                                  className="rounded border px-2 py-1.5"
                                  style={{
                                    backgroundColor: hexTint(slot.colorHex, 0.14),
                                    borderLeftWidth: "3px",
                                    borderLeftColor: slot.colorHex,
                                  }}
                                >
                                  <div className="flex items-center justify-between gap-1 font-medium">
                                    <span className="truncate">{slot.shiftName}</span>
                                    {slot.isOvernight && (
                                      <Moon className="size-3 shrink-0 opacity-75" />
                                    )}
                                  </div>
                                  <div className="font-mono text-[11px] text-muted-foreground">
                                    {slot.startTime} – {slot.endTime}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        {canManage && (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="mt-3 h-7 w-full text-[11px]"
                            onClick={() => setOverrideTarget(day)}
                          >
                            <SlidersHorizontal className="mr-1 size-3" />
                            Override Date
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Section>

          <Section
            title="24-Hour Shift & Machine Timeline Preview"
            description="Inspect shift boundaries, configured colors, overnight midnight carry-over, and unscheduled gaps across shop-floor machines."
          >
            <MachineShiftTimeline activities={roleActivities} initialDate={anchorDate} compact />
          </Section>
        </TabsContent>

        <TabsContent value="templates" className="space-y-4">
          <Section
            title="Weekday & Weekend Recurring Template"
            description="Configure default shifts for Monday–Friday weekdays and Saturday–Sunday weekends, then apply to any week, month, or custom range."
            actions={
              canManage ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={putTemplate.isPending}
                  onClick={() => void handleSaveTemplate()}
                >
                  <Save className="mr-1.5 size-4" />
                  {putTemplate.isPending ? "Saving..." : "Save Template"}
                </Button>
              ) : null
            }
          >
            {templateQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : (
              <div className="space-y-5 p-4">
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                  {(templateQuery.data ?? []).map((day) => {
                    const selectedIds = draftTemplate[day.dayOfWeek] ?? [];
                    return (
                      <div
                        key={day.dayOfWeek}
                        className={cn(
                          "rounded-md border p-3 text-xs",
                          day.isWeekend ? "bg-amber-500/5 border-amber-500/30" : "bg-card",
                        )}
                      >
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-semibold">{day.dayLabel}</span>
                          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                            {day.isWeekend ? "Weekend" : "Weekday"}
                          </span>
                        </div>

                        <div className="space-y-1.5">
                          {activeDefinitions.map((shift) => {
                            const checked = selectedIds.includes(shift.id);
                            return (
                              <label
                                key={shift.id}
                                className={cn(
                                  "flex items-center gap-2 rounded border px-2 py-1.5 transition-colors",
                                  canManage ? "cursor-pointer" : "cursor-default",
                                  checked
                                    ? "border-primary bg-primary/5"
                                    : "border-transparent bg-muted/35",
                                )}
                              >
                                <input
                                  type="checkbox"
                                  className="size-3.5 accent-primary"
                                  disabled={!canManage}
                                  checked={checked}
                                  onChange={() =>
                                    canManage && toggleTemplateShift(day.dayOfWeek, shift.id)
                                  }
                                />
                                <span
                                  className="size-2.5 shrink-0 rounded-full"
                                  style={{ backgroundColor: shift.colorHex }}
                                />
                                <span className="truncate font-medium">{shift.shiftName}</span>
                                <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                                  {shift.startTime}–{shift.endTime}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                        {selectedIds.length === 0 && (
                          <p className="mt-2 text-[11px] text-muted-foreground">
                            Off day (Unscheduled)
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {canManage && (
                  <div className="rounded-md border bg-muted/25 p-4">
                    <h3 className="text-sm font-semibold">Apply Template to Date Range</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Populate recurring shifts into the calendar for a week, month, or custom date window.
                    </p>
                    <div className="mt-3 flex flex-wrap items-end gap-3">
                      <div className="space-y-1">
                        <Label htmlFor="apply-start" className="text-xs">
                          From Date
                        </Label>
                        <Input
                          id="apply-start"
                          type="date"
                          value={applyStartDate}
                          onChange={(e) => setApplyStartDate(e.target.value)}
                          className="h-8 w-40 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="apply-end" className="text-xs">
                          To Date
                        </Label>
                        <Input
                          id="apply-end"
                          type="date"
                          value={applyEndDate}
                          onChange={(e) => setApplyEndDate(e.target.value)}
                          className="h-8 w-40 text-xs"
                        />
                      </div>
                      <label className="flex h-8 cursor-pointer items-center gap-2 rounded-md border bg-card px-3 text-xs">
                        <input
                          type="checkbox"
                          className="size-3.5 accent-primary"
                          checked={preserveOverrides}
                          onChange={(e) => setPreserveOverrides(e.target.checked)}
                        />
                        Keep existing single-date overrides
                      </label>
                      <Button
                        type="button"
                        size="sm"
                        disabled={applyTemplate.isPending}
                        onClick={() => void handleApplyTemplate()}
                      >
                        {applyTemplate.isPending ? "Applying..." : "Apply Template"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Section>
        </TabsContent>

        <TabsContent value="definitions" className="space-y-4">
          <Section
            title="Configured Shift Definitions"
            description="Manage shift names, start/end timings, overnight behavior, and timeline indicator colors."
            actions={
              canManage ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingShift(null);
                    setShiftDialogOpen(true);
                  }}
                >
                  <Plus className="mr-1.5 size-4" />
                  Create Shift
                </Button>
              ) : null
            }
          >
            {definitionsQuery.isLoading ? (
              <LoadingState rows={4} />
            ) : definitions.length === 0 ? (
              <EmptyState
                title="No shifts defined"
                description="Create your first shift definition to start scheduling shop-floor hours."
              />
            ) : (
              <div className="divide-y">
                {definitions.map((shift) => (
                  <div
                    key={shift.id}
                    className="flex flex-wrap items-center justify-between gap-4 p-4 text-sm"
                  >
                    <div className="flex items-start gap-3">
                      <span
                        className="mt-1 size-4 shrink-0 rounded-full ring-1 ring-black/10"
                        style={{ backgroundColor: shift.colorHex }}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{shift.shiftName}</span>
                          <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                            {shift.shiftCode}
                          </span>
                          {shift.isOvernight && (
                            <span className="inline-flex items-center gap-1 rounded bg-purple-500/15 px-1.5 py-0.5 text-[11px] font-medium text-purple-700 dark:text-purple-300">
                              <Moon className="size-3" />
                              Overnight
                            </span>
                          )}
                          <StatusBadge status={shift.isActive ? "ACTIVE" : "INACTIVE"} />
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                          {shift.startTime} – {shift.endTime} ({Math.floor(shift.durationMinutes / 60)}h{" "}
                          {String(shift.durationMinutes % 60).padStart(2, "0")}m) · {shift.colorHex}
                        </p>
                        {shift.description && (
                          <p className="mt-1 text-xs text-muted-foreground">{shift.description}</p>
                        )}
                      </div>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setEditingShift(shift);
                            setShiftDialogOpen(true);
                          }}
                        >
                          <Edit3 className="mr-1.5 size-3.5" />
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          disabled={updateDefinition.isPending}
                          onClick={() => void handleToggleActive(shift)}
                        >
                          <Power className="mr-1.5 size-3.5" />
                          {shift.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Section>
        </TabsContent>
      </Tabs>

      {canManage && (
        <>
          <ShiftDefinitionDialog
            open={shiftDialogOpen}
            onOpenChange={setShiftDialogOpen}
            shift={editingShift}
          />
          <AssignShiftScheduleDialog
            open={assignDialogOpen}
            onOpenChange={setAssignDialogOpen}
            shifts={definitions}
            initialStartDate={range.startDate}
            initialEndDate={range.endDate}
          />
          {overrideTarget && (
            <OverrideDateScheduleDialog
              open={Boolean(overrideTarget)}
              onOpenChange={(nextOpen) => {
                if (!nextOpen) setOverrideTarget(null);
              }}
              date={overrideTarget.date}
              shifts={definitions}
              currentShiftIds={overrideTarget.shifts.map((s) => s.shiftDefinitionId)}
            />
          )}
        </>
      )}
    </div>
  );
}
