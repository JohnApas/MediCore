import { useRef } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { apiRequest } from "@/utilities/api-client";

type PatientActivityEntry = {
  id: string;
  entityType: string;
  action: string;
  occurredAt: string;
  actorName: string;
  summary: string;
};

type PatientActivityPage = {
  entries: PatientActivityEntry[];
  nextCursor: string | null;
};

export function patientLogTrailQueryKey(patientId: string, practiceId: string) {
  return ["patient-activity", patientId, practiceId] as const;
}

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/**
 * Registration, demographic changes, and doctor links for one patient; the API limits staff
 * to their own actions.
 */
export function PatientLogTrailCard({
  patientId,
  practiceId,
  isDoctor,
}: {
  patientId: string;
  practiceId: string;
  isDoctor: boolean;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: patientLogTrailQueryKey(patientId, practiceId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ practiceId, limit: "20" });
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<PatientActivityPage>(`/api/v1/patients/${patientId}/activity?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    // Edit, approval, and link-doctor pages add entries without touching this cache.
    staleTime: 0,
  });

  useInfiniteScroll({ rootRef: scrollRef, sentinelRef, hasNextPage, isFetchingNextPage, fetchNextPage });

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Log trail</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">
          {isDoctor
            ? "Who registered this patient, changed their demographics, or linked a doctor, and when."
            : "Your own actions on this patient."}
        </p>
        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {isError && <p className="text-sm text-medicore-blue">Could not load the log trail.</p>}
        <div ref={scrollRef} className="max-h-[28rem] overflow-x-hidden overflow-y-auto pr-1">
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li key={entry.id} className="py-3 text-sm wrap-anywhere">
                <p>
                  <span className="font-medium text-medicore-navy">{entry.actorName}</span> {entry.summary}
                </p>
                <p className="text-muted-foreground">
                  <time dateTime={entry.occurredAt}>{dateTimeFormat.format(new Date(entry.occurredAt))}</time>
                </p>
              </li>
            ))}
          </ul>
          <div ref={sentinelRef} aria-hidden className="h-px" />
          {isFetchingNextPage && <p className="py-2 text-sm text-muted-foreground">Loading older entries…</p>}
          {!isLoading && !isError && entries.length === 0 && (
            <p className="text-sm text-muted-foreground">No log entries yet.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
