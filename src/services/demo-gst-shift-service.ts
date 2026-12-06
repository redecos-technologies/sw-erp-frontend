import { DEMO_CUSTOMERS } from "@/data/customers";
import {
  buildInitialDemoSchedules,
  buildInitialDemoTemplateSlots,
  DEMO_GST_CACHE,
  DEMO_SHIFT_DEFINITIONS,
} from "@/data/gst-shifts";
import type {
  ApplyWeeklyTemplateRequest,
  AssignShiftScheduleRequest,
  CreateCustomerRequest,
  CreateShiftDefinitionRequest,
  CustomerDetailDto,
  GstCacheDto,
  GstLookupResponseDto,
  OverrideDateScheduleRequest,
  PutWeeklyTemplateRequest,
  ShiftDefinitionDto,
  ShiftScheduleDaySummaryDto,
  ShiftScheduleDto,
  ShiftScheduleRangeResult,
  ShiftTimelineLegendItemDto,
  ShiftTimelineResponseDto,
  ShiftTimelineSegmentDto,
  ShiftWeeklyTemplateDayDto,
  ShiftWeeklyTemplateSlotDto,
  UpdateShiftDefinitionRequest,
} from "@/types/api";

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const DAY_LABELS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;

function timeToMinutes(time: string): number {
  const [h = 0, m = 0] = time.split(":").map(Number);
  return h * 60 + m;
}

function minutesToTime(minutes: number): string {
  const clamped = Math.max(0, Math.min(1440, minutes));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

function computeTiming(startTime: string, endTime: string) {
  const s = timeToMinutes(startTime);
  const e = timeToMinutes(endTime);
  const isOvernight = e < s;
  const durationMinutes = isOvernight ? 1440 - s + e : e - s;
  return { isOvernight, durationMinutes };
}

function addDaysIso(dateStr: string, offsetDays: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

function dayEpochMinutes(dateStr: string): number {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 60000);
}

function enumerateDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate && dates.length <= 93) {
    dates.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return dates;
}

interface Interval {
  label: string;
  absStart: number;
  absEnd: number;
}

function intervalsOverlap(a: Interval, b: Interval): boolean {
  return a.absStart < b.absEnd && b.absStart < a.absEnd;
}

function makeInterval(dateStr: string, shiftName: string, startTime: string, durationMinutes: number): Interval {
  const absStart = dayEpochMinutes(dateStr) + timeToMinutes(startTime);
  return {
    label: `${shiftName} (${dateStr} ${startTime})`,
    absStart,
    absEnd: absStart + durationMinutes,
  };
}

function assertNoDemoIntervalConflicts(candidates: Interval[], existing: Interval[]): void {
  for (let i = 0; i < candidates.length; i += 1) {
    const a = candidates[i]!;
    for (let j = i + 1; j < candidates.length; j += 1) {
      const b = candidates[j]!;
      if (intervalsOverlap(a, b)) {
        throw new Error(`Overlapping shift timing: ${a.label} overlaps with ${b.label}.`);
      }
    }
    for (const ex of existing) {
      if (intervalsOverlap(a, ex)) {
        throw new Error(`Shift conflict: ${a.label} overlaps with existing ${ex.label}.`);
      }
    }
  }
}

interface DemoGstShiftState {
  customers: CustomerDetailDto[];
  gstCache: GstCacheDto[];
  shiftDefinitions: ShiftDefinitionDto[];
  templateSlots: ShiftWeeklyTemplateSlotDto[];
  schedules: ShiftScheduleDto[];
  unscheduledOverrides: Set<string>;
  nextCustomerSeq: number;
  nextShiftSeq: number;
  nextScheduleSeq: number;
}

