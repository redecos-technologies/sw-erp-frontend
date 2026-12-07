import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useErp } from "@/context/erp-context";
import {
  createDispatch,
  getDispatchDetail,
  getDispatchSummary,
  listDispatches,
  listInvoicesEligibleForDispatch,
  updateDispatchStatus,
} from "@/services/dispatch-service";
import {
  cancelInvoice,
  createInvoice,
  generateInvoice,
  getEligiblePartsForWorkOrder,
  getInvoiceDetail,
  getInvoiceSummary,
  listInvoices,
  listWorkOrdersForInvoicing,
} from "@/services/invoice-service";
import {
  canManageDispatch,
  canManageInvoices,
  canPerformQcInspection,
  canReadDispatch,
  canReadInvoices,
  canReadQc,
} from "@/services/qc-dispatch-permissions";
import { qcApi } from "@/lib/api-client";
import {
  getQcSubmissionDetail,
  getQcSummary,
  inspectQcPiece,
  listQcSubmissions,
} from "@/services/qc-service";
import type {
  CreateDispatchRequest,
  CreateInvoiceRequest,
  CreateQcSubmissionRequest,
  InspectQcPieceRequest,
  ListDispatchesQuery,
  ListInvoicesQuery,
  ListQcSubmissionsQuery,
  UpdateDispatchStatusRequest,
} from "@/types/qc-dispatch";

export const qcDispatchKeys = {
  qcList: (query?: ListQcSubmissionsQuery) => ["erp", "qc", "list", query ?? {}] as const,
  qcSummary: ["erp", "qc", "summary"] as const,
  qcDetail: (submissionId: string) => ["erp", "qc", "detail", submissionId] as const,

  invoicesList: (query?: ListInvoicesQuery) => ["erp", "invoices", "list", query ?? {}] as const,
  invoicesSummary: ["erp", "invoices", "summary"] as const,
  invoiceDetail: (invoiceId: string) => ["erp", "invoices", "detail", invoiceId] as const,
  invoiceWorkOrders: ["erp", "invoices", "work-orders"] as const,
  invoiceEligibleParts: (workOrderId: string) =>
    ["erp", "invoices", "eligible-parts", workOrderId] as const,

  dispatchList: (query?: ListDispatchesQuery) => ["erp", "dispatch", "list", query ?? {}] as const,
  dispatchSummary: ["erp", "dispatch", "summary"] as const,
  dispatchDetail: (dispatchId: string) => ["erp", "dispatch", "detail", dispatchId] as const,
  dispatchEligibleInvoices: ["erp", "dispatch", "eligible-invoices"] as const,
};

export {
  canManageDispatch,
  canManageInvoices,
  canPerformQcInspection,
  canReadDispatch,
  canReadInvoices,
  canReadQc,
};

// ---------------------------------------------------------------------------
// Module A — QC Queries & Mutations
// ---------------------------------------------------------------------------

export function useQcSubmissionsQuery(queryParams: ListQcSubmissionsQuery = {}) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadQc(role);
  const showCustomer = role === "owner" || role === "admin" || role === "dispatch";
  return useQuery({
    queryKey: [...qcDispatchKeys.qcList(queryParams), isAuthenticated ? "live" : "demo", role],
    queryFn: async () => {
      if (isAuthenticated) {
        return qcApi.listSubmissions(queryParams);
      }
      const demo = await listQcSubmissions(queryParams);
      if (showCustomer) return demo;
      return {
        ...demo,
        items: demo.items.map((item) => ({
          ...item,
          customerId: null,
          customerCode: null,
          customerName: null,
        })),
      };
    },
    enabled: canRead,
    placeholderData: (prev) => prev,
  });
}

export function useQcSummaryQuery() {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadQc(role);
  return useQuery({
    queryKey: [...qcDispatchKeys.qcSummary, isAuthenticated ? "live" : "demo"],
    queryFn: () => (isAuthenticated ? qcApi.getSummary() : getQcSummary()),
    enabled: canRead,
  });
}

export function useQcSubmissionDetailQuery(submissionId: string) {
  const { isAuthenticated, role } = useErp();
  const canRead = canReadQc(role);
  const showCustomer = role === "owner" || role === "admin" || role === "dispatch";
  return useQuery({
    queryKey: [...qcDispatchKeys.qcDetail(submissionId), isAuthenticated ? "live" : "demo", role],
    queryFn: async () => {
      if (isAuthenticated) {
        return qcApi.getSubmissionDetail(submissionId);
      }
      const demo = await getQcSubmissionDetail(submissionId);
      if (!demo || showCustomer) return demo;
      return {
        ...demo,
        customerId: null,
        customerCode: null,
        customerName: null,
      };
    },
    enabled: canRead && Boolean(submissionId),
  });
}

export function useCreateQcSubmissionMutation() {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateQcSubmissionRequest) => {
      if (!isAuthenticated) {
        throw new Error("Submitting new Work Order Parts for QC requires an authenticated backend session.");
      }
      return qcApi.createSubmission(body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "qc"] });
    },
  });
}

