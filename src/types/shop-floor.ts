import type {
  CustomerListPagination,
  MachineAxesConfiguration,
  MachineCoolantType,
  MachineOperationalStatus,
  MachineSpindleTaper,
  MachineSubType,
  WorkOrderPriority,
  WorkOrderUnitOfMeasure,
} from "@/types/api";
import type {
  OperationCategory,
  PlanRevisionDetailDto,
  PlanRevisionStatus,
  PlanRevisionSummaryDto,
  PlanningPartSummaryDto,
  ProductionBatchDto,
  ProductionBatchStatus,
  ProductionBatchType,
  ProductionPlanAuditEventDto,
  ProductionPlanStatus,
} from "@/types/production-plans";

export const SHOP_FLOOR_BATCH_SORT_FIELDS = [
  "dueDate",
  "createdAt",
  "priority",
  "batchNumber",
  "status",
] as const;
export type ShopFloorBatchSortField = (typeof SHOP_FLOOR_BATCH_SORT_FIELDS)[number];

export interface ShopFloorSummaryDto {
  totalPlannedCount: number;
  releasedToFloorCount: number;
  inProgressCount: number;
  completedCount: number;
  overdueBatchesCount: number;
  cancelledCount: number;
}

export interface ShopFloorLeadOperationDto {
  id: string;
  sequenceOrder: number;
  operationNumber: string;
  operationName: string;
  operationCategory: OperationCategory;
  assignedMachineId: string | null;
  assignedMachineCode: string | null;
  assignedMachineName: string | null;
  shopFloorBay: string | null;
}

export interface ShopFloorBatchQueueItemDto {
  id: string;
  batchNumber: string;
  batchType: ProductionBatchType;
  status: ProductionBatchStatus;
  batchQuantity: string;
  goodQuantity: string;
  rejectedQuantity: string;
  reworkQuantity: string;
  scrapQuantity: string;
  unitOfMeasure: WorkOrderUnitOfMeasure;
  notes: string | null;
  isOverdue: boolean;
  createdAt: string;
  updatedAt: string;
  productionPlanId: string;
  planNumber: string;
  planStatus: ProductionPlanStatus;
  activeReleasedRevisionId: string | null;
  activeReleasedRevisionNumber: number | null;
  planRevisionId: string;
  pinnedRevisionNumber: number;
  pinnedRevisionStatus: PlanRevisionStatus;
  pinnedRevisionOperationCount: number;
  leadOperation: ShopFloorLeadOperationDto | null;
  workOrderPart: PlanningPartSummaryDto;
}

export interface ListShopFloorBatchesQuery {
  page?: number | undefined;
  limit?: number | undefined;
  search?: string | undefined;
  status?: "ALL" | ProductionBatchStatus | undefined;
  priority?: "ALL" | WorkOrderPriority | undefined;
  dueFrom?: string | undefined;
  dueTo?: string | undefined;
  overdueOnly?: boolean | undefined;
  sortBy?: ShopFloorBatchSortField | undefined;
  sortOrder?: "asc" | "desc" | undefined;
}

export interface ShopFloorBatchListResponse {
  items: ShopFloorBatchQueueItemDto[];
  pagination: CustomerListPagination;
}

export interface ShopFloorBatchDetailDto {
  batch: ProductionBatchDto;
  isOverdue: boolean;
  workOrderPart: PlanningPartSummaryDto;
  productionPlan: {
    id: string;
    planNumber: string;
    status: ProductionPlanStatus;
    activeReleasedRevisionId: string | null;
    activeReleasedRevisionNumber: number | null;
    committedBatchQuantity: string;
    remainingUncommittedQuantity: string | null;
  };
  pinnedRevision: PlanRevisionDetailDto;
  activeReleasedRevision: PlanRevisionSummaryDto | null;
  auditEvents: ProductionPlanAuditEventDto[];
}

export interface ShopFloorMachineAssignmentDto {
  productionPlanId: string;
  planNumber: string;
  planRevisionId: string;
  revisionNumber: number;
  revisionStatus: PlanRevisionStatus;
  operationId: string;
  operationNumber: string;
  operationName: string;
  workOrderNumber: string;
  partNumber: string;
  activeBatchCount: number;
}

export interface ShopFloorMachineAvailabilityDto {
  id: string;
  machineCode: string;
  machineName: string;
  machineSubtype: MachineSubType | null;
  operationalStatus: MachineOperationalStatus;
  shopFloorBay: string | null;
  axesConfiguration: MachineAxesConfiguration | null;
  maxSpindleRpm: number | null;
  spindleTaper: MachineSpindleTaper | null;
  atcCapacity: number | null;
  coolantTypes: MachineCoolantType[];
  assignedOperations: ShopFloorMachineAssignmentDto[];
}

export interface ListShopFloorMachinesQuery {
  search?: string | undefined;
  status?: "ALL" | MachineOperationalStatus | undefined;
  subtype?: "ALL" | MachineSubType | undefined;
}

export interface ShopFloorMachineAvailabilityListResponse {
  items: ShopFloorMachineAvailabilityDto[];
}
