import type { Device, DeviceStatus, ErpUser, Role, Session } from "@/types/erp";

export type RoleId = 1 | 2 | 3 | 4 | 5 | 6;

const ROLE_BY_ID: Record<RoleId, Role> = {
  1: "owner",
  2: "admin",
  3: "planner",
  4: "shopfloor",
  5: "qc",
  6: "dispatch",
};

const ID_BY_ROLE: Record<Role, RoleId> = {
  owner: 1,
  admin: 2,
  planner: 3,
  shopfloor: 4,
  qc: 5,
  dispatch: 6,
};

export function roleIdToRole(roleId: number): Role {
  return ROLE_BY_ID[roleId as RoleId] ?? "shopfloor";
}

export function roleToRoleId(role: Role): RoleId {
  return ID_BY_ROLE[role];
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  message?: string;
  data: T;
}

export interface ApiValidationDetail {
  path: string;
  message: string;
}

export interface ApiErrorEnvelope {
  success: false;
  error: {
    message: string;
    details?: { code?: string;[key: string]: unknown } | ApiValidationDetail[];
  };
}

export interface WebAuthnCredentialDescriptorJSON {
  id: string;
  type: "public-key";
  transports?: string[];
}

export interface PublicKeyCredentialCreationOptionsJSON {
  challenge: string;
  rp: { name: string; id?: string };
  user: { id: string; name: string; displayName: string };
  pubKeyCredParams: Array<{ alg: number; type: "public-key" }>;
  timeout?: number;
  attestation?: AttestationConveyancePreference;
  excludeCredentials?: WebAuthnCredentialDescriptorJSON[];
  authenticatorSelection?: AuthenticatorSelectionCriteria;
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface PublicKeyCredentialRequestOptionsJSON {
  challenge: string;
  rpId?: string;
  timeout?: number;
  userVerification?: UserVerificationRequirement;
  allowCredentials?: WebAuthnCredentialDescriptorJSON[];
  extensions?: AuthenticationExtensionsClientInputs;
}

export interface RegistrationResponseJSON {
  id: string;
  rawId: string;
  type: "public-key";
  authenticatorAttachment?: string;
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
  response: {
    clientDataJSON: string;
    attestationObject: string;
    transports?: string[];
  };
}

export interface AuthenticationResponseJSON {
  id: string;
  rawId: string;
  type: "public-key";
  authenticatorAttachment?: string;
  clientExtensionResults: AuthenticationExtensionsClientOutputs;
  response: {
    clientDataJSON: string;
    authenticatorData: string;
    signature: string;
    userHandle?: string;
  };
}

export interface AuthUserSummary {
  id: string;
  fullName: string;
  roleId: RoleId;
  email?: string;
}

export interface AuthMeDto {
  id: string;
  email: string | null;
  companyId: string;
  roleId: RoleId;
  permissions: string[];
  deviceId: string;
  sessionId: string;
}

export interface RegisterCompanyRequest {
  companyName: string;
  companySlug: string;
  industry?: string;
  address?: string;
  phone?: string;
  companyEmail?: string;
  fullName: string;
  email: string;
  password: string;
}

export interface RegisterCompanyResponse {
  status: "DEVICE_ENROLLMENT_REQUIRED";
  onboardingRequired: true;
  enrollmentToken: string;
  registrationOptions: PublicKeyCredentialCreationOptionsJSON;
  expiresAt: string;
  company: {
    id: string;
    name: string;
    slug: string;
  };
  user: {
    id: string;
    fullName: string;
    email: string;
    roleId: 1;
  };
}

export type LoginRequest =
  | { email: string; password: string }
  | { companySlug: string; username: string; password: string };

export type LoginResponse =
  | {
    status: "WEBAUTHN_REQUIRED";
    authChallengeToken: string;
    authenticationOptions: PublicKeyCredentialRequestOptionsJSON;
    expiresAt: string;
    user: AuthUserSummary;
  }
  | {
    status: "DEVICE_REGISTRATION_REQUIRED";
    enrollmentToken: string;
    registrationOptions: PublicKeyCredentialCreationOptionsJSON;
    expiresAt: string;
    user: AuthUserSummary;
  };

export interface RefreshResponse {
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  deviceId: string;
  user: AuthUserSummary;
}

export interface LogoutResponse {
  loggedOut: boolean;
}

export interface LogoutAllResponse {
  loggedOutAll: boolean;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface ChangePasswordResponse {
  changed: boolean;
}

export type EnrollmentSessionRequest =
  | { email: string; password: string; deviceName?: string }
  | { companySlug: string; username: string; password: string; deviceName?: string };

export interface EnrollmentSessionResponse {
  status: "DEVICE_ENROLLMENT_REQUIRED";
  enrollmentToken: string;
  registrationOptions: PublicKeyCredentialCreationOptionsJSON;
  expiresAt: string;
  user: AuthUserSummary;
}

export interface RegistrationOptionsRequest {
  deviceName?: string;
}

export interface RegistrationOptionsResponse {
  options: PublicKeyCredentialCreationOptionsJSON;
  challengeType: "ONBOARDING_REGISTRATION" | "DEVICE_REGISTRATION";
  expiresAt: string;
}

export interface RegistrationVerifyRequest {
  deviceName?: string;
  response: RegistrationResponseJSON;
}

export interface DeviceUserDto {
  id: string;
  fullName: string;
  email: string | null;
  username: string | null;
  roleId: RoleId;
  isActive: boolean;
}

export interface DeviceSummaryDto {
  id: string;
  companyId: string;
  userId: string;
  credentialId: string;
  counter: number;
  deviceName: string;
  authenticatorType: string;
  credentialBackedUp: boolean;
  transports: string[];
  status: DeviceStatus;
  trustedViaOnboarding: boolean;
  approvedBy: string | null;
  approvedAt: string | null;
  rejectedBy: string | null;
  rejectedAt: string | null;
  revokedBy: string | null;
  revokedAt: string | null;
  registeredAt: string;
  lastUsedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user: DeviceUserDto;
}

export type RegistrationVerifyResponse =
  | {
    status: "APPROVED";
    trustedViaOnboarding: true;
    device: DeviceSummaryDto;
    accessToken: string;
    expiresIn: number;
    sessionId: string;
    user: AuthUserSummary;
  }
  | {
    status: "PENDING";
    trustedViaOnboarding: false;
    device: DeviceSummaryDto;
  };

export interface AuthenticationOptionsResponse {
  options: PublicKeyCredentialRequestOptionsJSON;
  expiresAt: string;
}

export interface AuthenticationVerifyRequest {
  response: AuthenticationResponseJSON;
}

export interface AuthenticationVerifyResponse {
  accessToken: string;
  expiresIn: number;
  sessionId: string;
  deviceId: string;
  user: AuthUserSummary;
}

export interface ListDevicesQuery {
  status?: DeviceStatus;
  userId?: string;
}

export interface SessionDto {
  id: string;
  deviceId: string;
  status: "ACTIVE" | "EXPIRED" | "REVOKED";
  userAgent: string | null;
  ipAddress: string | null;
  lastActivityAt: string;
  expiresAt: string;
  createdAt: string;
  isCurrent: boolean;
  device: {
    id: string;
    deviceName: string;
    authenticatorType: string;
    status: DeviceStatus;
  };
}

export interface RevokeSessionResponse {
  revokedSessionId: string;
  isCurrentSession: boolean;
}

export interface CompanyDto {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateCompanyRequest {
  name?: string;
  industry?: string | null;
  address?: string | null;
  phone?: string | null;
  email?: string | null;
}

export interface UserPublicRecord {
  id: string;
  companyId: string;
  roleId: RoleId;
  email: string | null;
  username: string | null;
  fullName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export type CreateUserRequest =
  | { roleId: 2; fullName: string; email: string; password: string }
  | { roleId: 3 | 4 | 5 | 6; fullName: string; username: string; password: string };

export interface UpdateUserRoleRequest {
  roleId: RoleId;
  email?: string;
  username?: string;
}

export interface TransferOwnershipRequest {
  newOwnerId: string;
  newOwnerEmail: string;
}

export interface TransferOwnershipResponse {
  previousOwnerId: string;
  newOwnerId: string;
  roleId: 1;
}

export type CustomerType = "COMPANY" | "INDIVIDUAL";
export type CustomerStatus = "ACTIVE" | "INACTIVE";
export type CustomerSortBy = "customerName" | "customerCode" | "createdAt" | "updatedAt";

export interface CustomerAddressDto {
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  stateCode: string | null;
  postalCode: string | null;
  country: string | null;
}

export interface CustomerAddressInput {
  addressLine1?: string | null | undefined;
  addressLine2?: string | null | undefined;
  city?: string | null | undefined;
  district?: string | null | undefined;
  state?: string | null | undefined;
  stateCode?: string | null | undefined;
  postalCode?: string | null | undefined;
  country?: string | null | undefined;
}

export interface CustomerListItemDto {
  id: string;
  customerCode: string;
  customerName: string;
  displayName: string | null;
  customerType: CustomerType;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  state: string | null;
  gstin: string | null;
  status: CustomerStatus;
  createdAt: string;
}

export interface CustomerDetailDto {
  id: string;
  companyId: string;
  customerCode: string;
  customerName: string;
  customerType: CustomerType;
  displayName: string | null;
  contactPerson: string | null;
  email: string | null;
  phone: string | null;
  alternatePhone: string | null;
  website: string | null;
  gstin: string | null;
  pan: string | null;
  billingAddress: CustomerAddressDto;
  shippingAddress: CustomerAddressDto;
  notes: string | null;
  status: CustomerStatus;
  archivedAt: string | null;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerListPagination {
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export interface CustomerListResponse {
  items: CustomerListItemDto[];
  pagination: CustomerListPagination;
}

export interface ListCustomersQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: CustomerStatus | "ALL" | undefined;
  customerType?: CustomerType | undefined;
  city?: string | undefined;
  state?: string | undefined;
  gstin?: string | undefined;
  sortBy?: CustomerSortBy | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface CreateCustomerRequest {
  customerName: string;
  customerType?: CustomerType | undefined;
  displayName?: string | null | undefined;
  contactPerson?: string | null | undefined;
  email?: string | null | undefined;
  phone?: string | null | undefined;
  alternatePhone?: string | null | undefined;
  website?: string | null | undefined;
  gstin?: string | null | undefined;
  pan?: string | null | undefined;
  billingAddress?: CustomerAddressInput | null | undefined;
  shippingAddress?: CustomerAddressInput | null | undefined;
  notes?: string | null | undefined;
}

export interface UpdateCustomerRequest extends Partial<CreateCustomerRequest> {
  status?: CustomerStatus | undefined;
}

export type MachineType =
  | "VMC"
  | "HMC"
  | "CNC_MILLING"
  | "CNC_LATHE"
  | "WIRE_EDM"
  | "EDM"
  | "SURFACE_GRINDING"
  | "CYLINDRICAL_GRINDING"
  | "DRILLING"
  | "BORING"
  | "LASER_CUTTING"
  | "OTHER";

export type MachineCategory =
  | "MILLING"
  | "TURNING"
  | "EDM"
  | "GRINDING"
  | "DRILLING"
  | "BORING"
  | "FABRICATION"
  | "OTHER";

export type MachineStatus =
  | "ACTIVE"
  | "INACTIVE"
  | "UNDER_MAINTENANCE"
  | "BREAKDOWN"
  | "DECOMMISSIONED";

export type MachineSortField =
  | "machineCode"
  | "machineName"
  | "machineType"
  | "createdAt"
  | "updatedAt";

export type MaintenanceType =
  | "PREVENTIVE"
  | "BREAKDOWN"
  | "REPAIR"
  | "INSPECTION"
  | "OTHER";

export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

export interface MachineSpecificationsDto {
  schemaVersion: number;
  axes?: number | null | undefined;
  xTravelMm?: number | null | undefined;
  yTravelMm?: number | null | undefined;
  zTravelMm?: number | null | undefined;
  spindleMaxRpm?: number | null | undefined;
  tableSizeMm?: string | null | undefined;
  maxWorkpieceWeightKg?: number | null | undefined;
  controllerBrand?: string | null | undefined;
  controllerModel?: string | null | undefined;
  toolMagazineCapacity?: number | null | undefined;
  chuckSizeMm?: number | null | undefined;
  swingDiameterMm?: number | null | undefined;
  maxTurningLengthMm?: number | null | undefined;
  wireDiameterMm?: number | null | undefined;
  powerRatingKw?: number | null | undefined;
  coolantType?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface MachineMaintenanceSummaryDto {
  totalRecords: number;
  openCount: number;
  inProgressCount: number;
  completedCount: number;
  latestReportedAt: string | null;
}

export interface MachineListItemDto {
  id: string;
  machineCode: string;
  machineName: string;
  machineType: MachineType;
  machineCategory: MachineCategory | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  locationName: string | null;
  specifications: MachineSpecificationsDto | null;
  status: MachineStatus;
  createdAt: string;
}

export interface MachineDetailDto {
  id: string;
  companyId: string;
  machineCode: string;
  machineName: string;
  machineType: MachineType;
  machineCategory: MachineCategory | null;
  manufacturer: string | null;
  model: string | null;
  serialNumber: string | null;
  description: string | null;
  specifications: MachineSpecificationsDto | null;
  locationName: string | null;
  purchaseDate: string | null;
  installationDate: string | null;
  commissioningDate: string | null;
  warrantyStartDate: string | null;
  warrantyEndDate: string | null;
  purchaseReference: string | null;
  purchaseCost: string | null;
  currencyCode: string | null;
  status: MachineStatus;
  notes: string | null;
  archivedAt: string | null;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
  maintenanceSummary?: MachineMaintenanceSummaryDto | undefined;
}

export interface MachineStatusHistoryDto {
  id: string;
  companyId: string;
  machineId: string;
  previousStatus: MachineStatus | null;
  newStatus: MachineStatus;
  reason: string | null;
  notes: string | null;
  changedById: string | null;
  changedAt: string;
}

export interface MachineMaintenanceDto {
  id: string;
  companyId: string;
  machineId: string;
  maintenanceType: MaintenanceType;
  title: string;
  description: string | null;
  reportedAt: string;
  startedAt: string | null;
  completedAt: string | null;
  reportedById: string | null;
  updatedById: string | null;
  downtimeMinutes: number | null;
  cost: string | null;
  currencyCode: string | null;
  nextMaintenanceDate: string | null;
  status: MaintenanceStatus;
  resolutionNotes: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MachineListResponse {
  items: MachineListItemDto[];
  pagination: CustomerListPagination;
}

export interface MachineStatusHistoryListResponse {
  items: MachineStatusHistoryDto[];
  pagination: CustomerListPagination;
}

export interface MachineMaintenanceListResponse {
  items: MachineMaintenanceDto[];
  pagination: CustomerListPagination;
}

export interface ListMachinesQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  machineType?: MachineType | undefined;
  machineCategory?: MachineCategory | undefined;
  manufacturer?: string | undefined;
  locationName?: string | undefined;
  status?: MachineStatus | "ALL" | undefined;
  includeArchived?: boolean | undefined;
  sortBy?: MachineSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListStatusHistoryQuery {
  page?: number | undefined;
  limit?: number | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListMaintenanceQuery {
  page?: number | undefined;
  limit?: number | undefined;
  maintenanceType?: MaintenanceType | undefined;
  status?: MaintenanceStatus | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface CreateMachineRequest {
  machineName: string;
  machineType: MachineType;
  machineCategory?: MachineCategory | null | undefined;
  manufacturer?: string | null | undefined;
  model?: string | null | undefined;
  serialNumber?: string | null | undefined;
  description?: string | null | undefined;
  specifications?: Partial<MachineSpecificationsDto> | null | undefined;
  locationName?: string | null | undefined;
  purchaseDate?: string | null | undefined;
  installationDate?: string | null | undefined;
  commissioningDate?: string | null | undefined;
  warrantyStartDate?: string | null | undefined;
  warrantyEndDate?: string | null | undefined;
  purchaseReference?: string | null | undefined;
  purchaseCost?: string | null | undefined;
  currencyCode?: string | null | undefined;
  notes?: string | null | undefined;
}

export type UpdateMachineRequest = Partial<CreateMachineRequest>;

export interface UpdateMachineStatusRequest {
  status: MachineStatus;
  reason?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface RestoreMachineRequest {
  reason?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface CreateMaintenanceRequest {
  maintenanceType: MaintenanceType;
  title: string;
  description?: string | null | undefined;
  reportedAt?: string | null | undefined;
  startedAt?: string | null | undefined;
  completedAt?: string | null | undefined;
  downtimeMinutes?: number | null | undefined;
  cost?: string | null | undefined;
  currencyCode?: string | null | undefined;
  nextMaintenanceDate?: string | null | undefined;
  status?: MaintenanceStatus | undefined;
  resolutionNotes?: string | null | undefined;
  notes?: string | null | undefined;
}

export type UpdateMaintenanceRequest = Partial<Omit<CreateMaintenanceRequest, "reportedAt">>;

  export type ToolSubType =
  | "END_MILL"
  | "FACE_MILL"
  | "BALL_NOSE"
  | "DRILL"
  | "REAMER"
  | "TAP"
  | "BORING_BAR"
  | "TURNING_INSERT"
  | "MILLING_INSERT"
  | "THREADING_TOOL"
  | "CHAMFER_MILL"
  | "OTHER";

export type ToolSubstrate =
  | "CARBIDE"
  | "HSS"
  | "COBALT_HSS"
  | "CERMET"
  | "CERAMIC"
  | "CBN"
  | "PCD"
  | "OTHER";

export type ToolCoating =
  | "UNCOATED"
  | "TIN"
  | "TICN"
  | "TIALN"
  | "ALTIN"
  | "ALCRN"
  | "DLC"
  | "DIAMOND"
  | "OTHER";

  export type ToolCoolant = "YES" | "NO" | "THROUGH_SPINDLE" | "FLOOD" | "MIST";
export type IsoGroup = "P" | "M" | "K" | "N" | "S" | "H";

export type ToolCondition = "NEW" | "USED" | "RESHARPENED" | "REFURBISHED" | "DAMAGED";
export type ToolStatus =
  | "AVAILABLE"
  | "IN_USE"
  | "UNDER_RESHARPENING"
  | "DAMAGED"
  | "RETIRED"
  | "LOST";
export type ToolSortField =
  | "toolCode"
  | "toolName"
  | "subType"
  | "remainingLifeHours"
  | "toolCondition"
  | "status"
  | "createdAt"
  | "updatedAt";
export type ToolLifeStatusFilter = "ALL" | "LOW" | "EXHAUSTED";
export type ComputedLifeStatus = "HEALTHY" | "LOW" | "EXHAUSTED";

export type ToolHistoryEventType =
  | "REGISTRATION"
  | "CONSUMPTION"
  | "ADJUSTMENT"
  | "RESET"
  | "CONDITION_CHANGE"
  | "STATUS_CHANGE"
  | "RESHARPENING"
  | "REFURBISHMENT"
  | "RETIREMENT"
  | "ALLOCATION"
  | "RELEASE";
export type ToolAdjustmentType = "INCREASE" | "DECREASE" | "SET";
export type ToolServiceType = "RESHARPENING" | "REFURBISHMENT";

export interface ToolListItemDto {
  id: string;
  toolCode: string;
  toolName: string;
  serialNumber: string | null;
  subType: ToolSubType;
  d1Mm: string | null;
  rMm: string | null;
  flutes: number | null;
  apMaxMm: string | null;
  lReachMm: string | null;
  d2ShankMm: string | null;
  oalMm: string | null;
  substrate: ToolSubstrate | null;
  coating: ToolCoating | null;
  coolant: ToolCoolant | null;
  isoGroups: IsoGroup[] | null;
  remainingLifeHours: string;
  lifeStatus: ComputedLifeStatus;
  toolCondition: ToolCondition;
  status: ToolStatus;
  createdAt: string;
}

export interface ToolDetailDto {
  id: string;
  companyId: string;
  toolCode: string;
  toolName: string;
  serialNumber: string | null;
  subType: ToolSubType;
  d1Mm: string | null;
  rMm: string | null;
  flutes: number | null;
  apMaxMm: string | null;
  lReachMm: string | null;
  d2ShankMm: string | null;
  oalMm: string | null;
  substrate: ToolSubstrate | null;
  coating: ToolCoating | null;
  helixDeg: string | null;
  coolant: ToolCoolant | null;
  isoGroups: IsoGroup[] | null;
  remainingLifeHours: string;
  lifeStatus: ComputedLifeStatus;
  toolCondition: ToolCondition;
  status: ToolStatus;
  createdBy: string | null;
  updatedBy: string | null;
  notes: string | null;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ToolHistoryDto {
  id: string;
  companyId: string;
  toolId: string;
  toolAllocationId: string | null;
  eventType: ToolHistoryEventType;
  eventDate: string;
  actualUsageHours: string | null;
  remainingLifeBefore: string | null;
  remainingLifeAfter: string | null;
  employeeId: string | null;
  performedByEmployeeId: string | null;
  conditionBefore: ToolCondition | null;
  conditionAfter: ToolCondition | null;
  statusBefore: ToolStatus | null;
  statusAfter: ToolStatus | null;
  serviceProvider: string | null;
  cost: string | null;
  currencyCode: string | null;
  reference: string | null;
  sourceId: string | null;
  remarks: string | null;
  createdAt: string;
}

export interface ToolListResponse {
  items: ToolListItemDto[];
  pagination: CustomerListPagination;
}

export interface ToolHistoryListResponse {
  items: ToolHistoryDto[];
  pagination: CustomerListPagination;
}

export interface ListToolsQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  subType?: ToolSubType | undefined;
  substrate?: ToolSubstrate | undefined;
  coating?: ToolCoating | undefined;
  coolant?: ToolCoolant | undefined;
  isoGroup?: IsoGroup | undefined;
  toolCondition?: ToolCondition | undefined;
  status?: ToolStatus | "ALL" | undefined;
  lifeStatus?: ToolLifeStatusFilter | undefined;
  lowLifeHoursThreshold?: number | undefined;
  includeArchived?: boolean | undefined;
  sortBy?: ToolSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListToolHistoryQuery {
  page?: number | undefined;
  limit?: number | undefined;
  eventType?: ToolHistoryEventType | undefined;
  fromDate?: string | undefined;
  toDate?: string | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface CreateToolRequest {
  toolName: string;
  serialNumber?: string | null | undefined;
  subType: ToolSubType;
  d1Mm?: string | null | undefined;
  rMm?: string | null | undefined;
  flutes?: number | null | undefined;
  apMaxMm?: string | null | undefined;
  lReachMm?: string | null | undefined;
  d2ShankMm?: string | null | undefined;
  oalMm?: string | null | undefined;
  substrate?: ToolSubstrate | null | undefined;
  coating?: ToolCoating | null | undefined;
  helixDeg?: string | null | undefined;
  coolant?: ToolCoolant | null | undefined;
  isoGroups?: IsoGroup[] | null | undefined;
  remainingLifeHours?: string | undefined;
  toolCondition?: ToolCondition | undefined;
  notes?: string | null | undefined;
}

export type UpdateToolRequest = Partial<
  Omit<CreateToolRequest, "remainingLifeHours" | "toolCondition">
>;

export interface UpdateToolConditionRequest {
  toolCondition: ToolCondition;
  remarks: string;
}

export interface UpdateToolStatusRequest {
  status: ToolStatus;
  remarks: string;
}

export interface ConsumeToolLifeRequest {
  actualUsageHours: string;
  remarks: string;
  reference?: string | null | undefined;
  sourceId?: string | null | undefined;
  employeeId?: string | null | undefined;
}

export interface AdjustToolLifeRequest {
  adjustmentType: ToolAdjustmentType;
  adjustmentHours: string;
  remarks: string;
}

export interface CreateToolResharpeningRequest {
  serviceType?: ToolServiceType | undefined;
  serviceDate: string;
  serviceProvider?: string | null | undefined;
  cost?: string | null | undefined;
  currencyCode?: string | null | undefined;
  lifeRestoredHours?: string | null | undefined;
  markAvailable?: boolean | undefined;
  remarks: string;
}

export function mapUserRecordToErpUser(u: UserPublicRecord): ErpUser {
  return {
    id: u.id,
    fullName: u.fullName,
    login: u.email ?? u.username ?? u.id,
    email: u.email,
    username: u.username,
    role: roleIdToRole(u.roleId),
    status: u.isActive ? "ACTIVE" : "INACTIVE",
    createdAt: u.createdAt,
    lastLogin: u.lastLoginAt,
  };
}

export function mapDeviceDtoToDevice(d: DeviceSummaryDto): Device {
  const transportsLabel = d.transports.length > 0 ? ` (${d.transports.join(", ")})` : "";
  return {
    id: d.id,
    name: d.deviceName,
    userId: d.userId,
    userName: d.user.fullName,
    role: roleIdToRole(d.user.roleId),
    registeredAt: d.registeredAt,
    lastUsedAt: d.lastUsedAt,
    status: d.status,
    trustedOnboarding: d.trustedViaOnboarding,
    authenticator: `${d.authenticatorType}${transportsLabel}`,
    credentialId: d.credentialId,
    counter: d.counter,
    credentialBackedUp: d.credentialBackedUp,
    transports: d.transports,
    approvedAt: d.approvedAt,
    rejectedAt: d.rejectedAt,
    revokedAt: d.revokedAt,
  };
}

function summarizeUserAgent(ua: string | null): string {
  if (!ua) return "Unknown client";
  if (/Edg\//i.test(ua)) return "Edge";
  if (/Chrome\//i.test(ua)) return "Chrome";
  if (/Firefox\//i.test(ua)) return "Firefox";
  if (/Safari\//i.test(ua)) return "Safari";
  return "Browser";
}

export function mapSessionDtoToSession(s: SessionDto): Session {
  return {
    id: s.id,
    deviceId: s.deviceId,
    device: s.device.deviceName,
    browser: summarizeUserAgent(s.userAgent),
    userAgent: s.userAgent ?? "Not recorded",
    ip: s.ipAddress ?? "—",
    createdAt: s.createdAt,
    lastActivity: s.lastActivityAt,
    expiresAt: s.expiresAt,
    status: s.status,
    current: s.isCurrent,
    authenticatorType: s.device.authenticatorType,
    deviceStatus: s.device.status,
  };
}

