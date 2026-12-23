import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { COMPANY } from "@/data/company";
import { DEMO_CUSTOMERS } from "@/data/customers";
import {
  DEMO_MACHINES,
  DEMO_MACHINE_ATTRIBUTES,
  DEMO_MACHINE_FILTER_SETS,
  DEMO_MACHINE_MAINTENANCE,
  DEMO_MACHINE_STATUS_HISTORY,
} from "@/data/machines";
import { DEMO_TOOLS, DEMO_TOOL_HISTORY } from "@/data/tools";
import { DEMO_WORK_ORDERS } from "@/data/work-orders";
import { DEVICES, SESSIONS, USERS } from "@/data/security";
import {
  createDemoCustomer,
  getDemoCustomersSnapshot,
  lookupDemoGstin,
} from "@/services/demo-gst-shift-service";
import {
  authApi,
  companiesApi,
  customersApi,
  devicesApi,
  gstApi,
  machineAttributesApi,
  machineFilterSetsApi,
  machinesApi,
  sessionsApi,
  toolsApi,
  usersApi,
  workOrdersApi,
} from "@/lib/api-client";
import {
  mapDeviceDtoToDevice,
  mapSessionDtoToSession,
  mapUserRecordToErpUser,
  type AdjustToolLifeRequest,
  type CancelWorkOrderRequest,
  type ChangePasswordRequest,
  type CompanyDto,
  type ConsumeToolLifeRequest,
  type CreateCustomerRequest,
  type CreateMachineAttributeRequest,
  type CreateMachineFilterSetRequest,
  type CreateMachineRequest,
  type CreateMaintenanceRequest,
  type CreateToolRequest,
  type CreateToolResharpeningRequest,
  type CreateUserRequest,
  type CreateWorkOrderPartRequest,
  type CreateWorkOrderRequest,
  type CustomerDetailDto,
  type CustomerListItemDto,
  type CustomerListResponse,
  type DuplicateMachineFilterSetRequest,
  type FilterMachinesRequest,
  type FilterMachinesResponse,
  type ListCustomersQuery,
  type ListDevicesQuery,
  type ListMachineAttributesQuery,
  type ListMachinesQuery,
  type ListMaintenanceQuery,
  type ListStatusHistoryQuery,
  type ListToolHistoryQuery,
  type ListToolsQuery,
  type ListWorkOrderPartsQuery,
  type ListWorkOrdersQuery,
  type MachineAttributeDefinitionDto,
  type MachineDetailDto,
  type MachineFilterConditionDto,
  type MachineFilterSetDto,
  type MachineListItemDto,
  type MachineListResponse,
  type MachineMaintenanceDto,
  type MachineMaintenanceListResponse,
  type MachineStatusHistoryListResponse,
  type ReleaseWorkOrderRequest,
  type ReorderMachineAttributesRequest,
  type RestoreMachineRequest,
  type ToolDetailDto,
  type ToolHistoryListResponse,
  type ToolListItemDto,
  type ToolListResponse,
  type TransferOwnershipRequest,
  type UpdateCompanyRequest,
  type UpdateCustomerRequest,
  type UpdateMachineAttributeRequest,
  type UpdateMachineAttributeStatusRequest,
  type UpdateMachineFilterSetRequest,
  type UpdateMachineRequest,
  type UpdateMachineStatusRequest,
  type UpdateMaintenanceRequest,
  type UpdateToolConditionRequest,
  type UpdateToolRequest,
  type UpdateToolStatusRequest,
  type UpdateUserPreferencesRequest,
  type UpdateUserRoleRequest,
  type UpdateWorkOrderPartRequest,
  type UpdateWorkOrderRequest,
  type UserPreferencesDto,
  type WorkOrderDetailDto,
  type WorkOrderListItemDto,
  type WorkOrderListResponse,
  type WorkOrderPartListResponse,
  type WorkOrderSummaryDto,
} from "@/types/api";
import type { Device, ErpUser, Role, Session } from "@/types/erp";

export const erpKeys = {
  company: ["erp", "company"] as const,
  myPreferences: ["erp", "my-preferences"] as const,
  users: ["erp", "users"] as const,
  user: (id: string) => ["erp", "users", id] as const,
  devices: (query?: ListDevicesQuery) => ["erp", "devices", query ?? {}] as const,
  pendingDevices: ["erp", "devices", "pending"] as const,
  device: (id: string) => ["erp", "devices", "detail", id] as const,
  sessions: ["erp", "sessions"] as const,
  customers: (query?: ListCustomersQuery) => ["erp", "customers", query ?? {}] as const,
  customer: (id: string) => ["erp", "customers", "detail", id] as const,
  machines: (query?: ListMachinesQuery) => ["erp", "machines", query ?? {}] as const,
  machine: (id: string) => ["erp", "machines", "detail", id] as const,
  machineStatusHistory: (id: string, query?: ListStatusHistoryQuery) =>
    ["erp", "machines", "detail", id, "status-history", query ?? {}] as const,
  machineMaintenanceList: (id: string, query?: ListMaintenanceQuery) =>
    ["erp", "machines", "detail", id, "maintenance", query ?? {}] as const,
  machineMaintenance: (id: string, maintenanceId: string) =>
    ["erp", "machines", "detail", id, "maintenance", maintenanceId] as const,
  machineAttributes: (query?: ListMachineAttributesQuery) =>
    ["erp", "machine-attributes", query ?? {}] as const,
  machineAttribute: (id: string) => ["erp", "machine-attributes", "detail", id] as const,
  machineFilterSets: ["erp", "machine-filter-sets"] as const,
  machineFilterSet: (id: string) => ["erp", "machine-filter-sets", "detail", id] as const,
  filteredMachines: (body: FilterMachinesRequest) =>
    ["erp", "machines", "filtered", body] as const,
  tools: (query?: ListToolsQuery) => ["erp", "tools", query ?? {}] as const,
  tool: (id: string) => ["erp", "tools", "detail", id] as const,
  toolLifeHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "life-history", query ?? {}] as const,
  toolResharpeningHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "resharpening-history", query ?? {}] as const,
  toolHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "history", query ?? {}] as const,
  workOrders: (query?: ListWorkOrdersQuery) => ["erp", "work-orders", query ?? {}] as const,
  workOrdersSummary: ["erp", "work-orders", "summary"] as const,
  workOrder: (id: string) => ["erp", "work-orders", "detail", id] as const,
  workOrderParts: (id: string, query?: ListWorkOrderPartsQuery) =>
    ["erp", "work-orders", "detail", id, "parts", query ?? {}] as const,
};