function localDateIso(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function createInitialState(baseDate = localDateIso()): DemoGstShiftState {
  return {
    customers: structuredClone(DEMO_CUSTOMERS),
    gstCache: structuredClone(DEMO_GST_CACHE),
    shiftDefinitions: structuredClone(DEMO_SHIFT_DEFINITIONS),
    templateSlots: buildInitialDemoTemplateSlots(),
    schedules: buildInitialDemoSchedules(baseDate),
    unscheduledOverrides: new Set<string>(),
    nextCustomerSeq: 5,
    nextShiftSeq: 5,
    nextScheduleSeq: 500,
  };
}

let state = createInitialState();

export function resetDemoGstShiftStore(baseDate?: string): void {
  state = createInitialState(baseDate);
}

export function getDemoCustomersSnapshot(): CustomerDetailDto[] {
  return state.customers;
}

export async function lookupDemoGstin(rawGstin: string): Promise<GstLookupResponseDto> {
  const normalizedGstin = rawGstin.trim().replace(/\s+/g, "").toUpperCase();
  if (!GSTIN_REGEX.test(normalizedGstin)) {
    throw new Error("Invalid Indian GSTIN format (expected 15-character GSTIN, e.g. 29AABCA1234F1Z5).");
  }

  const found = state.gstCache.find((g) => g.gstin === normalizedGstin) ?? null;
  if (found) {
    return {
      found: true,
      normalizedGstin,
      message: "Cached GSTIN information found.",
      record: { ...found },
    };
  }
  return {
    found: false,
    normalizedGstin,
    message: "No cached GST information found. Enter customer details manually to cache on save.",
    record: null,
  };
}

export async function createDemoCustomer(body: CreateCustomerRequest): Promise<CustomerDetailDto> {
  const normalizedGstin = body.gstin
    ? body.gstin.trim().replace(/\s+/g, "").toUpperCase()
    : null;
  if (
    normalizedGstin &&
    state.customers.some((c) => c.status === "ACTIVE" && c.gstin === normalizedGstin)
  ) {
    throw new Error("A customer with this GSTIN already exists in your company.");
  }

  const seq = state.nextCustomerSeq++;
  const now = new Date().toISOString();
  const created: CustomerDetailDto = {
    id: `demo-cust-${seq}`,
    companyId: "demo-company",
    customerCode: `CUST-${String(seq).padStart(6, "0")}`,
    customerName: body.customerName.trim(),
    customerType: body.customerType ?? "COMPANY",
    displayName: body.displayName ?? null,
    contactPerson: body.contactPerson ?? null,
    email: body.email ?? null,
    phone: body.phone ?? null,
    alternatePhone: body.alternatePhone ?? null,
    website: body.website ?? null,
    gstin: normalizedGstin,
    pan: body.pan ?? null,
    billingAddress: {
      addressLine1: body.billingAddress?.addressLine1 ?? null,
      addressLine2: body.billingAddress?.addressLine2 ?? null,
      city: body.billingAddress?.city ?? null,
      district: body.billingAddress?.district ?? null,
      state: body.billingAddress?.state ?? null,
      stateCode: body.billingAddress?.stateCode ?? null,
      postalCode: body.billingAddress?.postalCode ?? null,
      country: body.billingAddress?.country ?? null,
    },
    shippingAddress: {
      addressLine1: body.shippingAddress?.addressLine1 ?? null,
      addressLine2: body.shippingAddress?.addressLine2 ?? null,
      city: body.shippingAddress?.city ?? null,
      district: body.shippingAddress?.district ?? null,
      state: body.shippingAddress?.state ?? null,
      stateCode: body.shippingAddress?.stateCode ?? null,
      postalCode: body.shippingAddress?.postalCode ?? null,
      country: body.shippingAddress?.country ?? null,
    },
    notes: body.notes ?? null,
    status: "ACTIVE",
    archivedAt: null,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: now,
    updatedAt: now,
  };
  state.customers.unshift(created);

  if (normalizedGstin) {
    const existingCache = state.gstCache.find((g) => g.gstin === normalizedGstin);
    const addr = [created.billingAddress.addressLine1, created.billingAddress.addressLine2]
      .filter(Boolean)
      .join(", ") || null;
    if (!existingCache) {
      state.gstCache.push({
        id: `gst-demo-${seq}`,
        companyId: "demo-company",
        gstin: normalizedGstin,
        legalName: created.customerName,
        tradeName: created.displayName,
        registeredAddress: addr,
        city: created.billingAddress.city,
        district: created.billingAddress.district,
        state: created.billingAddress.state,
        stateCode: created.billingAddress.stateCode ?? normalizedGstin.slice(0, 2),
        pincode: created.billingAddress.postalCode,
        registrationStatus: null,
        source: "MANUAL",
        verificationStatus: "UNVERIFIED",
        lastVerifiedAt: null,
        createdAt: now,
        updatedAt: now,
      });
    } else if (existingCache.verificationStatus === "UNVERIFIED") {
      existingCache.legalName = created.customerName;
      if (created.displayName) existingCache.tradeName = created.displayName;
      if (addr) existingCache.registeredAddress = addr;
      if (created.billingAddress.city) existingCache.city = created.billingAddress.city;
      if (created.billingAddress.district) existingCache.district = created.billingAddress.district;
      if (created.billingAddress.state) existingCache.state = created.billingAddress.state;
      if (created.billingAddress.stateCode) existingCache.stateCode = created.billingAddress.stateCode;
      if (created.billingAddress.postalCode) existingCache.pincode = created.billingAddress.postalCode;
      existingCache.updatedAt = now;
    }
  }

  return { ...created };
}

export async function listDemoShiftDefinitions(query?: {
  activeOnly?: boolean | undefined;
  search?: string | undefined;
}): Promise<ShiftDefinitionDto[]> {
  const search = query?.search?.trim().toLowerCase() ?? "";
  return state.shiftDefinitions
    .filter((s) => {
      if (query?.activeOnly && !s.isActive) return false;
      if (search && !`${s.shiftCode} ${s.shiftName}`.toLowerCase().includes(search)) return false;
      return true;
    })
    .map((s) => ({ ...s }));
}

export async function createDemoShiftDefinition(
  body: CreateShiftDefinitionRequest,
): Promise<ShiftDefinitionDto> {
  const code = body.shiftCode.trim().toUpperCase();
  if (state.shiftDefinitions.some((s) => s.shiftCode === code)) {
    throw new Error(`Shift code "${code}" already exists.`);
  }
  if (body.startTime === body.endTime) {
    throw new Error("End time must differ from start time.");
  }
  const timing = computeTiming(body.startTime, body.endTime);
  const seq = state.nextShiftSeq++;
  const now = new Date().toISOString();

  const created: ShiftDefinitionDto = {
    id: `shift-demo-${seq}`,
    companyId: "demo-company",
    shiftCode: code,
    shiftName: body.shiftName.trim(),
    startTime: body.startTime,
    endTime: body.endTime,
    isOvernight: timing.isOvernight,
    durationMinutes: timing.durationMinutes,
    colorHex: body.colorHex ?? "#2563EB",
    description: body.description?.trim() || null,
    isActive: true,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: now,
    updatedAt: now,
  };
  state.shiftDefinitions.push(created);
  return { ...created };
}

export async function updateDemoShiftDefinition(
  shiftId: string,
  body: UpdateShiftDefinitionRequest,
): Promise<ShiftDefinitionDto> {
  const idx = state.shiftDefinitions.findIndex((s) => s.id === shiftId);
  if (idx === -1) throw new Error("Shift definition not found.");
  const current = state.shiftDefinitions[idx]!;
  const startTime = body.startTime ?? current.startTime;
  const endTime = body.endTime ?? current.endTime;
  if (startTime === endTime) throw new Error("End time must differ from start time.");
  const timing = computeTiming(startTime, endTime);

  const updated: ShiftDefinitionDto = {
    ...current,
    shiftName: body.shiftName?.trim() ?? current.shiftName,
    startTime,
    endTime,
    isOvernight: timing.isOvernight,
    durationMinutes: timing.durationMinutes,
    colorHex: body.colorHex ?? current.colorHex,
    description: body.description !== undefined ? body.description : current.description,
    isActive: body.isActive ?? current.isActive,
    updatedAt: new Date().toISOString(),
  };
  state.shiftDefinitions[idx] = updated;
  return { ...updated };
}

export async function getDemoWeeklyTemplate(): Promise<ShiftWeeklyTemplateDayDto[]> {
  return Array.from({ length: 7 }, (_, dow) => {
    const shifts = state.templateSlots
      .filter((s) => s.dayOfWeek === dow)
      .sort((a, b) => a.startTime.localeCompare(b.startTime));
    return {
      dayOfWeek: dow,
      dayLabel: DAY_LABELS[dow] ?? "Day",
      isWeekend: dow === 0 || dow === 6,
      isWorkingDay: shifts.length > 0,
      shifts: shifts.map((s) => ({ ...s })),
    };
  });
}

export async function putDemoWeeklyTemplate(
  body: PutWeeklyTemplateRequest,
): Promise<ShiftWeeklyTemplateDayDto[]> {
  const dayMap = new Map<number, string[]>();
  for (let dow = 0; dow <= 6; dow += 1) {
    dayMap.set(
      dow,
      state.templateSlots.filter((s) => s.dayOfWeek === dow).map((s) => s.shiftDefinitionId),
    );
  }
  for (const d of body.days) {
    dayMap.set(d.dayOfWeek, Array.from(new Set(d.shiftDefinitionIds)));
  }

  const projected: Interval[] = [];
  const baseSun = "2026-11-29";
  for (let offset = 0; offset < 14; offset += 1) {
    const dow = offset % 7;
    const dateStr = addDaysIso(baseSun, offset);
    for (const sid of dayMap.get(dow) ?? []) {
      const def = state.shiftDefinitions.find((s) => s.id === sid);
      if (!def || !def.isActive) throw new Error("Cannot template an inactive or missing shift.");
      projected.push(makeInterval(dateStr, `${DAY_LABELS[dow]} ${def.shiftName}`, def.startTime, def.durationMinutes));
    }
  }
  assertNoDemoIntervalConflicts(projected, []);

  const updatedDays = new Set(body.days.map((d) => d.dayOfWeek));
  state.templateSlots = state.templateSlots.filter((s) => !updatedDays.has(s.dayOfWeek));
  let seq = 1000;
  for (const dayInput of body.days) {
    for (const sid of dayInput.shiftDefinitionIds) {
      const def = state.shiftDefinitions.find((s) => s.id === sid)!;
      state.templateSlots.push({
        id: `tpl-slot-${seq++}`,
        companyId: "demo-company",
        templateName: body.templateName ?? "DEFAULT",
        dayOfWeek: dayInput.dayOfWeek,
        shiftDefinitionId: def.id,
        shiftCode: def.shiftCode,
        shiftName: def.shiftName,
        startTime: def.startTime,
        endTime: def.endTime,
        isOvernight: def.isOvernight,
        durationMinutes: def.durationMinutes,
        colorHex: def.colorHex,
        isWorkingDay: true,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  return getDemoWeeklyTemplate();
}

export async function applyDemoWeeklyTemplate(
  body: ApplyWeeklyTemplateRequest,
): Promise<ShiftScheduleRangeResult> {
  const dates = enumerateDates(body.startDate, body.endDate);
  const overridden = new Set([
    ...state.schedules
      .filter((s) => s.status === "SCHEDULED" && s.isOverride)
      .map((s) => s.scheduleDate),
    ...state.unscheduledOverrides,
  ]);
  const preserve = body.preserveOverrides ?? true;
  const replaceSet = new Set(dates.filter((d) => !(preserve && overridden.has(d))));

  const surviving = state.schedules
    .filter((s) => s.status === "SCHEDULED" && !replaceSet.has(s.scheduleDate))
    .map((s) => makeInterval(s.scheduleDate, s.shiftName, s.startTime, s.durationMinutes));

  const newEntries: ShiftScheduleDto[] = [];
  const candidates: Interval[] = [];
  const now = new Date().toISOString();

  for (const dateStr of replaceSet) {
    const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const daySlots = state.templateSlots.filter((s) => s.dayOfWeek === dow);
    for (const slot of daySlots) {
      const def = state.shiftDefinitions.find((x) => x.id === slot.shiftDefinitionId);
      if (!def || !def.isActive) continue;
      candidates.push(makeInterval(dateStr, def.shiftName, def.startTime, def.durationMinutes));
      newEntries.push({
        id: `sched-demo-${state.nextScheduleSeq++}`,
        companyId: "demo-company",
        scheduleDate: dateStr,
        shiftDefinitionId: def.id,
        shiftCode: def.shiftCode,
        shiftName: def.shiftName,
        startTime: def.startTime,
        endTime: def.endTime,
        isOvernight: def.isOvernight,
        durationMinutes: def.durationMinutes,
        colorHex: def.colorHex,
        sourceType: "WEEKLY_TEMPLATE",
        isOverride: false,
        status: "SCHEDULED",
        notes: "Applied from weekly template",
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  assertNoDemoIntervalConflicts(candidates, surviving);
  for (const d of replaceSet) {
    state.unscheduledOverrides.delete(d);
  }
  state.schedules = state.schedules.filter((s) => !replaceSet.has(s.scheduleDate));
  state.schedules.push(...newEntries);
  return listDemoShiftSchedules(body.startDate, body.endDate);
}

export async function assignDemoShiftSchedules(
  body: AssignShiftScheduleRequest,
): Promise<ShiftScheduleRangeResult> {
  const endDate = body.endDate ?? body.startDate;
  const dates = enumerateDates(body.startDate, endDate);
  const defs = body.shiftDefinitionIds.map((id) => {
    const d = state.shiftDefinitions.find((x) => x.id === id);
    if (!d || !d.isActive) throw new Error("Shift definition missing or inactive.");
    return d;
  });

  const surviving = state.schedules
    .filter((s) => s.status === "SCHEDULED")
    .map((s) => makeInterval(s.scheduleDate, s.shiftName, s.startTime, s.durationMinutes));
  const candidates: Interval[] = [];
  const entries: ShiftScheduleDto[] = [];
  const now = new Date().toISOString();

  for (const dateStr of dates) {
    for (const def of defs) {
      candidates.push(makeInterval(dateStr, def.shiftName, def.startTime, def.durationMinutes));
      entries.push({
        id: `sched-demo-${state.nextScheduleSeq++}`,
        companyId: "demo-company",
        scheduleDate: dateStr,
        shiftDefinitionId: def.id,
        shiftCode: def.shiftCode,
        shiftName: def.shiftName,
        startTime: def.startTime,
        endTime: def.endTime,
        isOvernight: def.isOvernight,
        durationMinutes: def.durationMinutes,
        colorHex: def.colorHex,
        sourceType: "MANUAL",
        isOverride: false,
        status: "SCHEDULED",
        notes: body.notes ?? null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  assertNoDemoIntervalConflicts(candidates, surviving);
  for (const d of dates) {
    state.unscheduledOverrides.delete(d);
  }
  state.schedules.push(...entries);
  return listDemoShiftSchedules(body.startDate, endDate);
}

export async function overrideDemoDateSchedule(
  body: OverrideDateScheduleRequest,
): Promise<ShiftScheduleDaySummaryDto> {
  const defs = body.shiftDefinitionIds.map((id) => {
    const d = state.shiftDefinitions.find((x) => x.id === id);
    if (!d || !d.isActive) throw new Error("Shift definition missing or inactive.");
    return d;
  });

  const survivingAdjacent = state.schedules
    .filter((s) => s.status === "SCHEDULED" && s.scheduleDate !== body.date)
    .map((s) => makeInterval(s.scheduleDate, s.shiftName, s.startTime, s.durationMinutes));

  const candidates = defs.map((d) => makeInterval(body.date, d.shiftName, d.startTime, d.durationMinutes));
  assertNoDemoIntervalConflicts(candidates, survivingAdjacent);

  const now = new Date().toISOString();
  state.schedules = state.schedules.filter((s) => s.scheduleDate !== body.date);
  if (defs.length === 0) {
    state.unscheduledOverrides.add(body.date);
  } else {
    state.unscheduledOverrides.delete(body.date);
  }
  for (const def of defs) {
    state.schedules.push({
      id: `sched-demo-${state.nextScheduleSeq++}`,
      companyId: "demo-company",
      scheduleDate: body.date,
      shiftDefinitionId: def.id,
      shiftCode: def.shiftCode,
      shiftName: def.shiftName,
      startTime: def.startTime,
      endTime: def.endTime,
      isOvernight: def.isOvernight,
      durationMinutes: def.durationMinutes,
      colorHex: def.colorHex,
      sourceType: "OVERRIDE",
      isOverride: true,
      status: "SCHEDULED",
      notes: body.notes ?? null,
      createdAt: now,
      updatedAt: now,
    });
  }

  const res = await listDemoShiftSchedules(body.date, body.date);
  return res.days[0]!;
}

export async function listDemoShiftSchedules(
  startDate: string,
  endDate: string,
): Promise<ShiftScheduleRangeResult> {
  const dates = enumerateDates(startDate, endDate);
  const matching = state.schedules
    .filter((s) => s.status === "SCHEDULED" && s.scheduleDate >= startDate && s.scheduleDate <= endDate)
    .sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate) || a.startTime.localeCompare(b.startTime));

  const days: ShiftScheduleDaySummaryDto[] = dates.map((dateStr) => {
    const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const shifts = matching.filter((s) => s.scheduleDate === dateStr);
    return {
      date: dateStr,
      dayOfWeek: dow,
      isWeekend: dow === 0 || dow === 6,
      hasOverride: shifts.some((s) => s.isOverride) || state.unscheduledOverrides.has(dateStr),
      isUnscheduled: shifts.length === 0,
      shifts,
    };
  });

  return { startDate, endDate, days, schedules: matching };
}

export async function getDemoShiftTimeline(date: string): Promise<ShiftTimelineResponseDto> {
  const prevDate = addDaysIso(date, -1);
  const relevant = state.schedules.filter(
    (s) => s.status === "SCHEDULED" && (s.scheduleDate === prevDate || s.scheduleDate === date),
  );

  const activeSegments: ShiftTimelineSegmentDto[] = [];
  const legendMap = new Map<string, ShiftTimelineLegendItemDto>();

  const registerLegend = (s: ShiftScheduleDto) => {
    if (!legendMap.has(s.shiftDefinitionId)) {
      legendMap.set(s.shiftDefinitionId, {
        shiftDefinitionId: s.shiftDefinitionId,
        shiftCode: s.shiftCode,
        shiftName: s.shiftName,
        startTime: s.startTime,
        endTime: s.endTime,
        isOvernight: s.isOvernight,
        colorHex: s.colorHex,
      });
    }
  };

  for (const s of relevant) {
    if (s.scheduleDate === prevDate && s.isOvernight) {
      const endMin = timeToMinutes(s.endTime);
      if (endMin > 0) {
        registerLegend(s);
        activeSegments.push({
          id: `${s.id}-carry`,
          shiftDefinitionId: s.shiftDefinitionId,
          shiftCode: s.shiftCode,
          shiftName: s.shiftName,
          startTime: "00:00",
          endTime: s.endTime,
          startMinute: 0,
          endMinute: endMin,
          colorHex: s.colorHex,
          isOvernightCarryOver: true,
          isOvernight: true,
          isUnscheduled: false,
          sourceScheduleDate: s.scheduleDate,
          isOverride: s.isOverride,
        });
      }
    } else if (s.scheduleDate === date) {
      const startMin = timeToMinutes(s.startTime);
      const endMin = s.isOvernight ? 1440 : timeToMinutes(s.endTime);
      registerLegend(s);
      activeSegments.push({
        id: s.id,
        shiftDefinitionId: s.shiftDefinitionId,
        shiftCode: s.shiftCode,
        shiftName: s.shiftName,
        startTime: s.startTime,
        endTime: s.isOvernight ? "24:00" : s.endTime,
        startMinute: startMin,
        endMinute: endMin,
        colorHex: s.colorHex,
        isOvernightCarryOver: false,
        isOvernight: s.isOvernight,
        isUnscheduled: false,
        sourceScheduleDate: s.scheduleDate,
        isOverride: s.isOverride,
      });
    }
  }

  activeSegments.sort((a, b) => a.startMinute - b.startMinute);

  const segments: ShiftTimelineSegmentDto[] = [];
  let cursor = 0;
  let gap = 0;
  for (const seg of activeSegments) {
    if (seg.startMinute > cursor) {
      gap += 1;
      segments.push({
        id: `unscheduled-${date}-${gap}`,
        shiftDefinitionId: null,
        shiftCode: null,
        shiftName: "Unscheduled",
        startTime: minutesToTime(cursor),
        endTime: minutesToTime(seg.startMinute),
        startMinute: cursor,
        endMinute: seg.startMinute,
        colorHex: null,
        isOvernightCarryOver: false,
        isOvernight: false,
        isUnscheduled: true,
        sourceScheduleDate: null,
        isOverride: false,
      });
    }
    segments.push(seg);
    cursor = Math.max(cursor, seg.endMinute);
  }
  if (cursor < 1440) {
    gap += 1;
    segments.push({
      id: `unscheduled-${date}-${gap}`,
      shiftDefinitionId: null,
      shiftCode: null,
      shiftName: "Unscheduled",
      startTime: minutesToTime(cursor),
      endTime: "24:00",
      startMinute: cursor,
      endMinute: 1440,
      colorHex: null,
      isOvernightCarryOver: false,
      isOvernight: false,
      isUnscheduled: true,
      sourceScheduleDate: null,
      isOverride: false,
    });
  }

  return {
    date,
    hasScheduledShifts: activeSegments.length > 0,
    shifts: relevant.filter((s) => s.scheduleDate === date),
    segments,
    legend: Array.from(legendMap.values()),
  };
}
