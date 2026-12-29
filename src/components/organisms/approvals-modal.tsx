import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Inbox } from "lucide-react";
import { ModalDialog, ModalActions } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePracticeStore } from "@/stores/practice-store";
import type { ApprovalInboxRow, DemographicRequestDetail } from "@/types/demographics";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { demographicFieldLabel, demographicFieldValue } from "@/utilities/constants/demographic-fields";

type ApprovalsModalProps = {
  onClose: () => void;
};

type View = { type: "inbox" } | { type: "review"; requestId: string };

export function ApprovalsModal({ onClose }: ApprovalsModalProps) {
  const [view, setView] = useState<View>({ type: "inbox" });

  return (
    <ModalDialog title="Approvals" onClose={onClose} size="lg">
      {view.type === "inbox" ? (
        <InboxView onSelectRequest={(id) => setView({ type: "review", requestId: id })} />
      ) : (
        <ReviewView
          requestId={view.requestId}
          onBack={() => setView({ type: "inbox" })}
          onComplete={() => setView({ type: "inbox" })}
        />
      )}
    </ModalDialog>
  );
}

function InboxView({ onSelectRequest }: { onSelectRequest: (id: string) => void }) {
  const practiceId = usePracticeStore((s) => s.activePracticeId);

  const { data, isLoading } = useQuery({
    queryKey: ["approvals", "demographics", practiceId],
    enabled: Boolean(practiceId),
    queryFn: () =>
      apiRequest<{ requests: ApprovalInboxRow[] }>(
        `/api/v1/approvals/demographics?practiceId=${practiceId}`,
      ),
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice from the header.</p>;
  }

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  const requests = data?.requests ?? [];

  if (requests.length === 0) {
    return (
      <div className="flex flex-col items-center py-8 text-muted-foreground">
        <Inbox className="size-10 mb-2" aria-hidden />
        <p className="text-sm">Inbox is clear.</p>
      </div>
    );
  }

  return (
    <ul className="divide-y divide-border text-sm">
      {requests.map((row) => (
        <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
          <div>
            <p className="font-medium">
              {row.firstName} {row.lastName}{" "}
              <span className="text-muted-foreground">({row.patientNumber})</span>
            </p>
            <p className="text-muted-foreground">
              {row.changeSummary ?? "No summary"}
              {row.isStale && (
                <span className="ml-2 text-medicore-blue">— base version stale</span>
              )}
            </p>
          </div>
          <Button type="button" size="sm" onClick={() => onSelectRequest(row.id)}>
            Review
          </Button>
        </li>
      ))}
    </ul>
  );
}

function ReviewView({
  requestId,
  onBack,
  onComplete,
}: {
  requestId: string;
  onBack: () => void;
  onComplete: () => void;
}) {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const queryClient = useQueryClient();
  const [remarks, setRemarks] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["demographic-request", requestId, practiceId],
    enabled: Boolean(requestId && practiceId),
    queryFn: () =>
      apiRequest<DemographicRequestDetail>(
        `/api/v1/demographic-requests/${requestId}?practiceId=${practiceId}`,
      ),
  });

  const approve = useMutation({
    mutationFn: (remarks: string) =>
      apiRequest(`/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`, {
        method: "POST",
        json: { remarks },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["approvals"] });
      onComplete();
    },
  });

  const deny = useMutation({
    mutationFn: (remarks: string) =>
      apiRequest(`/api/v1/demographic-requests/${requestId}/deny?practiceId=${practiceId}`, {
        method: "POST",
        json: { reason: remarks },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["approvals"] });
      onComplete();
    },
  });

  const decisionPending = approve.isPending || deny.isPending;
  const decisionError = approve.error || deny.error;
  const isValid = remarks.trim().length > 0;

  if (!practiceId) return <p className="text-sm text-muted-foreground">Select a practice.</p>;
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-medicore-blue">Request not available.</p>;

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        onClick={onBack}
        disabled={decisionPending}
      >
        <ArrowLeft className="size-4" />
        Back to inbox
      </button>

      {data.isStale && (
        <p className="rounded-md border border-medicore-cyan/40 bg-accent/50 p-3 text-sm text-foreground">
          The patient&apos;s approved demographics changed after this request was created. Deny or
          ask staff to resubmit before approving.
        </p>
      )}

      <div className="rounded-md border border-border p-4">
        <h3 className="mb-3 text-sm font-medium">Field changes</h3>
        <ul className="space-y-2 text-sm">
          {data.items.map((item) => (
            <li key={item.id} className="grid gap-1 sm:grid-cols-3 sm:gap-4">
              <span className="font-medium">{demographicFieldLabel(item.fieldName)}</span>
              <span className="text-muted-foreground line-through">
                {demographicFieldValue(item.fieldName, item.oldValue)}
              </span>
              <span>{demographicFieldValue(item.fieldName, item.newValue)}</span>
            </li>
          ))}
        </ul>
        {data.request.changeSummary && (
          <p className="mt-4 border-t border-border pt-4 text-sm">
            <span className="text-muted-foreground">Remarks</span>
            <br />
            {data.request.changeSummary}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <Label htmlFor="approvalRemarks" required>
          Decision remarks
        </Label>
        <Input
          id="approvalRemarks"
          value={remarks}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder="Enter your remarks…"
          disabled={decisionPending || data.isStale}
        />
      </div>

      {decisionError instanceof ApiClientError && (
        <p className="text-sm text-medicore-blue">{decisionError.message}</p>
      )}

      <ModalActions>
        <Button
          type="button"
          variant="destructive"
          disabled={decisionPending || !isValid || data.isStale}
          onClick={() => deny.mutate(remarks.trim())}
        >
          {deny.isPending ? "Processing…" : "Deny"}
        </Button>
        <Button
          type="button"
          disabled={decisionPending || !isValid || data.isStale}
          onClick={() => approve.mutate(remarks.trim())}
        >
          {approve.isPending ? "Processing…" : "Approve"}
        </Button>
      </ModalActions>
    </div>
  );
}