const DEMO_COMPANY: CompanyDto = {
  id: "demo-company",
  name: COMPANY.name,
  slug: COMPANY.slug,
  industry: COMPANY.industry,
  address: COMPANY.address,
  phone: COMPANY.phone,
  email: COMPANY.email,
  timezone: "Asia/Kolkata",
  isActive: true,
  createdAt: COMPANY.createdAt,
  updatedAt: COMPANY.createdAt,
};

export function useCompanyQuery() {
  const { isAuthenticated, company } = useErp();
  const placeholder = isAuthenticated ? company : DEMO_COMPANY;
  return useQuery({
    queryKey: erpKeys.company,
    queryFn: () => companiesApi.getMe(),
    enabled: isAuthenticated,
    ...(placeholder ? { placeholderData: placeholder } : {}),
  });
}

export function useUpdateCompanyMutation() {
  const queryClient = useQueryClient();
  const { setCompanyState } = useErp();
  return useMutation({
    mutationFn: (body: UpdateCompanyRequest) => companiesApi.updateMe(body),
    onSuccess: (updated) => {
      setCompanyState(updated);
      queryClient.setQueryData(erpKeys.company, updated);
      void queryClient.invalidateQueries({ queryKey: erpKeys.myPreferences });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrdersSummary });
    },
  });
}

export function useMyPreferencesQuery() {
  const { isAuthenticated } = useErp();
  return useQuery<UserPreferencesDto>({
    queryKey: erpKeys.myPreferences,
    queryFn: () => usersApi.getMyPreferences(),
    enabled: isAuthenticated,
  });
}

export function useUpdateMyPreferencesMutation() {
  const queryClient = useQueryClient();
  const { setUserTimezone, setTimeFormat } = useErp();
  return useMutation({
    mutationFn: (body: UpdateUserPreferencesRequest) => usersApi.updateMyPreferences(body),
    onSuccess: (updated) => {
      setUserTimezone(updated.timezone);
      setTimeFormat(updated.timeFormat);
      queryClient.setQueryData(erpKeys.myPreferences, updated);
    },
  });
}

export function useUsersQuery() {
  const { isAuthenticated, role } = useErp();
  const canView = role === "owner" || role === "admin";
  const query = useQuery<ErpUser[]>({
    queryKey: erpKeys.users,
    queryFn: async () => {
      const records = await usersApi.list();
      return records.map(mapUserRecordToErpUser);
    },
    enabled: isAuthenticated && canView,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: USERS,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useUserQuery(userId: string) {
  const { isAuthenticated, role } = useErp();
  const canView = role === "owner" || role === "admin";
  const query = useQuery<ErpUser>({
    queryKey: erpKeys.user(userId),
    queryFn: async () => mapUserRecordToErpUser(await usersApi.getById(userId)),
    enabled: isAuthenticated && canView && Boolean(userId),
  });

  if (!isAuthenticated) {
    const demoUser = USERS.find((u) => u.id === userId);
    return {
      ...query,
      data: demoUser,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateUserRequest) => usersApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.users });
    },
  });
}

export function useDeactivateUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => usersApi.deactivate(userId),
    onSuccess: (_data, userId) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.users });
      void queryClient.invalidateQueries({ queryKey: erpKeys.user(userId) });
    },
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, body }: { userId: string; body: UpdateUserRoleRequest }) =>
      usersApi.updateRole(userId, body),
    onSuccess: (_data, { userId }) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.users });
      void queryClient.invalidateQueries({ queryKey: erpKeys.user(userId) });
    },
  });
}

export function useDeleteUserMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => usersApi.remove(userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.users });
      void queryClient.invalidateQueries({ queryKey: ["erp", "devices"] });
    },
  });
}

export function useTransferOwnershipMutation() {
  const { clearAuthSession } = useErp();
  return useMutation({
    mutationFn: (body: TransferOwnershipRequest) => usersApi.transferOwnership(body),
    onSuccess: () => {
      // Backend revokes all sessions for both accounts on ownership transfer
      clearAuthSession();
    },
  });
}

export function useDevicesQuery(filter?: ListDevicesQuery) {
  const { isAuthenticated, role } = useErp();
  const isOwner = role === "owner";
  const query = useQuery<Device[]>({
    queryKey: erpKeys.devices(filter),
    queryFn: async () => {
      const list = await devicesApi.list(filter);
      return list.map(mapDeviceDtoToDevice);
    },
    enabled: isAuthenticated && isOwner,
  });

  if (!isAuthenticated) {
    const filtered = DEVICES.filter(
      (d) => (!filter?.status || d.status === filter.status) && (!filter?.userId || d.userId === filter.userId),
    );
    return {
      ...query,
      data: filtered,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function usePendingDevicesQuery() {
  const { isAuthenticated, role } = useErp();
  const isOwner = role === "owner";
  const query = useQuery<Device[]>({
    queryKey: erpKeys.pendingDevices,
    queryFn: async () => {
      const list = await devicesApi.listPending();
      return list.map(mapDeviceDtoToDevice);
    },
    enabled: isAuthenticated && isOwner,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEVICES.filter((d) => d.status === "PENDING"),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useDeviceQuery(deviceId: string) {
  const { isAuthenticated, role } = useErp();
  const isOwner = role === "owner";
  const query = useQuery<Device>({
    queryKey: erpKeys.device(deviceId),
    queryFn: async () => mapDeviceDtoToDevice(await devicesApi.getById(deviceId)),
    enabled: isAuthenticated && isOwner && Boolean(deviceId),
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEVICES.find((d) => d.id === deviceId),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useApproveDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string) => devicesApi.approve(deviceId),
    onSuccess: (_data, deviceId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "devices"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.device(deviceId) });
    },
  });
}

export function useRejectDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string) => devicesApi.reject(deviceId),
    onSuccess: (_data, deviceId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "devices"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.device(deviceId) });
    },
  });
}

export function useRevokeDeviceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (deviceId: string) => devicesApi.revoke(deviceId),
    onSuccess: (_data, deviceId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "devices"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.device(deviceId) });
      void queryClient.invalidateQueries({ queryKey: erpKeys.sessions });
    },
  });
}

