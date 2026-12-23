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
  timezone?: string;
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
  timezone?: string;
}

export interface UserPreferencesDto {
  userId: string;
  timezone: string | null;
  timeFormat: "24h" | "12h";
  companyTimezone: string;
  effectiveTimezone: string;
}

export interface UpdateUserPreferencesRequest {
  timezone?: string | null;
  timeFormat?: "24h" | "12h";
}

export interface UserPublicRecord {
  id: string;
  companyId: string;
  roleId: RoleId;
  email: string | null;
  username: string | null;
  fullName: string;
  timezone?: string | null;
  timeFormat?: "24h" | "12h";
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

export type MachineSubType =
  | "VMC"
  | "HMC"
  | "FIVE_AXIS_MACHINING_CENTER"
  | "GANTRY_DOUBLE_COLUMN";

export type MachineOperationalStatus = "ACTIVE" | "MAINTENANCE" | "BREAKDOWN";

export type MachineAxesConfiguration =
  | "THREE_AXIS"
  | "THREE_PLUS_ONE"
  | "FIVE_AXIS_SIMULTANEOUS";

export type MachineSpindleTaper =
  | "BT30"
  | "BT40"
  | "BT50"
  | "HSK_A63"
  | "HSK_A100"
  | "HSK_E40"
  | "CAT40"
  | "ISO30";

export type MachineCoolantType =
  | "FLOOD"
  | "THROUGH_SPINDLE_TSC"
  | "AIR_BLAST"
  | "MQL_MIST";

export type MachineControllerBrand =
  | "FANUC"
  | "SIEMENS"
  | "MITSUBISHI"
  | "HAAS"
  | "HEIDENHAIN"
  | "BROTHER"
  | "OTHER";

export type MachineSortField =
  | "machineCode"
  | "machineName"
  | "machineSubtype"
  | "axesConfiguration"
  | "maxSpindleRpm"
  | "spindlePowerKw"
  | "hourlyRate"
  | "operationalStatus"
  | "createdAt"
  | "updatedAt";

export type MaintenanceType =
  | "PREVENTIVE"
  | "BREAKDOWN"
  | "REPAIR"
  | "INSPECTION"
  | "OTHER";

export type MaintenanceStatus = "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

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
  machineSubtype: MachineSubType | null;
  manufacturer: string | null;
  model: string | null;
  shopFloorBay: string | null;
  operationalStatus: MachineOperationalStatus;
  axesConfiguration: MachineAxesConfiguration | null;
  xTravelMm: number | null;
  yTravelMm: number | null;
  zTravelMm: number | null;
  tableLengthMm: number | null;
  tableWidthMm: number | null;
  maxWorkpieceWeightKg: number | null;
  maxSpindleRpm: number | null;
  spindlePowerKw: string | null;
  spindleTaper: MachineSpindleTaper | null;
  atcCapacity: number | null;
  coolantTypes: MachineCoolantType[];
  controllerBrand: MachineControllerBrand | null;
  controllerModel: string | null;
  hourlyRate: string | null;
  serialNumber: string | null;
  customAttributes: Record<string, unknown>;
  specIncomplete: boolean;
  archivedAt: string | null;
  createdAt: string;
}

