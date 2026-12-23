import type { Iso513MaterialGroup, SurfaceFinishRequirement } from "@/config/planner-reference";
import type {
  ComputedLifeStatus,
  CustomerListPagination,
  IsoGroup,
  MachineAxesConfiguration,
  MachineControllerBrand,
  MachineCoolantType,
  MachineFilterConfigDto,
  MachineOperationalStatus,
  MachineSortField,
  MachineSpindleTaper,
  MachineSubType,
  ToolCoating,
  ToolCondition,
  ToolCoolant,
  ToolStatus,
  ToolSubType,
  ToolSubstrate,
  WorkOrderPriority,
  WorkOrderUnitOfMeasure,
} from "@/types/api";

export const PRODUCTION_PLAN_STATUSES = [
  "DRAFT",
  "RELEASED",
  "REVISION_IN_PROGRESS",
  "CANCELLED",
] as const;
export type ProductionPlanStatus = (typeof PRODUCTION_PLAN_STATUSES)[number];

export const PLAN_QUEUE_STATUSES = [
  "ALL",
  "UNPLANNED",
  ...PRODUCTION_PLAN_STATUSES,
] as const;
export type PlanQueueStatusFilter = (typeof PLAN_QUEUE_STATUSES)[number];

export const PLAN_REVISION_STATUSES = [
  "DRAFT",
  "RELEASED",
  "SUPERSEDED",
  "CANCELLED",
] as const;
export type PlanRevisionStatus = (typeof PLAN_REVISION_STATUSES)[number];

export const STOCK_FORMS = [
  "BAR",
  "PLATE",
  "BLOCK",
  "BILLET",
  "FORGING",
  "CASTING",
  "OTHER",
] as const;
export type StockForm = (typeof STOCK_FORMS)[number];

export const OPERATION_CATEGORIES = ["CNC_MACHINING", "NON_CNC_MANUAL"] as const;
export type OperationCategory = (typeof OPERATION_CATEGORIES)[number];

export const PRODUCTION_OPERATION_STATUSES = [
  "DRAFT",
  "READY",
  "RELEASED",
  "CANCELLED",
] as const;
export type ProductionOperationStatus = (typeof PRODUCTION_OPERATION_STATUSES)[number];

export const ATTACHMENT_TYPES = [
  "DRAWING",
  "SETUP_SHEET",
  "CAM_PROGRAM",
  "TOOL_LIST",
  "FIXTURE_PHOTO",
  "OTHER",
] as const;
export type AttachmentType = (typeof ATTACHMENT_TYPES)[number];

export const ATTACHMENT_UPLOAD_STATUSES = [
  "PENDING_UPLOAD",
  "AVAILABLE",
  "ARCHIVED",
] as const;
export type AttachmentUploadStatus = (typeof ATTACHMENT_UPLOAD_STATUSES)[number];

export const PRODUCTION_BATCH_TYPES = ["STANDARD", "REWORK"] as const;
export type ProductionBatchType = (typeof PRODUCTION_BATCH_TYPES)[number];

export const PRODUCTION_BATCH_STATUSES = [
  "PLANNED",
  "RELEASED_TO_FLOOR",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
] as const;
export type ProductionBatchStatus = (typeof PRODUCTION_BATCH_STATUSES)[number];

export const PRODUCTION_PLAN_AUDIT_EVENT_TYPES = [
  "PLAN_CREATED",
  "REVISION_CREATED",
  "PLAN_RELEASED",
  "REVISION_SUPERSEDED",
  "PLAN_CANCELLED",
  "BATCH_CREATED",
  "QUANTITY_INCREASED",
] as const;
export type ProductionPlanAuditEventType = (typeof PRODUCTION_PLAN_AUDIT_EVENT_TYPES)[number];

export const PLAN_QUEUE_SORT_FIELDS = [
  "dueDate",
  "priority",
  "partNumber",
  "workOrderNumber",
  "createdAt",
] as const;
export type PlanQueueSortField = (typeof PLAN_QUEUE_SORT_FIELDS)[number];

export const PLAN_LIST_SORT_FIELDS = [
  "planNumber",
  "status",
  "createdAt",
  "updatedAt",
] as const;
export type PlanListSortField = (typeof PLAN_LIST_SORT_FIELDS)[number];

/**
 * Customer-redacted part summary returned on Planning endpoints.
 * Intentionally excludes customerId, customerName, customerCode, and customer PO fields.
 */
export interface PlanningPartSummaryDto {
  id: string;
  workOrderId: string;
  workOrderNumber: string;
  workOrderStatus: string;
  workOrderTitle: string | null;
  workOrderOrderDate: string;
  workOrderDueDate: string | null;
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
}

