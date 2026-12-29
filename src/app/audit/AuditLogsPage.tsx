import { useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { usePracticeStore } from "@/stores/practice-store";
import { apiRequest } from "@/utilities/api-client";

const ENTITY_TYPES = [
  "patient",
  "demographic_request",
  "clinical_record",
  "medical_history",
  "icd10_code",
  "practice_staff_membership",
  "practice_invitation",
  "doctor_patient_relationship",
  "practice",
  "user",
] as const;

type AuditEntry = {
  id: string;
  actorUserId: string;
  practiceId: string | null;
  patientId: string | null;
  entityType: string;
  entityId: string;
  action: string;
  reason: string | null;
  occurredAt: string;
};

type AuditPage = {
  entries: AuditEntry[];
  nextBefore: string | null;
  scope: "doctor_practice" | "staff_own";
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function AuditLogsPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const [entityType, setEntityType] = useState("");
  const [patientInput, setPatientInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const patientId = patientInput.trim();
  const patientIdValid = patientId === "" || UUID_PATTERN.test(patientId);

  const {
    data,
    isLoading,
    isError,
    isFetchNextPageError,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["audit-logs", practiceId, entityType, patientId],
    enabled: Boolean(practiceId) && patientIdValid,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ practiceId: practiceId ?? "", limit: "25" });
      if (entityType) params.set("entityType", entityType);
      if (patientId) params.set("patientId", patientId);
      if (pageParam) params.set("before", pageParam);
      return apiRequest<AuditPage>(`/api/v1/audit-logs?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextBefore,
  });

  useInfiniteScroll({
    rootRef: scrollRef,
    sentinelRef,
    hasNextPage: hasNextPage && !isFetchNextPageError,
    isFetchingNextPage,
    fetchNextPage,
  });

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];
  const scope = data?.pages[0]?.scope;

  function resetScroll() {
    scrollRef.current?.scrollTo({ top: 0 });
  }

  if (!practiceId) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Select a practice from the header to view audit logs.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Audit logs</h1>
        <p className="text-sm text-muted-foreground">
          {scope === "staff_own"
            ? "Showing only actions you performed in this practice."
            : "Practice activity for the active workspace."}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filters</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="entityType">Record type</Label>
              <select
                id="entityType"
                value={entityType}
                onChange={(event) => {
                  setEntityType(event.target.value);
                  resetScroll();
                }}
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
              >
                <option value="">All</option>
                {ENTITY_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="patientId">Patient id</Label>
              <Input
                id="patientId"
                value={patientInput}
                onChange={(event) => {
                  setPatientInput(event.target.value);
                  resetScroll();
                }}
                placeholder="Optional UUID"
                aria-invalid={!patientIdValid}
                aria-describedby={patientIdValid ? undefined : "patientId-hint"}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && !isFetchNextPageError && (
        <p className="text-sm text-medicore-blue">Could not load audit logs.</p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <div ref={scrollRef} className="max-h-[32rem] overflow-x-hidden overflow-y-auto pr-1">
            <ul className="divide-y divide-border text-sm">
              {entries.map((entry) => (
                <li key={entry.id} className="py-3 wrap-anywhere">
                  <p className="font-medium">
                    {entry.action} · {entry.entityType.replaceAll("_", " ")}
                  </p>
                  <p className="text-muted-foreground">
                    {new Date(entry.occurredAt).toLocaleString()}
                    {entry.reason ? ` · ${entry.reason}` : ""}
                  </p>
                </li>
              ))}
            </ul>
            <div ref={sentinelRef} aria-hidden className="h-px" />
            {isFetchingNextPage && (
              <p className="py-3 text-center text-sm text-muted-foreground">Loading older entries…</p>
            )}
            {isFetchNextPageError && !isFetchingNextPage && (
              <div className="flex items-center justify-center gap-3 py-3">
                <p className="text-sm text-medicore-blue">Could not load older entries.</p>
                <Button type="button" size="sm" onClick={() => fetchNextPage()}>
                  Retry
                </Button>
              </div>
            )}
            {!hasNextPage && entries.length > 0 && (
              <p className="py-3 text-center text-sm text-muted-foreground">No older entries.</p>
            )}
            {data && entries.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">No audit entries for these filters.</p>
            )}
            {!patientIdValid && (
              <p id="patientId-hint" className="py-6 text-center text-muted-foreground">
                Enter a complete patient UUID to filter.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
