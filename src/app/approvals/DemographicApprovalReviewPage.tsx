import { useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { BackLink } from "@/components/atoms/back-link";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePracticeStore } from "@/stores/practice-store";
import type { DemographicRequestDetail } from "@/types/demographics";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { demographicFieldLabel, demographicFieldValue } from "@/utilities/constants/demographic-fields";

type DecisionModalProps = {
  onApprove: (remarks: string) => void;
  onDeny: (remarks: string) => void;
  onClose: () => void;
  pending: boolean;
  error: unknown;
};

function DecisionModal({ onApprove, onDeny, onClose, pending, error }: DecisionModalProps) {
  const [remarks, setRemarks] = useState("");
  const isValid = remarks.trim().length > 0;

  return (
    <ModalDialog
      title="Review decision"
      description="Provide remarks explaining your decision. These will be visible in the patient's log trail."
      onClose={onClose}
      dismissible={!pending}
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="decisionRemarks" required>
            Remarks
          </Label>
          <Input
            id="decisionRemarks"
            autoFocus
            value={remarks}
            onChange={(e) => setRemarks(e.target.value)}
            placeholder="Enter your remarks…"
          />
        </div>
        {error instanceof ApiClientError && (
          <p className="text-sm text-medicore-blue">{error.message}</p>
        )}
        <ModalActions>
          <Button
            type="button"
            variant="destructive"
            disabled={pending || !isValid}
            onClick={() => onDeny(remarks.trim())}
          >
            {pending ? "Processing…" : "Deny"}
          </Button>
          <Button
            type="button"
            disabled={pending || !isValid}
            onClick={() => onApprove(remarks.trim())}
          >
            {pending ? "Processing…" : "Approve"}
          </Button>
        </ModalActions>
      </div>
    </ModalDialog>
  );
}

export function DemographicApprovalReviewPage() {
  const { requestId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [showDecisionModal, setShowDecisionModal] = useState(false);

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
      navigate("/app/approvals/demographics");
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
      navigate("/app/approvals/demographics");
    },
  });

  const decisionPending = approve.isPending || deny.isPending;
  const decisionError = approve.error || deny.error;

  if (!practiceId) return <p className="text-sm text-muted-foreground">Select a practice.</p>;
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-medicore-blue">Request not available.</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <BackLink to="/app/approvals/demographics" label="Back to inbox" />
        <h1 className="text-2xl font-semibold">Review demographic request</h1>
        <Button
          type="button"
          size="sm"
          className="ml-auto"
          disabled={data.isStale}
          onClick={() => setShowDecisionModal(true)}
        >
          Approve / Deny
        </Button>
      </div>

      {data.isStale && (
        <p className="rounded-md border border-medicore-cyan/40 bg-accent/50 p-3 text-sm text-foreground">
          The patient&apos;s approved demographics changed after this request was created. Deny or ask
          staff to resubmit before approving.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Field changes</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm">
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
        </CardContent>
      </Card>

      {showDecisionModal && (
        <DecisionModal
          onApprove={(remarks) => approve.mutate(remarks)}
          onDeny={(remarks) => deny.mutate(remarks)}
          onClose={() => setShowDecisionModal(false)}
          pending={decisionPending}
          error={decisionError}
        />
      )}
    </div>
  );
}