export function useSessionsQuery() {
  const { isAuthenticated } = useErp();
  const query = useQuery<Session[]>({
    queryKey: erpKeys.sessions,
    queryFn: async () => {
      const list = await sessionsApi.list();
      return list.map(mapSessionDtoToSession);
    },
    enabled: isAuthenticated,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: SESSIONS,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useRevokeSessionMutation() {
  const queryClient = useQueryClient();
  const { clearAuthSession } = useErp();
  return useMutation({
    mutationFn: (sessionId: string) => sessionsApi.revoke(sessionId),
    onSuccess: (res) => {
      if (res.isCurrentSession) {
        clearAuthSession();
      } else {
        void queryClient.invalidateQueries({ queryKey: erpKeys.sessions });
      }
    },
  });
}

export function useChangePasswordMutation() {
  const { clearAuthSession } = useErp();
  return useMutation({
    mutationFn: (body: ChangePasswordRequest) => authApi.changePassword(body),
    onSuccess: () => {
      // Backend revokes all active sessions & clears cookies on password change
      clearAuthSession();
    },
  });
}

const CUSTOMER_READ_ROLES: readonly Role[] = ["owner", "admin", "dispatch"];
const CUSTOMER_WRITE_ROLES: readonly Role[] = ["owner", "admin"];

export function canReadCustomers(role: Role): boolean {
  return CUSTOMER_READ_ROLES.includes(role);
}

export function canManageCustomers(role: Role): boolean {
  return CUSTOMER_WRITE_ROLES.includes(role);
}

function filterDemoCustomers(query: ListCustomersQuery): CustomerListResponse {
  const statusFilter = query.status ?? "ACTIVE";
  const search = query.search?.trim().toLowerCase() ?? "";
  const city = query.city?.trim().toLowerCase() ?? "";
  const state = query.state?.trim().toLowerCase() ?? "";
  const gstin = query.gstin?.trim().toUpperCase() ?? "";
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const filtered = getDemoCustomersSnapshot().filter((c) => {
    if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
    if (query.customerType && c.customerType !== query.customerType) return false;
    if (city && !(c.billingAddress.city ?? "").toLowerCase().includes(city)) return false;
    if (state && !(c.billingAddress.state ?? "").toLowerCase().includes(state)) return false;
    if (gstin && !(c.gstin ?? "").toUpperCase().includes(gstin)) return false;
    if (search) {
      const hay = [
        c.customerCode,
        c.customerName,
        c.displayName ?? "",
        c.contactPerson ?? "",
        c.email ?? "",
        c.phone ?? "",
        c.gstin ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const cmp = String(a[sortBy]).localeCompare(String(b[sortBy]));
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items: CustomerListItemDto[] = sorted.slice(start, start + limit).map((c) => ({
    id: c.id,
    customerCode: c.customerCode,
    customerName: c.customerName,
    displayName: c.displayName,
    customerType: c.customerType,
    contactPerson: c.contactPerson,
    phone: c.phone,
    email: c.email,
    city: c.billingAddress.city,
    state: c.billingAddress.state,
    gstin: c.gstin,
    status: c.status,
    createdAt: c.createdAt,
  }));

  return {
    items,
    pagination: { page, limit, totalItems, totalPages },
  };
}

export function useCustomersQuery(queryParams: ListCustomersQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadCustomers(role);
  return useQuery<CustomerListResponse>({
    queryKey: [...erpKeys.customers(queryParams), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated
        ? customersApi.list(queryParams)
        : Promise.resolve(filterDemoCustomers(queryParams)),
    enabled: canRead,
    placeholderData: (prev) => prev,
  });
}

export function useCustomerQuery(customerId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadCustomers(role);
  return useQuery<CustomerDetailDto | undefined>({
    queryKey: [...erpKeys.customer(customerId), isAuthenticated ? "live" : "demo"],
    queryFn: () =>
      isAuthenticated
        ? customersApi.getById(customerId)
        : Promise.resolve(getDemoCustomersSnapshot().find((c) => c.id === customerId)),
    enabled: canRead && Boolean(customerId),
  });
}

export function useCreateCustomerMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCustomerRequest) =>
      isAuthenticated ? customersApi.create(body) : createDemoCustomer(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "customers"] });
    },
  });
}

export function useGstLookupMutation() {
  const { isAuthenticated, role } = useErp();
  return useMutation({
    mutationFn: (gstin: string) => {
      if (isAuthenticated) {
        return gstApi.lookup(gstin);
      }
      if (role !== "owner" && role !== "admin") {
        throw new Error("Only Owner or Admin can perform GSTIN cache lookups.");
      }
      return lookupDemoGstin(gstin);
    },
  });
}

export function useUpdateCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ customerId, body }: { customerId: string; body: UpdateCustomerRequest }) =>
      customersApi.update(customerId, body),
    onSuccess: (_data, { customerId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "customers"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.customer(customerId) });
    },
  });
}

export function useArchiveCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (customerId: string) => customersApi.archive(customerId),
    onSuccess: (_data, customerId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "customers"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.customer(customerId) });
    },
  });
}

const MACHINE_READ_ROLES: readonly Role[] = ["owner", "admin", "planner"];
const MACHINE_MANAGE_ROLES: readonly Role[] = ["owner", "admin"];

export function canReadMachines(role: Role): boolean {
  return MACHINE_READ_ROLES.includes(role);
}

export function canManageMachines(role: Role): boolean {
  return MACHINE_MANAGE_ROLES.includes(role);
}

