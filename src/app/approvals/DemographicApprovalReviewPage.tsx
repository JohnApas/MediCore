import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { usePracticeStore } from "@/stores/practice-store";
import type { DemographicRequestDetail } from "@/types/demographics";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

export function DemographicApprovalReviewPage() {
  const { requestId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [denyReason, setDenyReason] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["demographic-request", requestId, practiceId],
    enabled: Boolean(requestId && practiceId),
    queryFn: () =>
      apiRequest<DemographicRequestDetail>(
        `/api/v1/demographic-requests/${requestId}?practiceId=${practiceId}`,
      ),
  });

  const approve = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/demographic-requests/${requestId}/approve?practiceId=${practiceId}`, {
        method: "POST",
        json: {},
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["approvals"] });
      navigate("/app/approvals/demographics");
    },
  });

  const deny = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/demographic-requests/${requestId}/deny?practiceId=${practiceId}`, {
        method: "POST",
        json: { reason: denyReason },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["approvals"] });
      navigate("/app/approvals/demographics");
    },
  });

  if (!practiceId) return <p className="text-sm text-muted-foreground">Select a practice.</p>;
  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-medicore-blue">Request not available.</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Review demographic request</h1>
        <Button asChild variant="secondary" size="sm">
          <Link to="/app/approvals/demographics">Back to inbox</Link>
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
                <span className="font-medium">{item.fieldName}</span>
                <span className="text-muted-foreground line-through">{String(item.oldValue ?? "—")}</span>
                <span>{String(item.newValue ?? "—")}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="flex flex-wrap gap-3">
            <Button
              type="button"
              disabled={approve.isPending || data.isStale}
              onClick={() => approve.mutate()}
            >
              Approve
            </Button>
          </div>
          {approve.isError && approve.error instanceof ApiClientError && (
            <p className="text-sm text-medicore-blue">{approve.error.message}</p>
          )}

          <div className="space-y-2 border-t border-border pt-4">
            <Label htmlFor="denyReason">Denial reason (required)</Label>
            <Input id="denyReason" value={denyReason} onChange={(e) => setDenyReason(e.target.value)} />
            <Button
              type="button"
              variant="secondary"
              disabled={deny.isPending || denyReason.length < 1}
              onClick={() => deny.mutate()}
            >
              Deny request
            </Button>
            {deny.isError && deny.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{deny.error.message}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}