export interface PlanningQueueItemDto {
  workOrderPart: PlanningPartSummaryDto;
  planningStatus: "UNPLANNED" | ProductionPlanStatus;
  productionPlanId: string | null;
  planNumber: string | null;
  currentRevisionNumber: number | null;
  activeReleasedRevisionNumber: number | null;
  plannedQuantity: string | null;
  committedBatchQuantity: string;
  remainingUncommittedQuantity: string | null;
  isOverdue: boolean;
}

export interface PlanningQueueResponse {
  items: PlanningQueueItemDto[];
  pagination: CustomerListPagination;
}

export interface PlanningSummaryDto {
  totalActiveReleasedParts: number;
  awaitingPlanningCount: number;
  draftCount: number;
  releasedCount: number;
  revisionInProgressCount: number;
  cancelledCount: number;
  overdueAwaitingPlanningCount: number;
}

export interface AssignedMachineSummaryDto {
  id: string;
  machineCode: string;
  machineName: string;
  machineSubtype: MachineSubType | null;
  shopFloorBay?: string | null | undefined;
  operationalStatus: MachineOperationalStatus;
  axesConfiguration: MachineAxesConfiguration | null;
  xTravelMm: number | null;
  yTravelMm: number | null;
  zTravelMm: number | null;
  maxWorkpieceWeightKg: number | null;
  maxSpindleRpm: number | null;
  spindleTaper: MachineSpindleTaper | null;
  atcCapacity: number | null;
  coolantTypes: MachineCoolantType[];
  controllerBrand: MachineControllerBrand | null;
  archivedAt: string | null;
}

export interface PreferredToolSummaryDto {
  id: string;
  toolCode: string;
  toolName: string;
  subType: ToolSubType;
  d1Mm: string | null;
  lReachMm: string | null;
  remainingLifeHours: string;
  lifeStatus: ComputedLifeStatus;
  toolCondition: ToolCondition;
  status: ToolStatus;
  archivedAt: string | null;
}

export interface ProductionOperationToolRequirementDto {
  id: string;
  companyId: string;
  productionOperationId: string;
  sequenceOrder: number;
  pocketNumber: string | null;
  isRequired: boolean;
  toolSubType: ToolSubType;
  d1Mm: string | null;
  rMm: string | null;
  flutes: number | null;
  minApMaxMm: string | null;
  minLReachMm: string | null;
  d2ShankMm: string | null;
  minOalMm: string | null;
  substrate: ToolSubstrate | null;
  coating: ToolCoating | null;
  coolant: ToolCoolant | null;
  isoGroups: IsoGroup[] | null;
  estimatedCuttingMinutes: string | null;
  technicalNotes: string | null;
  preferredToolId: string | null;
  preferredTool: PreferredToolSummaryDto | null;
  availableMatchingToolsCount?: number;
  createdAt: string;
  updatedAt: string;
}

export type OperationToolRequirementDto = ProductionOperationToolRequirementDto;

/**
 * Attachment metadata preserved when cloning revisions.
 * Actual upload/download workflows remain deferred pending object-storage integration.
 */