export interface MachineDetailDto {
  id: string;
  companyId: string;
  machineCode: string;
  machineName: string;
  machineSubtype: MachineSubType | null;
  manufacturer: string | null;
  model: string | null;
  shopFloorBay: string | null;
  operationalStatus: MachineOperationalStatus;
  axesConfiguration: MachineAxesConfiguration | null;
  xTravelMm: number | null;
  yTravelMm: number | null;
  zTravelMm: number | null;
  tableLengthMm: number | null;
  tableWidthMm: number | null;
  maxWorkpieceWeightKg: number | null;
  maxSpindleRpm: number | null;
  spindlePowerKw: string | null;
  spindleTaper: MachineSpindleTaper | null;
  atcCapacity: number | null;
  coolantTypes: MachineCoolantType[];
  controllerBrand: MachineControllerBrand | null;
  controllerModel: string | null;
  hourlyRate: string | null;
  serialNumber: string | null;
  purchaseDate: string | null;
  installDate: string | null;
  warrantyStart: string | null;
  warrantyEnd: string | null;
  purchaseCost: string | null;
  currencyCode: string | null;
  notes: string | null;
  customAttributes: Record<string, unknown>;
  specIncomplete: boolean;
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
  previousStatus: MachineOperationalStatus | null;
  newStatus: MachineOperationalStatus;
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
  machineSubtype?: MachineSubType | undefined;
  operationalStatus?: MachineOperationalStatus | "ALL" | undefined;
  axesConfiguration?: MachineAxesConfiguration | undefined;
  manufacturer?: string | undefined;
  shopFloorBay?: string | undefined;
  spindleTaper?: MachineSpindleTaper | undefined;
  controllerBrand?: MachineControllerBrand | undefined;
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
  machineCode: string;
  machineName: string;
  machineSubtype: MachineSubType;
  manufacturer?: string | null | undefined;
  model?: string | null | undefined;
  shopFloorBay?: string | null | undefined;
  operationalStatus?: MachineOperationalStatus | undefined;
  axesConfiguration: MachineAxesConfiguration;
  xTravelMm: number;
  yTravelMm: number;
  zTravelMm: number;
  tableLengthMm?: number | null | undefined;
  tableWidthMm?: number | null | undefined;
  maxWorkpieceWeightKg: number;
  maxSpindleRpm: number;
  spindlePowerKw: string | number;
  spindleTaper: MachineSpindleTaper;
  atcCapacity: number;
  coolantTypes: MachineCoolantType[];
  controllerBrand?: MachineControllerBrand | null | undefined;
  controllerModel?: string | null | undefined;
  hourlyRate: string | number;
  serialNumber?: string | null | undefined;
  purchaseDate?: string | null | undefined;
  installDate?: string | null | undefined;
  warrantyStart?: string | null | undefined;
  warrantyEnd?: string | null | undefined;
  purchaseCost?: string | null | undefined;
  currencyCode?: string | null | undefined;
  notes?: string | null | undefined;
  customAttributes?: Record<string, unknown> | undefined;
}

export type UpdateMachineRequest = Partial<CreateMachineRequest>;

export type MachineAttributeDataType =
  | "TEXT"
  | "NUMBER"
  | "DECIMAL"
  | "BOOLEAN"
  | "DATE"
  | "SINGLE_SELECT"
  | "MULTI_SELECT";

export interface MachineAttributeOptionDto {
  value: string;
  label: string;
  isActive: boolean;
}

export interface MachineAttributeValidationRulesDto {
  min?: number | null | undefined;
  max?: number | null | undefined;
  decimalPrecision?: number | null | undefined;
  maxLength?: number | null | undefined;
}

