import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import { COMPANY } from "@/data/company";
import { DEVICES, SESSIONS, USERS } from "@/data/security";
import { authApi, companiesApi, devicesApi, sessionsApi, usersApi } from "@/lib/api-client";
import {
  mapDeviceDtoToDevice,
  mapSessionDtoToSession,
  mapUserRecordToErpUser,
  type ChangePasswordRequest,
  type CompanyDto,
  type CreateUserRequest,
  type ListDevicesQuery,
  type TransferOwnershipRequest,
  type UpdateCompanyRequest,
  type UpdateUserRoleRequest,
} from "@/types/api";
import type { Device, ErpUser, Session } from "@/types/erp";

export const erpKeys = {
  company: ["erp", "company"] as const,
  users: ["erp", "users"] as const,
  user: (id: string) => ["erp", "users", id] as const,
  devices: (query?: ListDevicesQuery) => ["erp", "devices", query ?? {}] as const,
  pendingDevices: ["erp", "devices", "pending"] as const,
  device: (id: string) => ["erp", "devices", "detail", id] as const,
  sessions: ["erp", "sessions"] as const,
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