function filterDemoMachines(query: ListMachinesQuery): MachineListResponse {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";
  const manufacturerFilter = query.manufacturer?.trim().toLowerCase() ?? "";
  const bayFilter = query.shopFloorBay?.trim().toLowerCase() ?? "";
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const filtered = DEMO_MACHINES.filter((m) => {
    if (query.includeArchived !== true && m.archivedAt !== null) {
      return false;
    }
    if (
      query.operationalStatus &&
      query.operationalStatus !== "ALL" &&
      m.operationalStatus !== query.operationalStatus
    ) {
      return false;
    }
    if (query.machineSubtype && m.machineSubtype !== query.machineSubtype) {
      return false;
    }
    if (query.axesConfiguration && m.axesConfiguration !== query.axesConfiguration) {
      return false;
    }
    if (query.spindleTaper && m.spindleTaper !== query.spindleTaper) {
      return false;
    }
    if (query.controllerBrand && m.controllerBrand !== query.controllerBrand) {
      return false;
    }
    if (manufacturerFilter && !(m.manufacturer ?? "").toLowerCase().includes(manufacturerFilter)) {
      return false;
    }
    if (bayFilter && !(m.shopFloorBay ?? "").toLowerCase().includes(bayFilter)) {
      return false;
    }
    if (search) {
      const hay = [
        m.machineCode,
        m.machineName,
        m.manufacturer ?? "",
        m.model ?? "",
        m.shopFloorBay ?? "",
        m.serialNumber ?? "",
        m.controllerModel ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const numericSortFields = new Set(["maxSpindleRpm", "spindlePowerKw", "hourlyRate"]);
  const sorted = [...filtered].sort((a, b) => {
    if (numericSortFields.has(sortBy)) {
      const aNum = Number(a[sortBy] ?? 0);
      const bNum = Number(b[sortBy] ?? 0);
      const cmp = aNum - bNum;
      return sortOrder === "asc" ? cmp : -cmp;
    }
    const aVal = String(a[sortBy] ?? "");
    const bVal = String(b[sortBy] ?? "");
    const cmp = aVal.localeCompare(bVal);
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items: MachineListItemDto[] = sorted.slice(start, start + limit).map((m) => ({
    id: m.id,
    machineCode: m.machineCode,
    machineName: m.machineName,
    machineSubtype: m.machineSubtype,
    manufacturer: m.manufacturer,
    model: m.model,
    shopFloorBay: m.shopFloorBay,
    operationalStatus: m.operationalStatus,
    axesConfiguration: m.axesConfiguration,
    xTravelMm: m.xTravelMm,
    yTravelMm: m.yTravelMm,
    zTravelMm: m.zTravelMm,
    tableLengthMm: m.tableLengthMm,
    tableWidthMm: m.tableWidthMm,
    maxWorkpieceWeightKg: m.maxWorkpieceWeightKg,
    maxSpindleRpm: m.maxSpindleRpm,
    spindlePowerKw: m.spindlePowerKw,
    spindleTaper: m.spindleTaper,
    atcCapacity: m.atcCapacity,
    coolantTypes: m.coolantTypes,
    controllerBrand: m.controllerBrand,
    controllerModel: m.controllerModel,
    hourlyRate: m.hourlyRate,
    serialNumber: m.serialNumber,
    customAttributes: m.customAttributes,
    specIncomplete: m.specIncomplete,
    archivedAt: m.archivedAt,
    createdAt: m.createdAt,
  }));

  return {
    items,
    pagination: { page, limit, totalItems, totalPages },
  };
}

export function useMachinesQuery(queryParams: ListMachinesQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadMachines(role);
  const query = useQuery<MachineListResponse>({
    queryKey: erpKeys.machines(queryParams),
    queryFn: () => machinesApi.list(queryParams),
    enabled: isAuthenticated && canRead,
    placeholderData: (prev) => prev,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: filterDemoMachines(queryParams),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useMachineQuery(machineId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadMachines(role);
  const query = useQuery<MachineDetailDto>({
    queryKey: erpKeys.machine(machineId),
    queryFn: () => machinesApi.getById(machineId),
    enabled: isAuthenticated && canRead && Boolean(machineId),
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEMO_MACHINES.find((m) => m.id === machineId),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useMachineStatusHistoryQuery(
  machineId: string,
  queryParams: ListStatusHistoryQuery = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadMachines(role);
  const query = useQuery<MachineStatusHistoryListResponse>({
    queryKey: erpKeys.machineStatusHistory(machineId, queryParams),
    queryFn: () => machinesApi.listStatusHistory(machineId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(machineId),
  });

  if (!isAuthenticated) {
    const items = [...(DEMO_MACHINE_STATUS_HISTORY[machineId] ?? [])].sort((a, b) =>
      (queryParams.sortOrder ?? "desc") === "asc"
        ? a.changedAt.localeCompare(b.changedAt)
        : b.changedAt.localeCompare(a.changedAt),
    );
    return {
      ...query,
      data: {
        items,
        pagination: {
          page: 1,
          limit: 20,
          totalItems: items.length,
          totalPages: items.length === 0 ? 0 : 1,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useMachineMaintenanceListQuery(
  machineId: string,
  queryParams: ListMaintenanceQuery = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadMachines(role);
  const query = useQuery<MachineMaintenanceListResponse>({
    queryKey: erpKeys.machineMaintenanceList(machineId, queryParams),
    queryFn: () => machinesApi.listMaintenance(machineId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(machineId),
  });

  if (!isAuthenticated) {
    const raw = DEMO_MACHINE_MAINTENANCE[machineId] ?? [];
    const filtered = raw.filter((item: MachineMaintenanceDto) => {
      if (queryParams.maintenanceType && item.maintenanceType !== queryParams.maintenanceType) {
        return false;
      }
      if (queryParams.status && item.status !== queryParams.status) {
        return false;
      }
      return true;
    });
    const sorted = [...filtered].sort((a, b) =>
      (queryParams.sortOrder ?? "desc") === "asc"
        ? a.reportedAt.localeCompare(b.reportedAt)
        : b.reportedAt.localeCompare(a.reportedAt),
    );
    return {
      ...query,
      data: {
        items: sorted,
        pagination: {
          page: 1,
          limit: 20,
          totalItems: sorted.length,
          totalPages: sorted.length === 0 ? 0 : 1,
        },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateMachineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateMachineRequest) => machinesApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines"] });
    },
  });
}

export function useUpdateMachineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ machineId, body }: { machineId: string; body: UpdateMachineRequest }) =>
      machinesApi.update(machineId, body),
    onSuccess: (_data, { machineId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}

export function useArchiveMachineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (machineId: string) => machinesApi.archive(machineId),
    onSuccess: (_data, machineId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}

export function useRestoreMachineMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ machineId, body }: { machineId: string; body?: RestoreMachineRequest }) =>
      machinesApi.restore(machineId, body),
    onSuccess: (_data, { machineId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}

export function useUpdateMachineStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ machineId, body }: { machineId: string; body: UpdateMachineStatusRequest }) =>
      machinesApi.updateStatus(machineId, body),
    onSuccess: (_data, { machineId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}

export function useCreateMaintenanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ machineId, body }: { machineId: string; body: CreateMaintenanceRequest }) =>
      machinesApi.createMaintenance(machineId, body),
    onSuccess: (_data, { machineId }) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}
export function useUpdateMaintenanceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      machineId,
      maintenanceId,
      body,
    }: {
      machineId: string;
      maintenanceId: string;
      body: UpdateMaintenanceRequest;
    }) => machinesApi.updateMaintenance(machineId, maintenanceId, body),
    onSuccess: (_data, { machineId }) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machine(machineId) });
    },
  });
}

export function canReadMachineAttributes(role: Role, permissions?: readonly string[]): boolean {
  if (!MACHINE_READ_ROLES.includes(role)) return false;
  if (permissions && permissions.length > 0 && permissions.includes("machine:read")) {
    return (
      permissions.includes("machine_attribute:read") || permissions.includes("machine:read")
    );
  }
  return true;
}

export function canManageMachineAttributes(role: Role, permissions?: readonly string[]): boolean {
  if (!MACHINE_MANAGE_ROLES.includes(role)) return false;
  if (permissions && permissions.length > 0 && permissions.includes("machine:create")) {
    return (
      permissions.includes("machine_attribute:manage") || permissions.includes("machine:update")
    );
  }
  return true;
}

export function useMachineAttributesQuery(queryParams: ListMachineAttributesQuery = {}) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadMachineAttributes(role, authUser?.permissions);
  const query = useQuery<MachineAttributeDefinitionDto[]>({
    queryKey: erpKeys.machineAttributes(queryParams),
    queryFn: () => machineAttributesApi.list(queryParams),
    enabled: isAuthenticated && canRead,
  });

  if (!isAuthenticated) {
    const filtered = DEMO_MACHINE_ATTRIBUTES.filter((def) => {
      if (queryParams.includeInactive !== true && !def.isActive) return false;
      if (queryParams.dataType && def.dataType !== queryParams.dataType) return false;
      if (queryParams.isFilterable !== undefined && def.isFilterable !== queryParams.isFilterable) {
        return false;
      }
      if (queryParams.isSearchable !== undefined && def.isSearchable !== queryParams.isSearchable) {
        return false;
      }
      if (queryParams.isVisible !== undefined && def.isVisible !== queryParams.isVisible) {
        return false;
      }
      return true;
    }).sort((a, b) => a.displayOrder - b.displayOrder);

    return {
      ...query,
      data: filtered,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useMachineAttributeQuery(attributeId: string) {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadMachineAttributes(role, authUser?.permissions);
  const query = useQuery<MachineAttributeDefinitionDto>({
    queryKey: erpKeys.machineAttribute(attributeId),
    queryFn: () => machineAttributesApi.getById(attributeId),
    enabled: isAuthenticated && canRead && Boolean(attributeId),
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEMO_MACHINE_ATTRIBUTES.find((d) => d.id === attributeId),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateMachineAttributeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateMachineAttributeRequest) => machineAttributesApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machine-attributes"] });
    },
  });
}

export function useUpdateMachineAttributeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      attributeId,
      body,
    }: {
      attributeId: string;
      body: UpdateMachineAttributeRequest;
    }) => machineAttributesApi.update(attributeId, body),
    onSuccess: (_data, { attributeId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machine-attributes"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineAttribute(attributeId) });
    },
  });
}

export function useUpdateMachineAttributeStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      attributeId,
      body,
    }: {
      attributeId: string;
      body: UpdateMachineAttributeStatusRequest;
    }) => machineAttributesApi.updateStatus(attributeId, body),
    onSuccess: (_data, { attributeId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machine-attributes"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineAttribute(attributeId) });
    },
  });
}

export function useReorderMachineAttributesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: ReorderMachineAttributesRequest) => machineAttributesApi.reorder(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "machine-attributes"] });
    },
  });
}

export function canReadMachineFilterSets(role: Role, permissions?: readonly string[]): boolean {
  if (!MACHINE_READ_ROLES.includes(role)) return false;
  if (permissions && permissions.length > 0 && permissions.includes("machine:read")) {
    return (
      permissions.includes("machine_filter_set:read") || permissions.includes("machine:read")
    );
  }
  return true;
}

const MACHINE_FILTER_SET_MANAGE_ROLES: readonly Role[] = ["owner", "admin", "planner"];

export function canManageMachineFilterSets(role: Role, permissions?: readonly string[]): boolean {
  if (!MACHINE_FILTER_SET_MANAGE_ROLES.includes(role)) return false;
  if (permissions && permissions.length > 0) {
    return (
      permissions.includes("machine_filter_set:manage") ||
      (role !== "planner" && permissions.includes("machine:update"))
    );
  }
  return true;
}

function matchesDemoCondition(
  machine: MachineDetailDto,
  cond: MachineFilterConditionDto,
): boolean {
  const rawVal =
    cond.source === "STANDARD"
      ? (machine as unknown as Record<string, unknown>)[cond.field]
      : machine.customAttributes?.[cond.field];

  switch (cond.operator) {
    case "EQUALS": {
      if (typeof cond.value === "number") return Number(rawVal) === cond.value;
      return String(rawVal ?? "").toLowerCase() === String(cond.value ?? "").toLowerCase();
    }
    case "NOT_EQUALS": {
      if (rawVal === undefined || rawVal === null) return true;
      return String(rawVal).toLowerCase() !== String(cond.value ?? "").toLowerCase();
    }
    case "CONTAINS": {
      if (Array.isArray(rawVal)) {
        return rawVal.map(String).includes(String(cond.value ?? ""));
      }
      return String(rawVal ?? "")
        .toLowerCase()
        .includes(String(cond.value ?? "").toLowerCase());
    }
    case "NOT_CONTAINS": {
      if (rawVal === undefined || rawVal === null) return true;
      return !String(rawVal)
        .toLowerCase()
        .includes(String(cond.value ?? "").toLowerCase());
    }
    case "STARTS_WITH":
      return String(rawVal ?? "")
        .toLowerCase()
        .startsWith(String(cond.value ?? "").toLowerCase());
    case "GT":
      return rawVal !== null && rawVal !== undefined && Number(rawVal) > Number(cond.value);
    case "LT":
      return rawVal !== null && rawVal !== undefined && Number(rawVal) < Number(cond.value);
    case "GTE":
      return rawVal !== null && rawVal !== undefined && Number(rawVal) >= Number(cond.value);
    case "LTE":
      return rawVal !== null && rawVal !== undefined && Number(rawVal) <= Number(cond.value);
    case "BETWEEN": {
      const range = cond.value as { min?: number; max?: number; from?: string; to?: string };
      if (range.min !== undefined && range.max !== undefined) {
        if (rawVal === null || rawVal === undefined) return false;
        const n = Number(rawVal);
        return n >= range.min && n <= range.max;
      }
      if (range.from !== undefined && range.to !== undefined) {
        const d = String(rawVal ?? "");
        return d >= range.from && d <= range.to;
      }
      return false;
    }
    case "IS_TRUE":
      return rawVal === true;
    case "IS_FALSE":
      return rawVal === false;
    case "BEFORE":
      return typeof rawVal === "string" && rawVal < String(cond.value ?? "");
    case "AFTER":
      return typeof rawVal === "string" && rawVal > String(cond.value ?? "");
    case "IS":
      return String(rawVal ?? "") === String(cond.value ?? "");
    case "IS_NOT":
      return rawVal === null || rawVal === undefined || String(rawVal) !== String(cond.value ?? "");
    case "CONTAINS_ANY": {
      if (!Array.isArray(rawVal) || !Array.isArray(cond.value)) return false;
      const set = new Set(rawVal.map(String));
      return cond.value.map(String).some((v) => set.has(v));
    }
    case "CONTAINS_ALL": {
      if (!Array.isArray(rawVal) || !Array.isArray(cond.value)) return false;
      const set = new Set(rawVal.map(String));
      return cond.value.map(String).every((v) => set.has(v));
    }
  }
}