export interface ProductionOperationAttachmentDto {
  id: string;
  companyId: string;
  productionOperationId: string;
  attachmentType: AttachmentType;
  fileName: string;
  mimeType: string;
  fileSizeBytes: string;
  storageProvider: string;
  storageBucket: string;
  storageKey: string;
  checksumSha256: string | null;
  uploadStatus: AttachmentUploadStatus | string;
  notes: string | null;
  uploadedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export type OperationAttachmentDto = ProductionOperationAttachmentDto;

export interface ProductionOperationDto {
  id: string;
  companyId: string;
  planRevisionId: string;
  sequenceOrder: number;
  operationNumber: string;
  operationName: string;
  operationCategory: OperationCategory;
  description: string | null;
  technicalInstructions: string | null;
  assignedMachineId: string | null;
  assignedMachine: AssignedMachineSummaryDto | null;
  maintenanceWarningAcknowledged: boolean;
  maintenanceAckNotes: string | null;
  workpieceLengthMm: string | null;
  workpieceWidthMm: string | null;
  workpieceHeightMm: string | null;
  workpieceWeightKg: string | null;
  estimatedSetupMinutes: string;
  estimatedCycleMinutesPerPiece: string;
  cncProgramNumber: string | null;
  cncProgramRevision: string | null;
  cncProgramReference: string | null;
  status: ProductionOperationStatus;
  toolRequirements: ProductionOperationToolRequirementDto[];
  attachments: ProductionOperationAttachmentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface PlanRevisionSummaryDto {
  id: string;
  productionPlanId: string;
  revisionNumber: number;
  status: PlanRevisionStatus;
  plannedQuantity: string;
  quantityIncreaseReason: string | null;
  stockForm: StockForm | null;
  stockLengthMm: string | null;
  stockWidthMm: string | null;
  stockHeightMm: string | null;
  stockWeightKg: string | null;
  stockNotes: string | null;
  supersedesRevisionId: string | null;
  changeReason: string | null;
  notes: string | null;
  releasedById: string | null;
  releasedAt: string | null;
  cancelledById: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  operationCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlanRevisionDetailDto extends PlanRevisionSummaryDto {
  companyId: string;
  totalEstimatedSetupMinutes: string;
  totalEstimatedCycleMinutesPerPiece: string;
  operations: ProductionOperationDto[];
}

export type ProductionPlanRevision = PlanRevisionDetailDto;

export interface ProductionBatchDto {
  id: string;
  companyId: string;
  batchNumber: string;
  workOrderPartId: string;
  productionPlanId: string;
  planRevisionId: string;
  planRevisionNumber: number;
  parentBatchId: string | null;
  batchQuantity: string;
  goodQuantity: string;
  rejectedQuantity: string;
  reworkQuantity: string;
  scrapQuantity: string;
  batchType: ProductionBatchType;
  status: ProductionBatchStatus;
  notes: string | null;
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProductionBatch = ProductionBatchDto;

export interface ProductionPlanAuditEventDto {
  id: string;
  productionPlanId: string;
  planRevisionId: string | null;
  eventType: ProductionPlanAuditEventType;
  previousStatus: string | null;
  newStatus: string | null;
  actorUserId: string | null;
  remarks: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export type ProductionPlanAuditEvent = ProductionPlanAuditEventDto;

export interface ProductionPlanListItemDto {
  id: string;
  planNumber: string;
  workOrderPartId: string;
  workOrderPart: PlanningPartSummaryDto;
  status: ProductionPlanStatus;
  currentRevisionId: string | null;
  activeReleasedRevisionId: string | null;
  currentRevisionNumber: number | null;
  activeReleasedRevisionNumber: number | null;
  plannedQuantity: string | null;
  committedBatchQuantity: string;
  remainingUncommittedQuantity: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProductionPlanListResponse {
  items: ProductionPlanListItemDto[];
  pagination: CustomerListPagination;
}

export interface ProductionPlanDetailDto {
  id: string;
  companyId: string;
  planNumber: string;
  workOrderPartId: string;
  workOrderPart: PlanningPartSummaryDto;
  status: ProductionPlanStatus;
  currentRevisionId: string | null;
  activeReleasedRevisionId: string | null;
  currentRevision: PlanRevisionDetailDto | null;
  activeReleasedRevision: PlanRevisionDetailDto | null;
  revisions: PlanRevisionSummaryDto[];
  batches: ProductionBatchDto[];
  committedBatchQuantity: string;
  remainingUncommittedQuantity: string | null;
  auditEvents: ProductionPlanAuditEventDto[];
  createdById: string | null;
  updatedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ProductionPlan = ProductionPlanDetailDto;

export interface PlanValidationIssue {
  code: string;
  severity: "ERROR" | "WARNING";
  scope: "PLAN" | "REVISION" | "OPERATION" | "MACHINE" | "TOOL";
  message: string;
  operationId?: string | undefined;
  operationNumber?: string | undefined;
  toolRequirementId?: string | undefined;
}

export interface PlanValidationResultDto {
  valid: boolean;
  planId: string;
  revisionId: string;
  revisionNumber: number;
  errors: PlanValidationIssue[];
  warnings: PlanValidationIssue[];
}

export type MaterialMatchStatus =
  | "MATCH"
  | "PARTIAL_MATCH"
  | "MISMATCH"
  | "INSUFFICIENT_SPECS";

export interface MaterialCompatibilityCountsDto {
  matchCount: number;
  partialMatchCount: number;
  mismatchCount: number;
  insufficientSpecsCount: number;
}

export interface EligibleMachineEvaluationDto {
  machineId: string;
  machineCode: string;
  machineName: string;
  machineSubtype: MachineSubType | null;
  manufacturer?: string | null | undefined;
  model?: string | null | undefined;
  shopFloorBay?: string | null | undefined;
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
  eligible: boolean;
  matchesPreferences?: boolean | undefined;
  requiresMaintenanceAcknowledgement: boolean;
  rotatedOrientationMatched: boolean;
  failedReasons: string[];
  preferenceMismatches?: string[] | undefined;
  warnings: string[];
  materialMatchStatus?: MaterialMatchStatus | null | undefined;
  materialMatchedReasons?: string[] | undefined;
  materialMismatchedReasons?: string[] | undefined;
  materialMissingSpecs?: string[] | undefined;
}

export type EligibleMachine = EligibleMachineEvaluationDto;

export interface EligibleMachinesResultDto {
  workpieceEnvelopeMm: {
    lengthMm: number | null;
    widthMm: number | null;
    heightMm: number | null;
    weightKg: number | null;
    clearanceXMm: number;
    clearanceYMm: number;
    clearanceZMm: number;
    materialGroup: Iso513MaterialGroup | null;
    materialMatchMode?: "FILTER" | "ANNOTATE" | null | undefined;
    surfaceFinishRequirement: SurfaceFinishRequirement | null;
  };
  items: EligibleMachineEvaluationDto[];
  counts?:
    | {
        totalMatching: number;
        eligibleCount: number;
        ineligibleCount: number;
        maintenanceCount: number;
        preferenceMatchCount: number;
      }
    | undefined;
  materialCounts?: MaterialCompatibilityCountsDto | null | undefined;
  pagination: CustomerListPagination;
  appliedFilterSetId: string | null;
  filterWarnings: Array<{
    source: string;
    field: string;
    label: string;
    reason: string;
    message: string;
  }>;
}

export interface PlanBatchListResult {
  planId: string;
  planNumber: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  activeReleasedRevisionId: string | null;
  plannedQuantity: string | null;
  committedBatchQuantity: string;
  remainingUncommittedQuantity: string | null;
  items: ProductionBatchDto[];
}

export interface CreateProductionBatchResult {
  batch: ProductionBatchDto;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  activeReleasedRevisionNumber: number;
  plannedQuantity: string;
  committedBatchQuantity: string;
  remainingUncommittedQuantity: string;
}

export interface ListPlanningQueueQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  planningStatus?: PlanQueueStatusFilter | undefined;
  priority?: WorkOrderPriority | undefined;
  workOrderId?: string | undefined;
  dueFrom?: string | undefined;
  dueTo?: string | undefined;
  overdueOnly?: boolean | undefined;
  sortBy?: PlanQueueSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ListProductionPlansQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: ProductionPlanStatus | "ALL" | undefined;
  workOrderId?: string | undefined;
  priority?: WorkOrderPriority | undefined;
  sortBy?: PlanListSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface CreateProductionPlanRequest {
  workOrderPartId: string;
  plannedQuantity?: string | undefined;
  quantityIncreaseReason?: string | null | undefined;
  stockForm?: StockForm | null | undefined;
  stockLengthMm?: string | number | null | undefined;
  stockWidthMm?: string | number | null | undefined;
  stockHeightMm?: string | number | null | undefined;
  stockWeightKg?: string | number | null | undefined;
  stockNotes?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface CreatePlanRevisionRequest {
  changeReason: string;
  plannedQuantity?: string | undefined;
  quantityIncreaseReason?: string | null | undefined;
  stockForm?: StockForm | null | undefined;
  stockLengthMm?: string | number | null | undefined;
  stockWidthMm?: string | number | null | undefined;
  stockHeightMm?: string | number | null | undefined;
  stockWeightKg?: string | number | null | undefined;
  stockNotes?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface UpdatePlanRevisionRequest {
  plannedQuantity?: string | undefined;
  quantityIncreaseReason?: string | null | undefined;
  stockForm?: StockForm | null | undefined;
  stockLengthMm?: string | number | null | undefined;
  stockWidthMm?: string | number | null | undefined;
  stockHeightMm?: string | number | null | undefined;
  stockWeightKg?: string | number | null | undefined;
  stockNotes?: string | null | undefined;
  changeReason?: string | null | undefined;
  notes?: string | null | undefined;
}

export interface ReleasePlanRevisionRequest {
  notes?: string | null | undefined;
}

export interface CancelProductionPlanRequest {
  cancellationReason: string;
}

export interface CreateOperationRequest {
  operationNumber?: string | undefined;
  operationName: string;
  operationCategory?: OperationCategory | undefined;
  description?: string | null | undefined;
  technicalInstructions?: string | null | undefined;
  assignedMachineId?: string | null | undefined;
  maintenanceWarningAcknowledged?: boolean | undefined;
  maintenanceAckNotes?: string | null | undefined;
  workpieceLengthMm?: string | number | null | undefined;
  workpieceWidthMm?: string | number | null | undefined;
  workpieceHeightMm?: string | number | null | undefined;
  workpieceWeightKg?: string | number | null | undefined;
  estimatedSetupMinutes?: string | number | undefined;
  estimatedCycleMinutesPerPiece: string | number;
  cncProgramNumber?: string | null | undefined;
  cncProgramRevision?: string | null | undefined;
  cncProgramReference?: string | null | undefined;
}

export interface UpdateOperationRequest {
  operationNumber?: string | undefined;
  operationName?: string | undefined;
  operationCategory?: OperationCategory | undefined;
  description?: string | null | undefined;
  technicalInstructions?: string | null | undefined;
  assignedMachineId?: string | null | undefined;
  maintenanceWarningAcknowledged?: boolean | undefined;
  maintenanceAckNotes?: string | null | undefined;
  workpieceLengthMm?: string | number | null | undefined;
  workpieceWidthMm?: string | number | null | undefined;
  workpieceHeightMm?: string | number | null | undefined;
  workpieceWeightKg?: string | number | null | undefined;
  estimatedSetupMinutes?: string | number | undefined;
  estimatedCycleMinutesPerPiece?: string | number | undefined;
  cncProgramNumber?: string | null | undefined;
  cncProgramRevision?: string | null | undefined;
  cncProgramReference?: string | null | undefined;
}

export interface ReorderOperationsRequest {
  orderedOperationIds: string[];
}

export interface CreateToolRequirementRequest {
  sequenceOrder?: number | undefined;
  pocketNumber?: string | null | undefined;
  isRequired?: boolean | undefined;
  toolSubType: ToolSubType;
  d1Mm?: string | number | null | undefined;
  rMm?: string | number | null | undefined;
  flutes?: number | null | undefined;
  minApMaxMm?: string | number | null | undefined;
  minLReachMm?: string | number | null | undefined;
  d2ShankMm?: string | number | null | undefined;
  minOalMm?: string | number | null | undefined;
  substrate?: ToolSubstrate | null | undefined;
  coating?: ToolCoating | null | undefined;
  coolant?: ToolCoolant | null | undefined;
  isoGroups?: IsoGroup[] | null | undefined;
  estimatedCuttingMinutes?: string | number | null | undefined;
  technicalNotes?: string | null | undefined;
  preferredToolId?: string | null | undefined;
}

export type UpdateToolRequirementRequest = Partial<CreateToolRequirementRequest>;

export interface CreateProductionBatchRequest {
  batchQuantity: string;
  notes?: string | null | undefined;
}

export interface EligibleMachinesRequest {
  operationId?: string | undefined;
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  sortBy?: MachineSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
  filterSetId?: string | undefined;
  filter?: MachineFilterConfigDto | undefined;
  workpieceLengthMm?: string | number | null | undefined;
  workpieceWidthMm?: string | number | null | undefined;
  workpieceHeightMm?: string | number | null | undefined;
  workpieceWeightKg?: string | number | null | undefined;
  clearanceXMm?: number | undefined;
  clearanceYMm?: number | undefined;
  clearanceZMm?: number | undefined;
  allow90DegXyRotation?: boolean | undefined;
  requiredAxes?: MachineAxesConfiguration | undefined;
  preferredSubtype?: MachineSubType | "ANY" | undefined;
  materialGroup?: Iso513MaterialGroup | undefined;
  materialMatchMode?: "FILTER" | "ANNOTATE" | undefined;
  surfaceFinishRequirement?: SurfaceFinishRequirement | undefined;
  requiresTsc?: boolean | undefined;
  minToolsRequired?: number | undefined;
  includeMaintenance?: boolean | undefined;
  manufacturer?: string | undefined;
  model?: string | undefined;
  shopFloorBay?: string | undefined;
  minXTravelMm?: number | undefined;
  minYTravelMm?: number | undefined;
  minZTravelMm?: number | undefined;
  minTableLengthMm?: number | undefined;
  minTableWidthMm?: number | undefined;
  minMaxWorkpieceWeightKg?: number | undefined;
  minSpindleRpm?: number | undefined;
  minSpindlePowerKw?: number | undefined;
  spindleTaper?: MachineSpindleTaper | undefined;
  controllerBrand?: MachineControllerBrand | undefined;
  requiredCoolantTypes?: MachineCoolantType[] | undefined;
  operationalStatuses?: MachineOperationalStatus[] | undefined;
  preferenceMatchMode?: "FILTER" | "ANNOTATE" | undefined;
}
