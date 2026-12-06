import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { shiftsApi } from "@/lib/api-client";
import {
  applyDemoWeeklyTemplate,
  assignDemoShiftSchedules,
  createDemoShiftDefinition,
  getDemoShiftTimeline,
  getDemoWeeklyTemplate,
  listDemoShiftDefinitions,
  listDemoShiftSchedules,
  overrideDemoDateSchedule,
  putDemoWeeklyTemplate,
  updateDemoShiftDefinition,
} from "@/services/demo-gst-shift-service";
import type {
  ApplyWeeklyTemplateRequest,
  AssignShiftScheduleRequest,
  CreateShiftDefinitionRequest,
  OverrideDateScheduleRequest,
  PutWeeklyTemplateRequest,
  UpdateShiftDefinitionRequest,
} from "@/types/api";
import type { Role } from "@/types/erp";

const SHIFT_READ_ROLES: readonly Role[] = ["owner", "admin"];
const SHIFT_MANAGE_ROLES: readonly Role[] = ["admin"];
const GST_LOOKUP_ROLES: readonly Role[] = ["owner", "admin"];

export function canReadShifts(role: Role): boolean {
  return SHIFT_READ_ROLES.includes(role);
}

export function canManageShifts(role: Role): boolean {
  return SHIFT_MANAGE_ROLES.includes(role);
}

export function canLookupGst(role: Role): boolean {
  return GST_LOOKUP_ROLES.includes(role);
}

export const shiftKeys = {
  definitions: (query?: { activeOnly?: boolean | undefined; search?: string | undefined }) =>
    ["erp", "shifts", "definitions", query ?? {}] as const,
  template: (templateName = "DEFAULT") => ["erp", "shifts", "template", templateName] as const,
  schedules: (startDate: string, endDate: string) =>
    ["erp", "shifts", "schedules", startDate, endDate] as const,
  timeline: (date: string) => ["erp", "shifts", "timeline", date] as const,
};

export function useShiftDefinitionsQuery(
  queryParams: { activeOnly?: boolean | undefined; search?: string | undefined } = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadShifts(role);
  return useQuery({
    queryKey: [...shiftKeys.definitions(queryParams), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated
        ? shiftsApi.listDefinitions(queryParams)
        : listDemoShiftDefinitions(queryParams),
    enabled: canRead,
  });
}

export function useCreateShiftDefinitionMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateShiftDefinitionRequest) =>
      isAuthenticated ? shiftsApi.createDefinition(body) : createDemoShiftDefinition(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useUpdateShiftDefinitionMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ shiftId, body }: { shiftId: string; body: UpdateShiftDefinitionRequest }) =>
      isAuthenticated
        ? shiftsApi.updateDefinition(shiftId, body)
        : updateDemoShiftDefinition(shiftId, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useWeeklyTemplateQuery(templateName = "DEFAULT") {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadShifts(role);
  return useQuery({
    queryKey: [...shiftKeys.template(templateName), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated ? shiftsApi.getWeeklyTemplate(templateName) : getDemoWeeklyTemplate(),
    enabled: canRead,
  });
}

export function usePutWeeklyTemplateMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PutWeeklyTemplateRequest) =>
      isAuthenticated ? shiftsApi.putWeeklyTemplate(body) : putDemoWeeklyTemplate(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useApplyWeeklyTemplateMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ApplyWeeklyTemplateRequest) =>
      isAuthenticated ? shiftsApi.applyWeeklyTemplate(body) : applyDemoWeeklyTemplate(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useShiftSchedulesQuery(startDate: string, endDate: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadShifts(role);
  return useQuery({
    queryKey: [...shiftKeys.schedules(startDate, endDate), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated
        ? shiftsApi.listSchedules(startDate, endDate)
        : listDemoShiftSchedules(startDate, endDate),
    enabled: canRead && Boolean(startDate) && Boolean(endDate),
  });
}

export function useAssignShiftSchedulesMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignShiftScheduleRequest) =>
      isAuthenticated ? shiftsApi.assignSchedules(body) : assignDemoShiftSchedules(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useOverrideDateScheduleMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: OverrideDateScheduleRequest) =>
      isAuthenticated ? shiftsApi.overrideDate(body) : overrideDemoDateSchedule(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "shifts"] });
    },
  });
}

export function useShiftTimelineQuery(date: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadShifts(role);
  return useQuery({
    queryKey: [...shiftKeys.timeline(date), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated ? shiftsApi.getTimeline(date) : getDemoShiftTimeline(date),
    enabled: canRead && Boolean(date),
  });
}