function evaluateDemoFilteredMachines(body: FilterMachinesRequest): FilterMachinesResponse {
  const savedSet = body.filterSetId
    ? DEMO_MACHINE_FILTER_SETS.find((s) => s.id === body.filterSetId)
    : undefined;
  const conditions = body.filter?.conditions ?? savedSet?.filterConfig.conditions ?? [];
  const search = body.search?.trim().toLowerCase() ?? "";
  const page = body.page ?? 1;
  const limit = body.limit ?? 20;
  const sortBy = body.sortBy ?? "createdAt";
  const sortOrder = body.sortOrder ?? "desc";

  const filtered = DEMO_MACHINES.filter((m) => {
    if (body.includeArchived !== true && m.archivedAt !== null) return false;
    if (search) {
      const hay = [
        m.machineCode,
        m.machineName,
        m.manufacturer ?? "",
        m.model ?? "",
        m.shopFloorBay ?? "",
        m.serialNumber ?? "",
        m.controllerModel ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return conditions.every((cond) => matchesDemoCondition(m, cond));
  });

  const numericSortFields = new Set(["maxSpindleRpm", "spindlePowerKw", "hourlyRate"]);
  const sorted = [...filtered].sort((a, b) => {
    if (numericSortFields.has(sortBy)) {
      const cmp = Number(a[sortBy] ?? 0) - Number(b[sortBy] ?? 0);
      return sortOrder === "asc" ? cmp : -cmp;
    }
    const cmp = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""));
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items: MachineListItemDto[] = sorted.slice(start, start + limit).map((m) => ({
    id: m.id,
    machineCode: m.machineCode,
    machineName: m.machineName,
    machineSubtype: m.machineSubtype,
    manufacturer: m.manufacturer,
    model: m.model,
    shopFloorBay: m.shopFloorBay,
    operationalStatus: m.operationalStatus,
    axesConfiguration: m.axesConfiguration,
    xTravelMm: m.xTravelMm,
    yTravelMm: m.yTravelMm,
    zTravelMm: m.zTravelMm,
    tableLengthMm: m.tableLengthMm,
    tableWidthMm: m.tableWidthMm,
    maxWorkpieceWeightKg: m.maxWorkpieceWeightKg,
    maxSpindleRpm: m.maxSpindleRpm,
    spindlePowerKw: m.spindlePowerKw,
    spindleTaper: m.spindleTaper,
    atcCapacity: m.atcCapacity,
    coolantTypes: m.coolantTypes,
    controllerBrand: m.controllerBrand,
    controllerModel: m.controllerModel,
    hourlyRate: m.hourlyRate,
    serialNumber: m.serialNumber,
    customAttributes: m.customAttributes,
    specIncomplete: m.specIncomplete,
    archivedAt: m.archivedAt,
    createdAt: m.createdAt,
  }));

  return {
    items,
    pagination: { page, limit, totalItems, totalPages },
    appliedFilterSetId: savedSet?.id ?? null,
    warnings: savedSet?.warnings ?? [],
  };
}

export function useFilteredMachinesQuery(body: FilterMachinesRequest, enabled: boolean) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadMachines(role);
  const query = useQuery<FilterMachinesResponse>({
    queryKey: erpKeys.filteredMachines(body),
    queryFn: () => machinesApi.filter(body),
    enabled: isAuthenticated && canRead && enabled,
    placeholderData: (prev) => prev,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: enabled ? evaluateDemoFilteredMachines(body) : undefined,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useMachineFilterSetsQuery() {
  const { isAuthenticated, role, authUser } = useErp();
  const canRead = canReadMachineFilterSets(role, authUser?.permissions);
  const query = useQuery<MachineFilterSetDto[]>({
    queryKey: erpKeys.machineFilterSets,
    queryFn: () => machineFilterSetsApi.list(),
    enabled: isAuthenticated && canRead,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEMO_MACHINE_FILTER_SETS,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateMachineFilterSetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateMachineFilterSetRequest) => machineFilterSetsApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineFilterSets });
    },
  });
}

export function useUpdateMachineFilterSetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: UpdateMachineFilterSetRequest }) =>
      machineFilterSetsApi.update(id, body),
    onSuccess: (_data, { id }) => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineFilterSets });
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineFilterSet(id) });
      void queryClient.invalidateQueries({ queryKey: ["erp", "machines", "filtered"] });
    },
  });
}

export function useDuplicateMachineFilterSetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body?: DuplicateMachineFilterSetRequest }) =>
      machineFilterSetsApi.duplicate(id, body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineFilterSets });
    },
  });
}

export function useDeleteMachineFilterSetMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => machineFilterSetsApi.remove(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: erpKeys.machineFilterSets });
    },
  });
}

const TOOL_READ_ROLES: readonly Role[] = ["owner", "admin", "planner"];
const TOOL_MANAGE_ROLES: readonly Role[] = ["owner", "admin"];

export function canReadTools(role: Role): boolean {
  return TOOL_READ_ROLES.includes(role);
}

export function canManageTools(role: Role): boolean {
  return TOOL_MANAGE_ROLES.includes(role);
}

const LIFE_HISTORY_TYPES = new Set([
  "REGISTRATION",
  "CONSUMPTION",
  "ADJUSTMENT",
  "RESET",
  "RESHARPENING",
  "REFURBISHMENT",
]);

function filterDemoTools(query: ListToolsQuery): ToolListResponse {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const filtered = DEMO_TOOLS.filter((t) => {
    if (query.status === undefined && query.includeArchived !== true && t.archivedAt !== null) {
      return false;
    }
    if (query.status && query.status !== "ALL" && t.status !== query.status) return false;
    if (query.subType && t.subType !== query.subType) return false;
    if (query.substrate && t.substrate !== query.substrate) return false;
    if (query.coating && t.coating !== query.coating) return false;
    if (query.coolant && t.coolant !== query.coolant) return false;
    if (query.isoGroup && !(t.isoGroups ?? []).includes(query.isoGroup)) return false;
    if (query.toolCondition && t.toolCondition !== query.toolCondition) return false;
    if (query.lifeStatus === "LOW" && t.lifeStatus !== "LOW") return false;
    if (query.lifeStatus === "EXHAUSTED" && t.lifeStatus !== "EXHAUSTED") return false;
    if (search) {
      const hay = [t.toolCode, t.toolName, t.serialNumber ?? ""].join(" ").toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "remainingLifeHours") {
      const diff = Number(a.remainingLifeHours) - Number(b.remainingLifeHours);
      return sortOrder === "asc" ? diff : -diff;
    }
    const cmp = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""));
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items: ToolListItemDto[] = sorted.slice(start, start + limit).map((t) => ({
    id: t.id,
    toolCode: t.toolCode,
    toolName: t.toolName,
    serialNumber: t.serialNumber,
    subType: t.subType,
    d1Mm: t.d1Mm,
    rMm: t.rMm,
    flutes: t.flutes,
    apMaxMm: t.apMaxMm,
    lReachMm: t.lReachMm,
    d2ShankMm: t.d2ShankMm,
    oalMm: t.oalMm,
    substrate: t.substrate,
    coating: t.coating,
    coolant: t.coolant,
    isoGroups: t.isoGroups,
    remainingLifeHours: t.remainingLifeHours,
    lifeStatus: t.lifeStatus,
    toolCondition: t.toolCondition,
    status: t.status,
    createdAt: t.createdAt,
  }));

  return { items, pagination: { page, limit, totalItems, totalPages } };
}

