import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { COMPANY } from "@/data/company";
import { DEMO_CUSTOMERS } from "@/data/customers";
import {
  DEMO_MACHINES,
  DEMO_MACHINE_MAINTENANCE,
  DEMO_MACHINE_STATUS_HISTORY,
} from "@/data/machines";
import { DEMO_TOOLS, DEMO_TOOL_HISTORY } from "@/data/tools";
import { DEVICES, SESSIONS, USERS } from "@/data/security";
import {
  authApi,
  companiesApi,
  customersApi,
  devicesApi,
  machinesApi,
  sessionsApi,
  toolsApi,
  usersApi,
} from "@/lib/api-client";
import {
  mapDeviceDtoToDevice,
  mapSessionDtoToSession,
  mapUserRecordToErpUser,
  type AdjustToolLifeRequest,
  type ChangePasswordRequest,
  type CompanyDto,
  type ConsumeToolLifeRequest,
  type CreateCustomerRequest,
  type CreateMachineRequest,
  type CreateMaintenanceRequest,
  type CreateToolRequest,
  type CreateToolResharpeningRequest,
  type CreateUserRequest,
  type CustomerDetailDto,
  type CustomerListItemDto,
  type CustomerListResponse,
  type ListCustomersQuery,
  type ListDevicesQuery,
  type ListMachinesQuery,
  type ListMaintenanceQuery,
  type ListStatusHistoryQuery,
  type ListToolHistoryQuery,
  type ListToolsQuery,
  type MachineDetailDto,
  type MachineListItemDto,
  type MachineListResponse,
  type MachineMaintenanceDto,
  type MachineMaintenanceListResponse,
  type MachineStatusHistoryListResponse,
  type RestoreMachineRequest,
  type ToolDetailDto,
  type ToolHistoryListResponse,
  type ToolListItemDto,
  type ToolListResponse,
  type TransferOwnershipRequest,
  type UpdateCompanyRequest,
  type UpdateCustomerRequest,
  type UpdateMachineRequest,
  type UpdateMachineStatusRequest,
  type UpdateMaintenanceRequest,
  type UpdateToolConditionRequest,
  type UpdateToolRequest,
  type UpdateToolStatusRequest,
  type UpdateUserRoleRequest,
} from "@/types/api";
import type { Device, ErpUser, Role, Session } from "@/types/erp";

export const erpKeys = {
  company: ["erp", "company"] as const,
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
  tools: (query?: ListToolsQuery) => ["erp", "tools", query ?? {}] as const,
  tool: (id: string) => ["erp", "tools", "detail", id] as const,
  toolLifeHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "life-history", query ?? {}] as const,
  toolResharpeningHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "resharpening-history", query ?? {}] as const,
  toolHistory: (id: string, query?: ListToolHistoryQuery) =>
    ["erp", "tools", "detail", id, "history", query ?? {}] as const,
};

const DEMO_COMPANY: CompanyDto = {
  id: "demo-company",
  name: COMPANY.name,
  slug: COMPANY.slug,
  industry: COMPANY.industry,
  address: COMPANY.address,
  phone: COMPANY.phone,
  email: COMPANY.email,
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

const CUSTOMER_READ_ROLES: readonly Role[] = ["owner", "admin", "planner", "dispatch"];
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

  const filtered = DEMO_CUSTOMERS.filter((c) => {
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
  const query = useQuery<CustomerListResponse>({
    queryKey: erpKeys.customers(queryParams),
    queryFn: () => customersApi.list(queryParams),
    enabled: isAuthenticated && canRead,
    placeholderData: (prev) => prev,
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: filterDemoCustomers(queryParams),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCustomerQuery(customerId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadCustomers(role);
  const query = useQuery<CustomerDetailDto>({
    queryKey: erpKeys.customer(customerId),
    queryFn: () => customersApi.getById(customerId),
    enabled: isAuthenticated && canRead && Boolean(customerId),
  });

  if (!isAuthenticated) {
    return {
      ...query,
      data: DEMO_CUSTOMERS.find((c) => c.id === customerId),
      isLoading: false,
      isError: false,
      error: null,
    };
  }
  return query;
}

export function useCreateCustomerMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCustomerRequest) => customersApi.create(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "customers"] });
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
  const locationFilter = query.locationName?.trim().toLowerCase() ?? "";
  const sortBy = query.sortBy ?? "createdAt";
  const sortOrder = query.sortOrder ?? "desc";

  const filtered = DEMO_MACHINES.filter((m) => {
    if (query.status === undefined && query.includeArchived !== true && m.archivedAt !== null) {
      return false;
    }
    if (query.status && query.status !== "ALL" && m.status !== query.status) {
      return false;
    }
    if (query.machineType && m.machineType !== query.machineType) {
      return false;
    }
    if (query.machineCategory && m.machineCategory !== query.machineCategory) {
      return false;
    }
    if (manufacturerFilter && !(m.manufacturer ?? "").toLowerCase().includes(manufacturerFilter)) {
      return false;
    }
    if (locationFilter && !(m.locationName ?? "").toLowerCase().includes(locationFilter)) {
      return false;
    }
    if (search) {
      const hay = [
        m.machineCode,
        m.machineName,
        m.manufacturer ?? "",
        m.model ?? "",
        m.serialNumber ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(search)) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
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
    machineType: m.machineType,
    machineCategory: m.machineCategory,
    manufacturer: m.manufacturer,
    model: m.model,
    serialNumber: m.serialNumber,
    locationName: m.locationName,
    specifications: m.specifications,
    status: m.status,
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

    if(!isAuthenticated) {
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

      if(!isAuthenticated) {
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

          if(!isAuthenticated) {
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