export interface MachineAttributeDefinitionDto {
  id: string;
  companyId: string;
  label: string;
  key: string;
  description: string | null;
  dataType: MachineAttributeDataType;
  unit: string | null;
  isRequired: boolean;
  defaultValue: unknown;
  options: MachineAttributeOptionDto[] | null;
  validationRules: MachineAttributeValidationRulesDto | null;
  isSearchable: boolean;
  isFilterable: boolean;
  isVisible: boolean;
  isActive: boolean;
  displayOrder: number;
  usageCount: number;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListMachineAttributesQuery {
  includeInactive?: boolean | undefined;
  dataType?: MachineAttributeDataType | undefined;
  isFilterable?: boolean | undefined;
  isSearchable?: boolean | undefined;
  isVisible?: boolean | undefined;
}

export interface CreateMachineAttributeRequest {
  label: string;
  key: string;
  description?: string | null | undefined;
  dataType: MachineAttributeDataType;
  unit?: string | null | undefined;
  isRequired?: boolean | undefined;
  defaultValue?: unknown;
  options?: MachineAttributeOptionDto[] | null | undefined;
  validationRules?: MachineAttributeValidationRulesDto | null | undefined;
  isSearchable?: boolean | undefined;
  isFilterable?: boolean | undefined;
  isVisible?: boolean | undefined;
  isActive?: boolean | undefined;
  displayOrder?: number | undefined;
}

export interface UpdateMachineAttributeRequest {
  label?: string | undefined;
  key?: string | undefined;
  description?: string | null | undefined;
  dataType?: MachineAttributeDataType | undefined;
  unit?: string | null | undefined;
  isRequired?: boolean | undefined;
  defaultValue?: unknown;
  options?: MachineAttributeOptionDto[] | null | undefined;
  validationRules?: MachineAttributeValidationRulesDto | null | undefined;
  isSearchable?: boolean | undefined;
  isFilterable?: boolean | undefined;
  isVisible?: boolean | undefined;
  displayOrder?: number | undefined;
}

export interface UpdateMachineAttributeStatusRequest {
  isActive: boolean;
}

export interface ReorderMachineAttributesRequest {
  orderedIds: string[];
}

export type MachineFilterSource = "STANDARD" | "CUSTOM";
export type MachineFilterLogic = "AND";

export type MachineFilterOperator =
  | "EQUALS"
  | "NOT_EQUALS"
  | "CONTAINS"
  | "NOT_CONTAINS"
  | "STARTS_WITH"
  | "GT"
  | "LT"
  | "GTE"
  | "LTE"
  | "BETWEEN"
  | "IS_TRUE"
  | "IS_FALSE"
  | "BEFORE"
  | "AFTER"
  | "IS"
  | "IS_NOT"
  | "CONTAINS_ANY"
  | "CONTAINS_ALL";

export interface MachineFilterConditionDto {
  source: MachineFilterSource;
  field: string;
  operator: MachineFilterOperator;
  value?: unknown;
}

export interface MachineFilterConfigDto {
  logic: MachineFilterLogic;
  conditions: MachineFilterConditionDto[];
}

export interface MachineFilterWarningDto {
  field: string;
  label: string;
  reason: "INACTIVE_ATTRIBUTE" | "NON_FILTERABLE_ATTRIBUTE" | "MISSING_ATTRIBUTE";
  message: string;
}

export interface MachineFilterSetDto {
  id: string;
  companyId: string;
  name: string;
  description: string | null;
  filterConfig: MachineFilterConfigDto;
  warnings: MachineFilterWarningDto[];
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateMachineFilterSetRequest {
  name: string;
  description?: string | null | undefined;
  filterConfig: MachineFilterConfigDto;
}

export interface UpdateMachineFilterSetRequest {
  name?: string | undefined;
  description?: string | null | undefined;
  filterConfig?: MachineFilterConfigDto | undefined;
}

export interface DuplicateMachineFilterSetRequest {
  name?: string | undefined;
}

export interface FilterMachinesRequest {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  includeArchived?: boolean | undefined;
  sortBy?: MachineSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
  filterSetId?: string | undefined;
  filter?: MachineFilterConfigDto | undefined;
}

export interface FilterMachinesResponse extends MachineListResponse {
  appliedFilterSetId: string | null;
  warnings: MachineFilterWarningDto[];
}

export interface UpdateMachineStatusRequest {
  operationalStatus: MachineOperationalStatus;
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

export type WorkOrderPriority = "STRICT" | "FLEXIBLE" | "URGENT";
export type WorkOrderStatus = "DRAFT" | "RELEASED" | "CANCELLED";
export type WorkOrderUnitOfMeasure = "NOS" | "PCS" | "SET" | "KG" | "M";
export type WorkOrderSortField =
  | "workOrderNumber"
  | "orderDate"
  | "dueDate"
  | "status"
  | "createdAt"
  | "updatedAt";

export interface WorkOrderCustomerSummaryDto {
  id: string;
  customerCode: string;
  customerName: string;
  status: string;
}

export interface WorkOrderPartPrioritySummaryDto {
  strict: number;
  flexible: number;
  urgent: number;
}

export interface WorkOrderPartDto {
  id: string;
  companyId: string;
  workOrderId: string;
  positionNumber: number;
  partNumber: string;
  partName: string | null;
  drawingNumber: string | null;
  drawingRevision: string | null;
  material: string;
  requiredQuantity: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  priority: WorkOrderPriority;
  dueDate: string;
  technicalNotes: string | null;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkOrderListItemDto {
  id: string;
  workOrderNumber: string;
  customerId: string | null;
  customer: WorkOrderCustomerSummaryDto | null;
  title: string | null;
  customerPoNumber: string | null;
  orderDate: string;
  dueDate: string | null;
  status: WorkOrderStatus;
  partCount: number;
  partPrioritySummary: WorkOrderPartPrioritySummaryDto;
  earliestPartDueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface WorkOrderDetailDto {
  id: string;
  companyId: string;
  workOrderNumber: string;
  customerId: string | null;
  customer: WorkOrderCustomerSummaryDto | null;
  title: string | null;
  customerPoNumber: string | null;
  customerPoDate: string | null;
  orderDate: string;
  dueDate: string | null;
  status: WorkOrderStatus;
  notes: string | null;
  releasedById: string | null;
  releasedAt: string | null;
  cancelledById: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
  parts: WorkOrderPartDto[];
}

export interface WorkOrderSummaryDto {
  total: number;
  byStatus: {
    draft: number;
    released: number;
    cancelled: number;
  };
  byPriority: {
    strict: number;
    flexible: number;
    urgent: number;
  };
  overdueCount: number;
}

export interface WorkOrderListResponse {
  items: WorkOrderListItemDto[];
  pagination: CustomerListPagination;
}

export interface WorkOrderPartListResponse {
  items: WorkOrderPartDto[];
  pagination: CustomerListPagination;
}

export interface ListWorkOrdersQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: WorkOrderStatus | "ALL" | undefined;
  priority?: WorkOrderPriority | undefined;
  customerId?: string | undefined;
  dueFrom?: string | undefined;
  dueTo?: string | undefined;
  sortBy?: WorkOrderSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListWorkOrderPartsQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  unitOfMeasure?: WorkOrderUnitOfMeasure | undefined;
  priority?: WorkOrderPriority | undefined;
}

export interface CreateWorkOrderPartRequest {
  positionNumber?: number | undefined;
  partNumber: string;
  partName?: string | null | undefined;
  drawingNumber?: string | null | undefined;
  drawingRevision?: string | null | undefined;
  material: string;
  requiredQuantity: string;
  unitOfMeasure?: WorkOrderUnitOfMeasure | undefined;
  priority: WorkOrderPriority;
  dueDate: string;
  technicalNotes?: string | null | undefined;
}

export type UpdateWorkOrderPartRequest = Partial<CreateWorkOrderPartRequest>;

export interface CreateWorkOrderRequest {
  customerId: string;
  title?: string | null | undefined;
  customerPoNumber?: string | null | undefined;
  customerPoDate?: string | null | undefined;
  orderDate?: string | undefined;
  dueDate?: string | null | undefined;
  notes?: string | null | undefined;
  parts?: CreateWorkOrderPartRequest[] | undefined;
}

export interface UpdateWorkOrderRequest {
  customerId?: string | undefined;
  title?: string | null | undefined;
  customerPoNumber?: string | null | undefined;
  customerPoDate?: string | null | undefined;
  orderDate?: string | undefined;
  dueDate?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface ReleaseWorkOrderRequest {
  notes?: string | null | undefined;
}

export interface CancelWorkOrderRequest {
  cancellationReason: string;
}

// ---------------------------------------------------------------------------
// GSTIN Cache Lookup
// ---------------------------------------------------------------------------

export type GstSource = "MANUAL" | "API";
export type GstVerificationStatus = "UNVERIFIED" | "VERIFIED";

export interface GstCacheDto {
  id: string;
  companyId: string;
  gstin: string;
  legalName: string;
  tradeName: string | null;
  registeredAddress: string | null;
  city: string | null;
  district: string | null;
  state: string | null;
  stateCode: string | null;
  pincode: string | null;
  registrationStatus: string | null;
  source: GstSource;
  verificationStatus: GstVerificationStatus;
  lastVerifiedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GstLookupResponseDto {
  found: boolean;
  normalizedGstin: string;
  message: string;
  record: GstCacheDto | null;
}

// ---------------------------------------------------------------------------
// Shift Management & Scheduling
// ---------------------------------------------------------------------------

export type ShiftScheduleSource = "MANUAL" | "WEEKLY_TEMPLATE" | "OVERRIDE";
export type ShiftScheduleStatus = "SCHEDULED" | "UNSCHEDULED" | "CANCELLED";

export interface ShiftDefinitionDto {
  id: string;
  companyId: string;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  durationMinutes: number;
  colorHex: string;
  description: string | null;
  isActive: boolean;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateShiftDefinitionRequest {
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  colorHex?: string | undefined;
  description?: string | null | undefined;
}

export interface UpdateShiftDefinitionRequest {
  shiftName?: string | undefined;
  startTime?: string | undefined;
  endTime?: string | undefined;
  colorHex?: string | undefined;
  description?: string | null | undefined;
  isActive?: boolean | undefined;
}

export interface ShiftWeeklyTemplateSlotDto {
  id: string;
  companyId: string;
  templateName: string;
  dayOfWeek: number;
  shiftDefinitionId: string;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  durationMinutes: number;
  colorHex: string;
  isWorkingDay: boolean;
  updatedAt: string;
}

export interface ShiftWeeklyTemplateDayDto {
  dayOfWeek: number;
  dayLabel: string;
  isWeekend: boolean;
  isWorkingDay: boolean;
  shifts: ShiftWeeklyTemplateSlotDto[];
}

export interface PutWeeklyTemplateRequest {
  templateName?: string | undefined;
  days: Array<{
    dayOfWeek: number;
    shiftDefinitionIds: string[];
  }>;
}

export interface ApplyWeeklyTemplateRequest {
  templateName?: string | undefined;
  startDate: string;
  endDate: string;
  preserveOverrides?: boolean | undefined;
}

export interface ShiftScheduleDto {
  id: string;
  companyId: string;
  scheduleDate: string;
  shiftDefinitionId: string;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  durationMinutes: number;
  colorHex: string;
  sourceType: ShiftScheduleSource;
  isOverride: boolean;
  status: ShiftScheduleStatus;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ShiftScheduleDaySummaryDto {
  date: string;
  dayOfWeek: number;
  isWeekend: boolean;
  hasOverride: boolean;
  isUnscheduled: boolean;
  shifts: ShiftScheduleDto[];
}

export interface ShiftScheduleRangeResult {
  startDate: string;
  endDate: string;
  days: ShiftScheduleDaySummaryDto[];
  schedules: ShiftScheduleDto[];
}

export interface AssignShiftScheduleRequest {
  startDate: string;
  endDate?: string | undefined;
  shiftDefinitionIds: string[];
  notes?: string | null | undefined;
}

export interface OverrideDateScheduleRequest {
  date: string;
  shiftDefinitionIds: string[];
  notes?: string | null | undefined;
}

export interface ShiftTimelineSegmentDto {
  id: string;
  shiftDefinitionId: string | null;
  shiftCode: string | null;
  shiftName: string;
  startTime: string;
  endTime: string;
  startMinute: number;
  endMinute: number;
  colorHex: string | null;
  isOvernightCarryOver: boolean;
  isOvernight: boolean;
  isUnscheduled: boolean;
  sourceScheduleDate: string | null;
  isOverride: boolean;
}

export interface ShiftTimelineLegendItemDto {
  shiftDefinitionId: string;
  shiftCode: string;
  shiftName: string;
  startTime: string;
  endTime: string;
  isOvernight: boolean;
  colorHex: string;
}

export interface ShiftTimelineResponseDto {
  date: string;
  hasScheduledShifts: boolean;
  shifts: ShiftScheduleDto[];
  segments: ShiftTimelineSegmentDto[];
  legend: ShiftTimelineLegendItemDto[];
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