export function useToolsQuery(queryParams: ListToolsQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadTools(role);
  const query = useQuery<ToolListResponse>({
    queryKey: erpKeys.tools(queryParams),
    queryFn: () => toolsApi.list(queryParams),
    enabled: isAuthenticated && canRead,
    placeholderData: (prev) => prev,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: filterDemoTools(queryParams),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useToolQuery(toolId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadTools(role);
  const query = useQuery<ToolDetailDto>({
    queryKey: erpKeys.tool(toolId),
    queryFn: () => toolsApi.getById(toolId),
    enabled: isAuthenticated && canRead && Boolean(toolId),
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEMO_TOOLS.find((t) => t.id === toolId),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useToolLifeHistoryQuery(
  toolId: string,
  queryParams: ListToolHistoryQuery = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadTools(role);
  const query = useQuery<ToolHistoryListResponse>({
    queryKey: erpKeys.toolLifeHistory(toolId, queryParams),
    queryFn: () => toolsApi.listLifeHistory(toolId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(toolId),
  });

  if (!isAuthenticated) {
    const items = (DEMO_TOOL_HISTORY[toolId] ?? []).filter((e) =>
      LIFE_HISTORY_TYPES.has(e.eventType),
    );
    return {
      ...query,
      data: {
        items,
        pagination: { page: 1, limit: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useToolResharpeningHistoryQuery(
  toolId: string,
  queryParams: ListToolHistoryQuery = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadTools(role);
  const query = useQuery<ToolHistoryListResponse>({
    queryKey: erpKeys.toolResharpeningHistory(toolId, queryParams),
    queryFn: () => toolsApi.listResharpeningHistory(toolId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(toolId),
  });

  if (!isAuthenticated) {
    const items = (DEMO_TOOL_HISTORY[toolId] ?? []).filter(
      (e) => e.eventType === "RESHARPENING" || e.eventType === "REFURBISHMENT",
    );
    return {
      ...query,
      data: {
        items,
        pagination: { page: 1, limit: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useToolHistoryQuery(toolId: string, queryParams: ListToolHistoryQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadTools(role);
  const query = useQuery<ToolHistoryListResponse>({
    queryKey: erpKeys.toolHistory(toolId, queryParams),
    queryFn: () => toolsApi.listHistory(toolId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(toolId),
  });

  if (!isAuthenticated) {
    const items = DEMO_TOOL_HISTORY[toolId] ?? [];
    return {
      ...query,
      data: {
        items,
        pagination: { page: 1, limit: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateToolMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateToolRequest) => toolsApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
    },
  });
}

export function useUpdateToolMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: UpdateToolRequest }) =>
      toolsApi.update(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useRetireToolMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (toolId: string) => toolsApi.retire(toolId),
    onSuccess: (_data, toolId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useUpdateToolConditionMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: UpdateToolConditionRequest }) =>
      toolsApi.updateCondition(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useUpdateToolStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: UpdateToolStatusRequest }) =>
      toolsApi.updateStatus(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useConsumeToolLifeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: ConsumeToolLifeRequest }) =>
      toolsApi.consumeLife(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useAdjustToolLifeMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: AdjustToolLifeRequest }) =>
      toolsApi.adjustLife(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

export function useCreateToolResharpeningMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ toolId, body }: { toolId: string; body: CreateToolResharpeningRequest }) =>
      toolsApi.createResharpening(toolId, body),
    onSuccess: (_data, { toolId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "tools"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.tool(toolId) });
    },
  });
}

const WORK_ORDER_READ_ROLES: Role[] = [
  "owner",
  "admin",
  "planner",
  "shopfloor",
  "qc",
  "dispatch",
];
const WORK_ORDER_MANAGE_ROLES: Role[] = ["owner", "admin"];
const WORK_ORDER_CUSTOMER_VISIBLE_ROLES: Role[] = ["owner", "admin", "dispatch"];

export function canReadWorkOrders(role: Role): boolean {
  return WORK_ORDER_READ_ROLES.includes(role);
}

export function canManageWorkOrders(role: Role): boolean {
  return WORK_ORDER_MANAGE_ROLES.includes(role);
}

export function canViewWorkOrderCustomer(role: Role): boolean {
  return WORK_ORDER_CUSTOMER_VISIBLE_ROLES.includes(role);
}

function filterDemoWorkOrders(
  query: ListWorkOrdersQuery,
  includeCustomerData: boolean,
): WorkOrderListResponse {
  const page = query.page ?? 1;
  const limit = query.limit ?? 20;
  const search = query.search?.trim().toLowerCase() ?? "";
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const filtered = DEMO_WORK_ORDERS.filter((wo) => {
    if (query.status && query.status !== "ALL" && wo.status !== query.status) return false;
    if (query.priority && !wo.parts.some((p) => p.priority === query.priority)) return false;
    if (includeCustomerData && query.customerId && wo.customerId !== query.customerId) return false;
    if (
      (query.dueFrom || query.dueTo) &&
      !wo.parts.some((p) => {
        if (query.dueFrom && p.dueDate < query.dueFrom) return false;
        if (query.dueTo && p.dueDate > query.dueTo) return false;
        return true;
      })
    ) {
      return false;
    }
    if (search) {
      const hay = [
        wo.workOrderNumber,
        wo.title ?? "",
        ...(includeCustomerData ? [wo.customerPoNumber ?? "", wo.customer?.customerName ?? ""] : []),
        ...wo.parts.map((p) => p.partNumber),
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const cmp = String(a[sortBy] ?? "").localeCompare(String(b[sortBy] ?? ""));
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const totalItems = sorted.length;
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);
  const start = (page - 1) * limit;
  const items: WorkOrderListItemDto[] = sorted.slice(start, start + limit).map((wo) => {
    const partPrioritySummary = { strict: 0, flexible: 0, urgent: 0 };
    let earliestPartDueDate: string | null = null;
    for (const part of wo.parts) {
      if (part.priority === "STRICT") partPrioritySummary.strict += 1;
      else if (part.priority === "FLEXIBLE") partPrioritySummary.flexible += 1;
      else if (part.priority === "URGENT") partPrioritySummary.urgent += 1;

      if (earliestPartDueDate === null || part.dueDate < earliestPartDueDate) {
        earliestPartDueDate = part.dueDate;
      }
    }
    return {
      id: wo.id,
      workOrderNumber: wo.workOrderNumber,
      customerId: includeCustomerData ? wo.customerId : null,
      customer: includeCustomerData ? wo.customer : null,
      title: wo.title,
      customerPoNumber: includeCustomerData ? wo.customerPoNumber : null,
      orderDate: wo.orderDate,
      dueDate: wo.dueDate,
      status: wo.status,
      partCount: wo.parts.length,
      partPrioritySummary,
      earliestPartDueDate,
      createdAt: wo.createdAt,
      updatedAt: wo.updatedAt,
    };
  });

  return { items, pagination: { page, limit, totalItems, totalPages } };
}

function buildDemoWorkOrderSummary(): WorkOrderSummaryDto {
  const today = new Date().toISOString().slice(0, 10);
  const nonCancelledParts = DEMO_WORK_ORDERS.filter((wo) => wo.status !== "CANCELLED").flatMap(
    (wo) => wo.parts,
  );
  return {
    total: DEMO_WORK_ORDERS.length,
    byStatus: {
      draft: DEMO_WORK_ORDERS.filter((wo) => wo.status === "DRAFT").length,
      released: DEMO_WORK_ORDERS.filter((wo) => wo.status === "RELEASED").length,
      cancelled: DEMO_WORK_ORDERS.filter((wo) => wo.status === "CANCELLED").length,
    },
    byPriority: {
      strict: nonCancelledParts.filter((p) => p.priority === "STRICT").length,
      flexible: nonCancelledParts.filter((p) => p.priority === "FLEXIBLE").length,
      urgent: nonCancelledParts.filter((p) => p.priority === "URGENT").length,
    },
    overdueCount: nonCancelledParts.filter((p) => p.dueDate < today).length,
  };
}

export function useWorkOrdersQuery(queryParams: ListWorkOrdersQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadWorkOrders(role);
  const includeCustomerData = canViewWorkOrderCustomer(role);
  const query = useQuery<WorkOrderListResponse>({
    queryKey: erpKeys.workOrders(queryParams),
    queryFn: () => workOrdersApi.list(queryParams),
    enabled: isAuthenticated && canRead,
    placeholderData: (prev) => prev,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: filterDemoWorkOrders(queryParams, includeCustomerData),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useWorkOrderSummaryQuery() {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadWorkOrders(role);
  const query = useQuery<WorkOrderSummaryDto>({
    queryKey: erpKeys.workOrdersSummary,
    queryFn: () => workOrdersApi.summary(),
    enabled: isAuthenticated && canRead,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: buildDemoWorkOrderSummary(),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useWorkOrderQuery(workOrderId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadWorkOrders(role);
  const includeCustomerData = canViewWorkOrderCustomer(role);
  const query = useQuery<WorkOrderDetailDto>({
    queryKey: erpKeys.workOrder(workOrderId),
    queryFn: () => workOrdersApi.getById(workOrderId),
    enabled: isAuthenticated && canRead && Boolean(workOrderId),
  });

  if (!isAuthenticated) {
    const demoWo = DEMO_WORK_ORDERS.find((wo) => wo.id === workOrderId);
    const redactedDemoWo =
      demoWo && !includeCustomerData
        ? {
            ...demoWo,
            customerId: null,
            customer: null,
            customerPoNumber: null,
            customerPoDate: null,
          }
        : demoWo;
    return {
      ...query,
      data: redactedDemoWo,
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useWorkOrderPartsQuery(
  workOrderId: string,
  queryParams: ListWorkOrderPartsQuery = {},
) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadWorkOrders(role);
  const query = useQuery<WorkOrderPartListResponse>({
    queryKey: erpKeys.workOrderParts(workOrderId, queryParams),
    queryFn: () => workOrdersApi.listParts(workOrderId, queryParams),
    enabled: isAuthenticated && canRead && Boolean(workOrderId),
  });

  if (!isAuthenticated) {
    const items = DEMO_WORK_ORDERS.find((wo) => wo.id === workOrderId)?.parts ?? [];
    return {
      ...query,
      data: {
        items,
        pagination: { page: 1, limit: 20, totalItems: items.length, totalPages: items.length ? 1 : 0 },
      },
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateWorkOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateWorkOrderRequest) => workOrdersApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
    },
  });
}

export function useUpdateWorkOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workOrderId, body }: { workOrderId: string; body: UpdateWorkOrderRequest }) =>
      workOrdersApi.update(workOrderId, body),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
    },
  });
}

export function useReleaseWorkOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workOrderId, body }: { workOrderId: string; body?: ReleaseWorkOrderRequest }) =>
      workOrdersApi.release(workOrderId, body),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
      void queryClient.invalidateQueries({ queryKey: ["erp", "production-plans"] });
    },
  });
}

export function useCancelWorkOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workOrderId, body }: { workOrderId: string; body: CancelWorkOrderRequest }) =>
      workOrdersApi.cancel(workOrderId, body),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
      void queryClient.invalidateQueries({ queryKey: ["erp", "production-plans"] });
    },
  });
}

export function useAddWorkOrderPartMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workOrderId, body }: { workOrderId: string; body: CreateWorkOrderPartRequest }) =>
      workOrdersApi.addPart(workOrderId, body),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
    },
  });
}

export function useUpdateWorkOrderPartMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      workOrderId,
      partId,
      body,
    }: {
      workOrderId: string;
      partId: string;
      body: UpdateWorkOrderPartRequest;
    }) => workOrdersApi.updatePart(workOrderId, partId, body),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
    },
  });
}

export function useRemoveWorkOrderPartMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ workOrderId, partId }: { workOrderId: string; partId: string }) =>
      workOrdersApi.removePart(workOrderId, partId),
    onSuccess: (_data, { workOrderId }) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "work-orders"] });
      void queryClient.invalidateQueries({ queryKey: erpKeys.workOrder(workOrderId) });
    },
  });
}