export function useInspectQcPieceMutation(submissionId?: string) {
  const { isAuthenticated } = useErp();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: InspectQcPieceRequest) =>
      isAuthenticated
        ? qcApi.inspectPiece(body.qcPieceId, {
            outcome: body.outcome,
            ...(body.remarks ? { remarks: body.remarks } : {}),
          })
        : inspectQcPiece(body),
    onSuccess: (updated) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "qc"] });
      void queryClient.invalidateQueries({
        queryKey: qcDispatchKeys.qcDetail(submissionId ?? updated.id),
      });
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Module B — Invoice / Billing Queries & Mutations
// ---------------------------------------------------------------------------

export function useInvoicesQuery(queryParams: ListInvoicesQuery = {}) {
  const { role } = useErp();
  const canRead = canReadInvoices(role);
  return useQuery({
    queryKey: qcDispatchKeys.invoicesList(queryParams),
    queryFn: () => listInvoices(queryParams),
    enabled: canRead,
    placeholderData: (prev) => prev,
  });
}

export function useInvoiceSummaryQuery() {
  const { role } = useErp();
  const canRead = canReadInvoices(role);
  return useQuery({
    queryKey: qcDispatchKeys.invoicesSummary,
    queryFn: () => getInvoiceSummary(),
    enabled: canRead,
  });
}

export function useInvoiceDetailQuery(invoiceId: string) {
  const { role } = useErp();
  const canRead = canReadInvoices(role);
  return useQuery({
    queryKey: qcDispatchKeys.invoiceDetail(invoiceId),
    queryFn: () => getInvoiceDetail(invoiceId),
    enabled: canRead && Boolean(invoiceId),
  });
}

export function useWorkOrdersForInvoicingQuery() {
  const { role } = useErp();
  const canRead = canReadInvoices(role);
  return useQuery({
    queryKey: qcDispatchKeys.invoiceWorkOrders,
    queryFn: () => listWorkOrdersForInvoicing(),
    enabled: canRead,
  });
}

export function useEligiblePartsForWorkOrderQuery(workOrderId: string) {
  const { role } = useErp();
  const canRead = canReadInvoices(role);
  return useQuery({
    queryKey: qcDispatchKeys.invoiceEligibleParts(workOrderId),
    queryFn: () => getEligiblePartsForWorkOrder(workOrderId),
    enabled: canRead && Boolean(workOrderId),
  });
}

export function useCreateInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateInvoiceRequest) => createInvoice(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
      void queryClient.invalidateQueries({ queryKey: ["erp", "dispatch"] });
    },
  });
}

export function useGenerateInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invoiceId: string) => generateInvoice(invoiceId),
    onSuccess: (_data, invoiceId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
      void queryClient.invalidateQueries({ queryKey: qcDispatchKeys.invoiceDetail(invoiceId) });
      void queryClient.invalidateQueries({ queryKey: ["erp", "dispatch"] });
    },
  });
}

export function useCancelInvoiceMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (invoiceId: string) => cancelInvoice(invoiceId),
    onSuccess: (_data, invoiceId) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
      void queryClient.invalidateQueries({ queryKey: qcDispatchKeys.invoiceDetail(invoiceId) });
      void queryClient.invalidateQueries({ queryKey: ["erp", "dispatch"] });
    },
  });
}

// ---------------------------------------------------------------------------
// Module C — Dispatch Queries & Mutations
// ---------------------------------------------------------------------------

export function useDispatchesQuery(queryParams: ListDispatchesQuery = {}) {
  const { role } = useErp();
  const canRead = canReadDispatch(role);
  return useQuery({
    queryKey: qcDispatchKeys.dispatchList(queryParams),
    queryFn: () => listDispatches(queryParams),
    enabled: canRead,
    placeholderData: (prev) => prev,
  });
}

export function useDispatchSummaryQuery() {
  const { role } = useErp();
  const canRead = canReadDispatch(role);
  return useQuery({
    queryKey: qcDispatchKeys.dispatchSummary,
    queryFn: () => getDispatchSummary(),
    enabled: canRead,
  });
}

export function useDispatchDetailQuery(dispatchId: string) {
  const { role } = useErp();
  const canRead = canReadDispatch(role);
  return useQuery({
    queryKey: qcDispatchKeys.dispatchDetail(dispatchId),
    queryFn: () => getDispatchDetail(dispatchId),
    enabled: canRead && Boolean(dispatchId),
  });
}

export function useInvoicesEligibleForDispatchQuery() {
  const { role } = useErp();
  const canRead = canReadDispatch(role);
  return useQuery({
    queryKey: qcDispatchKeys.dispatchEligibleInvoices,
    queryFn: () => listInvoicesEligibleForDispatch(),
    enabled: canRead,
  });
}

export function useCreateDispatchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDispatchRequest) => createDispatch(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "dispatch"] });
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
    },
  });
}

export function useUpdateDispatchStatusMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateDispatchStatusRequest) => updateDispatchStatus(body),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["erp", "dispatch"] });
      void queryClient.invalidateQueries({
        queryKey: qcDispatchKeys.dispatchDetail(variables.dispatchId),
      });
      void queryClient.invalidateQueries({ queryKey: ["erp", "invoices"] });
    },
  });
}
