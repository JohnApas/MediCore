import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { ApprovalInboxRow } from "@/types/demographics";
import { apiRequest } from "@/utilities/api-client";

export function DemographicApprovalsInboxPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const { data, isLoading } = useQuery({
    queryKey: ["approvals", "demographics", practiceId],
    enabled: Boolean(practiceId && isDoctor),
    queryFn: () =>
      apiRequest<{ requests: ApprovalInboxRow[] }>(
        `/api/v1/approvals/demographics?practiceId=${practiceId}`,
      ),
  });

  if (!isDoctor) {
    return (
      <p className="text-sm text-muted-foreground">
        Only doctors see the demographic approval inbox.
      </p>
    );
  }

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice from the header.</p>;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Demographic approvals</h1>
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pending requests</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          <ul className="divide-y divide-border text-sm">
            {(data?.requests ?? []).map((row) => (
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
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/app/approvals/demographics/${row.id}`}>Review</Link>
                </Button>
              </li>
            ))}
          </ul>
          {!isLoading && (data?.requests.length ?? 0) === 0 && (
            <p className="py-6 text-center text-muted-foreground">Inbox is clear.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}