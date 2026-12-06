import type {
  GstCacheDto,
  ShiftDefinitionDto,
  ShiftScheduleDto,
  ShiftWeeklyTemplateSlotDto,
} from "@/types/api";

export const DEMO_GST_CACHE: GstCacheDto[] = [
  {
    id: "gst-demo-1",
    companyId: "demo-company",
    gstin: "32AABCB1234C1Z5",
    legalName: "Bharat Auto Components Ltd.",
    tradeName: "Bharat Auto",
    registeredAddress: "Plot 14, Kalamassery Industrial Estate, Phase II",
    city: "Kochi",
    district: "Ernakulam",
    state: "Kerala",
    stateCode: "32",
    pincode: "683104",
    registrationStatus: null,
    source: "MANUAL",
    verificationStatus: "UNVERIFIED",
    lastVerifiedAt: null,
    createdAt: "2026-10-12T08:30:00.000Z",
    updatedAt: "2026-11-20T10:15:00.000Z",
  },
  {
    id: "gst-demo-2",
    companyId: "demo-company",
    gstin: "29AAACS9876E1Z8",
    legalName: "Southern Aero Systems",
    tradeName: "Southern Aero",
    registeredAddress: "Peenya Industrial Area, 3rd Stage, Block B",
    city: "Bengaluru",
    district: "Bengaluru Urban",
    state: "Karnataka",
    stateCode: "29",
    pincode: "560058",
    registrationStatus: null,
    source: "MANUAL",
    verificationStatus: "UNVERIFIED",
    lastVerifiedAt: null,
    createdAt: "2026-11-04T09:15:00.000Z",
    updatedAt: "2026-11-22T16:20:00.000Z",
  },
  {
    id: "gst-demo-3",
    companyId: "demo-company",
    gstin: "33AADCM7788K1Z4",
    legalName: "Madras CNC Tooling & Dies Pvt Ltd",
    tradeName: "Madras CNC Tooling",
    registeredAddress: "Plot 88, Ambattur Industrial Estate",
    city: "Chennai",
    district: "Chennai",
    state: "Tamil Nadu",
    stateCode: "33",
    pincode: "600058",
    registrationStatus: null,
    source: "MANUAL",
    verificationStatus: "UNVERIFIED",
    lastVerifiedAt: null,
    createdAt: "2026-11-18T11:00:00.000Z",
    updatedAt: "2026-11-18T11:00:00.000Z",
  },
];

export const DEMO_SHIFT_DEFINITIONS: ShiftDefinitionDto[] = [
  {
    id: "shift-demo-morn",
    companyId: "demo-company",
    shiftCode: "MORN",
    shiftName: "Morning Shift",
    startTime: "06:00",
    endTime: "14:00",
    isOvernight: false,
    durationMinutes: 480,
    colorHex: "#2563EB",
    description: "Primary machining & QC inspection day shift",
    isActive: true,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: "2026-11-01T06:00:00.000Z",
    updatedAt: "2026-11-01T06:00:00.000Z",
  },
  {
    id: "shift-demo-even",
    companyId: "demo-company",
    shiftCode: "EVEN",
    shiftName: "Evening Shift",
    startTime: "14:00",
    endTime: "22:00",
    isOvernight: false,
    durationMinutes: 480,
    colorHex: "#0D9488",
    description: "Second production shift",
    isActive: true,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: "2026-11-01T06:00:00.000Z",
    updatedAt: "2026-11-01T06:00:00.000Z",
  },
  {
    id: "shift-demo-night",
    companyId: "demo-company",
    shiftCode: "NIGHT",
    shiftName: "Night Shift",
    startTime: "22:00",
    endTime: "06:00",
    isOvernight: true,
    durationMinutes: 480,
    colorHex: "#7C3AED",
    description: "Overnight unattended / lights-out CNC shift",
    isActive: true,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: "2026-11-01T06:00:00.000Z",
    updatedAt: "2026-11-01T06:00:00.000Z",
  },
  {
    id: "shift-demo-wknd",
    companyId: "demo-company",
    shiftCode: "WKND",
    shiftName: "Weekend Day Shift",
    startTime: "08:00",
    endTime: "16:00",
    isOvernight: false,
    durationMinutes: 480,
    colorHex: "#D97706",
    description: "Saturday priority catch-up and maintenance shift",
    isActive: true,
    createdById: "demo-admin",
    updatedById: "demo-admin",
    createdAt: "2026-11-01T06:00:00.000Z",
    updatedAt: "2026-11-01T06:00:00.000Z",
  },
];

function makeSlot(
  id: string,
  dayOfWeek: number,
  def: ShiftDefinitionDto,
): ShiftWeeklyTemplateSlotDto {
  return {
    id,
    companyId: "demo-company",
    templateName: "DEFAULT",
    dayOfWeek,
    shiftDefinitionId: def.id,
    shiftCode: def.shiftCode,
    shiftName: def.shiftName,
    startTime: def.startTime,
    endTime: def.endTime,
    isOvernight: def.isOvernight,
    durationMinutes: def.durationMinutes,
    colorHex: def.colorHex,
    isWorkingDay: true,
    updatedAt: "2026-11-01T06:00:00.000Z",
  };
}

export function buildInitialDemoTemplateSlots(): ShiftWeeklyTemplateSlotDto[] {
  const [morn, even, night, wknd] = DEMO_SHIFT_DEFINITIONS;
  if (!morn || !even || !night || !wknd) return [];
  const slots: ShiftWeeklyTemplateSlotDto[] = [];
  let seq = 1;
  // Mon (1) .. Fri (5): Morning, Evening, Night
  for (let dow = 1; dow <= 5; dow += 1) {
    slots.push(makeSlot(`tpl-slot-${seq++}`, dow, morn));
    slots.push(makeSlot(`tpl-slot-${seq++}`, dow, even));
    slots.push(makeSlot(`tpl-slot-${seq++}`, dow, night));
  }
  // Sat (6): Weekend Day Shift; Sun (0): Unscheduled off day
  slots.push(makeSlot(`tpl-slot-${seq++}`, 6, wknd));
  return slots;
}

function addDaysIso(dateStr: string, offsetDays: number): string {
  const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + offsetDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Generates deterministic initial shift schedules around a baseline date (-14 .. +45 days)
 * matching the Mon-Fri + Saturday template and leaving Sundays clearly unscheduled.
 */
export function buildInitialDemoSchedules(baseDateStr: string): ShiftScheduleDto[] {
  const template = buildInitialDemoTemplateSlots();
  const out: ShiftScheduleDto[] = [];
  let seq = 1;

  for (let offset = -14; offset <= 45; offset += 1) {
    const dateStr = addDaysIso(baseDateStr, offset);
    const [y = 2026, m = 1, d = 1] = dateStr.split("-").map(Number);
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const daySlots = template.filter((s) => s.dayOfWeek === dow);
    for (const slot of daySlots) {
      out.push({
        id: `sched-demo-${seq++}`,
        companyId: "demo-company",
        scheduleDate: dateStr,
        shiftDefinitionId: slot.shiftDefinitionId,
        shiftCode: slot.shiftCode,
        shiftName: slot.shiftName,
        startTime: slot.startTime,
        endTime: slot.endTime,
        isOvernight: slot.isOvernight,
        durationMinutes: slot.durationMinutes,
        colorHex: slot.colorHex,
        sourceType: "WEEKLY_TEMPLATE",
        isOverride: false,
        status: "SCHEDULED",
        notes: null,
        createdAt: "2026-11-01T06:00:00.000Z",
        updatedAt: "2026-11-01T06:00:00.000Z",
      });
    }
  }
  return out;
}
