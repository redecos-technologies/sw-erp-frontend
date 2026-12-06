import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  History,
  Lock,
  RotateCcw,
  XCircle,
} from "lucide-react";

import { StatusBadge } from "@/components/common/status-badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import type {
  QcInspectionOutcome,
  QcPieceRecord,
  QcPieceStatus,
  QcSubmissionDetail,
} from "@/types/qc-dispatch";

type PieceFilter = "ALL" | "ACTIONABLE" | QcPieceStatus;

function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

export function QcPieceInspector({
  submission,
  canInspect,
  isPending,
  onInspectPiece,
}: {
  submission: QcSubmissionDetail;
  canInspect: boolean;
  isPending: boolean;
  onInspectPiece: (payload: {
    qcPieceId: string;
    outcome: QcInspectionOutcome;
    remarks?: string | undefined;
  }) => Promise<QcSubmissionDetail | void>;
}) {
  const [filter, setFilter] = useState<PieceFilter>("ALL");
  const [selectedPieceId, setSelectedPieceId] = useState<string>(() => {
    const firstActionable =
      submission.pieces.find((p) => p.currentStatus === "PENDING") ??
      submission.pieces.find((p) => p.currentStatus === "REWORK") ??
      submission.pieces[0];
    return firstActionable?.id ?? "";
  });
  const [outcome, setOutcome] = useState<QcInspectionOutcome | null>(null);
  const [remarks, setRemarks] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Sync selection safely if submission changes or previously selected piece is missing
  useEffect(() => {
    if (
      selectedPieceId &&
      submission.pieces.some((p) => p.id === selectedPieceId)
    ) {
      return;
    }
    const nextDefault =
      submission.pieces.find((p) => p.currentStatus === "PENDING") ??
      submission.pieces.find((p) => p.currentStatus === "REWORK") ??
      submission.pieces[0];
    setSelectedPieceId(nextDefault?.id ?? "");
    setOutcome(null);
    setRemarks("");
    setError(null);
  }, [submission.id, submission.pieces, selectedPieceId]);

  const filteredPieces = useMemo(() => {
    if (filter === "ALL") return submission.pieces;
    if (filter === "ACTIONABLE") {
      return submission.pieces.filter(
        (p) => p.currentStatus === "PENDING" || p.currentStatus === "REWORK",
      );
    }
    return submission.pieces.filter((p) => p.currentStatus === filter);
  }, [submission.pieces, filter]);

  const selectedPiece: QcPieceRecord | null =
    submission.pieces.find((p) => p.id === selectedPieceId) ??
    filteredPieces[0] ??
    submission.pieces[0] ??
    null;

  const actionablePieces = useMemo(
    () =>
      submission.pieces.filter(
        (p) => p.currentStatus === "PENDING" || p.currentStatus === "REWORK",
      ),
    [submission.pieces],
  );

  const nextPendingPiece = useMemo(() => {
    const currentSeq = selectedPiece?.pieceSequence ?? 0;
    return (
      submission.pieces.find(
        (p) =>
          p.id !== selectedPiece?.id &&
          p.currentStatus === "PENDING" &&
          p.pieceSequence > currentSeq,
      ) ??
      submission.pieces.find(
        (p) => p.id !== selectedPiece?.id && p.currentStatus === "PENDING",
      ) ??
      null
    );
  }, [submission.pieces, selectedPiece]);

  const nextReworkPiece = useMemo(() => {
    const currentSeq = selectedPiece?.pieceSequence ?? 0;
    return (
      submission.pieces.find(
        (p) =>
          p.id !== selectedPiece?.id &&
          p.currentStatus === "REWORK" &&
          p.pieceSequence > currentSeq,
      ) ??
      submission.pieces.find(
        (p) => p.id !== selectedPiece?.id && p.currentStatus === "REWORK",
      ) ??
      null
    );
  }, [submission.pieces, selectedPiece]);

  function selectPiece(piece: QcPieceRecord) {
    setSelectedPieceId(piece.id);
    setOutcome(null);
    setRemarks("");
    setError(null);
  }

  async function handleSubmit() {
    if (!selectedPiece) return;
    if (!outcome) {
      setError("Select Accept, Reject, or Rework before submitting.");
      return;
    }
    setError(null);
    try {
      const updated = await onInspectPiece({
        qcPieceId: selectedPiece.id,
        outcome,
        ...(remarks.trim() ? { remarks: remarks.trim() } : {}),
      });
      setOutcome(null);
      setRemarks("");

      // Advance cleanly to next pending piece (or rework piece) if available
      const pool = updated ? updated.pieces : submission.pieces;
      const currentSeq = selectedPiece.pieceSequence;
      const nextTarget =
        pool.find(
          (p) =>
            p.id !== selectedPiece.id &&
            p.currentStatus === "PENDING" &&
            p.pieceSequence > currentSeq,
        ) ??
        pool.find((p) => p.id !== selectedPiece.id && p.currentStatus === "PENDING") ??
        pool.find(
          (p) =>
            p.id !== selectedPiece.id &&
            p.currentStatus === "REWORK" &&
            p.pieceSequence > currentSeq,
        ) ??
        pool.find((p) => p.id !== selectedPiece.id && p.currentStatus === "REWORK");

      if (nextTarget) {
        setSelectedPieceId(nextTarget.id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to record piece inspection.");
    }
  }

  const canInspectSelected =
    canInspect &&
    selectedPiece !== null &&
    (selectedPiece.currentStatus === "PENDING" || selectedPiece.currentStatus === "REWORK");

  return (
    <div className="grid gap-4 lg:grid-cols-12">
      {/* Left: Individual Piece List */}
      <div className="rounded-lg border bg-card lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold">
              Individual Pieces ({submission.pieces.length} {submission.unitOfMeasure})
            </h3>
            <p className="text-xs text-muted-foreground">
              Generated sequence identifiers scoped to Work Order Part {submission.partNumber}. Inspect each piece individually.
            </p>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {actionablePieces.length} actionable
          </span>
        </div>

        {/* Status Filter Pills */}
        <div className="flex flex-wrap gap-1.5 border-b bg-muted/20 px-4 py-2.5 text-xs">
          {(
            [
              ["ALL", `All (${submission.pieces.length})`],
              ["ACTIONABLE", `Needs Inspection (${actionablePieces.length})`],
              ["PENDING", `Pending (${submission.pendingQuantity})`],
              ["REWORK", `Rework (${submission.reworkQuantity})`],
              ["ACCEPTED", `Accepted (${submission.acceptedQuantity})`],
              ["REJECTED", `Rejected (${submission.rejectedQuantity})`],
            ] as Array<[PieceFilter, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={cn(
                "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                filter === key
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:text-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="max-h-[480px] divide-y overflow-y-auto">
          {filteredPieces.length === 0 ? (
            <div className="p-6 text-center text-xs text-muted-foreground">
              No pieces match this filter.
            </div>
          ) : (
            filteredPieces.map((piece) => {
              const isSelected = selectedPiece?.id === piece.id;
              const isActionable =
                piece.currentStatus === "PENDING" || piece.currentStatus === "REWORK";
              const prev = piece.previousInspection;

              return (
                <div
                  key={piece.id}
                  data-testid={`qc-piece-row-${piece.pieceCode}`}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-xs transition-colors",
                    isSelected ? "bg-primary/5" : "hover:bg-muted/30",
                  )}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-foreground">
                        {piece.pieceCode}
                      </span>
                      <StatusBadge status={piece.currentStatus} />
                      {piece.inspectionCount > 0 && (
                        <span className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {piece.inspectionCount}{" "}
                          {piece.inspectionCount === 1 ? "cycle" : "cycles"}
                        </span>
                      )}
                      {piece.isInvoiced && (
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 font-mono text-[10px] font-medium text-primary">
                          Invoiced{piece.invoiceReference ? ` (${piece.invoiceReference})` : ""}
                        </span>
                      )}
                    </div>

                    {prev ? (
                      <p className="text-[11px] text-muted-foreground">
                        Last: Cycle #{prev.cycleNumber} ({prev.previousStatus} → {prev.outcome}) by{" "}
                        {prev.inspectedBy} · {formatTimestamp(prev.inspectedAt)}
                        {prev.remarks ? ` — "${prev.remarks}"` : ""}
                      </p>
                    ) : (
                      <p className="text-[11px] text-muted-foreground">
                        Awaiting initial QC inspection
                      </p>
                    )}
                  </div>

                  <Button
                    type="button"
                    size="sm"
                    variant={
                      isSelected
                        ? "default"
                        : isActionable && canInspect
                          ? "outline"
                          : "ghost"
                    }
                    className="h-7 px-2.5 text-xs"
                    onClick={() => selectPiece(piece)}
                  >
                    {!canInspect || !isActionable
                      ? "View Log"
                      : piece.currentStatus === "REWORK"
                        ? "Reinspect"
                        : "Inspect"}
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Selected Piece Inspection Panel */}
      <div className="rounded-lg border bg-card lg:col-span-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="size-4 text-primary" />
            <h3 className="text-sm font-semibold">Piece Inspection Panel</h3>
          </div>
          <div className="flex items-center gap-1.5">
            {nextPendingPiece && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() => selectPiece(nextPendingPiece)}
              >
                Next Pending
                <ArrowRight className="ml-1 size-3" />
              </Button>
            )}
            {nextReworkPiece && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 px-2 text-[11px]"
                onClick={() => selectPiece(nextReworkPiece)}
              >
                Next Rework
                <ArrowRight className="ml-1 size-3" />
              </Button>
            )}
          </div>
        </div>

        {!selectedPiece ? (
          <div className="p-6 text-xs text-muted-foreground">
            Select a piece from the list to inspect or view its history.
          </div>
        ) : (
          <div className="space-y-4 p-4">
            <div className="rounded-md border bg-muted/25 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                    Selected Piece Identifier
                  </p>
                  <p
                    data-testid="selected-piece-code"
                    className="font-mono text-base font-semibold"
                  >
                    {selectedPiece.pieceCode}
                  </p>
                </div>
                <StatusBadge status={selectedPiece.currentStatus} />
              </div>
              <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                <span>Piece #{selectedPiece.pieceSequence} of {submission.submittedQuantity}</span>
                <span>WO Part: {submission.partNumber}</span>
                <span>Inspection Cycle: #{selectedPiece.inspectionCount + (selectedPiece.currentStatus === "PENDING" || selectedPiece.currentStatus === "REWORK" ? 1 : 0)}</span>
              </div>
            </div>

            {!canInspect ? (
              <Alert>
                <Lock className="size-4" />
                <AlertDescription className="text-xs">
                  Read-only mode. Only the Quality Control role can record individual piece inspection results.
                </AlertDescription>
              </Alert>
            ) : canInspectSelected ? (
              <div className="space-y-4">
                {selectedPiece.currentStatus === "REWORK" && (
                  <Alert>
                    <RotateCcw className="size-4" />
                    <AlertDescription className="text-xs">
                      Rework cycle #{selectedPiece.inspectionCount + 1}: previous inspection remarks remain preserved in history.
                    </AlertDescription>
                  </Alert>
                )}

                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
                  >
                    {error}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs">Inspection Decision *</Label>
                  <div className="grid grid-cols-3 gap-2">
                    <Button
                      type="button"
                      variant={outcome === "ACCEPTED" ? "default" : "outline"}
                      aria-pressed={outcome === "ACCEPTED"}
                      className={cn(
                        "justify-center text-xs",
                        outcome === "ACCEPTED" &&
                          "bg-emerald-600 text-white hover:bg-emerald-700",
                      )}
                      onClick={() => {
                        setOutcome("ACCEPTED");
                        setError(null);
                      }}
                    >
                      <CheckCircle2 className="mr-1.5 size-3.5" />
                      Accept
                    </Button>
                    <Button
                      type="button"
                      variant={outcome === "REJECTED" ? "default" : "outline"}
                      aria-pressed={outcome === "REJECTED"}
                      className={cn(
                        "justify-center text-xs",
                        outcome === "REJECTED" &&
                          "bg-destructive text-destructive-foreground hover:bg-destructive/90",
                      )}
                      onClick={() => {
                        setOutcome("REJECTED");
                        setError(null);
                      }}
                    >
                      <XCircle className="mr-1.5 size-3.5" />
                      Reject
                    </Button>
                    <Button
                      type="button"
                      variant={outcome === "REWORK" ? "default" : "outline"}
                      aria-pressed={outcome === "REWORK"}
                      className={cn(
                        "justify-center text-xs",
                        outcome === "REWORK" && "bg-amber-600 text-white hover:bg-amber-700",
                      )}
                      onClick={() => {
                        setOutcome("REWORK");
                        setError(null);
                      }}
                    >
                      <RotateCcw className="mr-1.5 size-3.5" />
                      Rework
                    </Button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="piece-remarks" className="text-xs">
                    Remarks (optional)
                  </Label>
                  <Textarea
                    id="piece-remarks"
                    rows={3}
                    placeholder="Measurement readings, defect location, or rework instructions..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                  />
                </div>

                <Button
                  type="button"
                  className="w-full"
                  disabled={!outcome || isPending}
                  onClick={() => void handleSubmit()}
                >
                  {isPending
                    ? "Recording inspection…"
                    : `Submit inspection result for ${selectedPiece.pieceCode}`}
                </Button>
              </div>
            ) : (
              <Alert>
                <Lock className="size-4" />
                <AlertDescription className="text-xs">
                  Piece <span className="font-mono font-semibold">{selectedPiece.pieceCode}</span>{" "}
                  is finalized as <span className="font-semibold">{selectedPiece.currentStatus}</span>. Duplicate inspection is prevented.
                  {selectedPiece.currentStatus === "ACCEPTED"
                    ? " Eligible for invoicing."
                    : " Excluded from invoicing."}
                </AlertDescription>
              </Alert>
            )}

            {/* Selected Piece Inspection History */}
            <div className="space-y-2 border-t pt-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                <History className="size-3.5" />
                Piece History ({selectedPiece.history.length})
              </div>
              {selectedPiece.history.length === 0 ? (
                <p className="text-xs text-muted-foreground">No prior inspections recorded for this piece.</p>
              ) : (
                <div className="space-y-2">
                  {selectedPiece.history.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded border bg-muted/20 px-2.5 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold">
                          Cycle #{entry.cycleNumber} · {entry.previousStatus} → {entry.outcome}
                        </span>
                        <StatusBadge status={entry.outcome} />
                      </div>
                      {entry.remarks && (
                        <p className="mt-1 text-muted-foreground">{entry.remarks}</p>
                      )}
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {entry.inspectedBy} · {formatTimestamp(entry.inspectedAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
