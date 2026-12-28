import { useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/utilities/api-client";

type PracticeActivityEntry = {
  id: string;
  practiceId: string | null;
  practiceName: string | null;
  entityType: string;
  action: string;
  occurredAt: string;
  actorName: string;
  summary: string;
};

type PracticeActivityPage = {
  entries: PracticeActivityEntry[];
  nextCursor: string | null;
};

type LogTrailScope = { isDoctor: boolean; practiceId?: string };

export const logTrailQueryKey = ["practices", "activity"] as const;

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function logTrailDescription({ isDoctor, practiceId }: LogTrailScope) {
  if (practiceId) {
    return isDoctor ? "Practice changes, invitations, and team updates for this practice." : "Your own actions in this practice.";
  }
  return isDoctor
    ? "Practice changes, invitations, and team updates across your practices."
    : "Your own actions on practice invitations and memberships.";
}

/**
 * Practice setup and team log; the API limits doctors to their practices and staff to their
 * own actions. Pass `practiceId` to show a single practice's entries.
 */
function LogTrailList({ practiceId, listClassName }: { practiceId?: string; listClassName?: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: [...logTrailQueryKey, practiceId ?? "all"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (practiceId) params.set("practiceId", practiceId);
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<PracticeActivityPage>(`/api/v1/practice-activity?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  useInfiniteScroll({ rootRef: scrollRef, sentinelRef, hasNextPage, isFetchingNextPage, fetchNextPage });

  const entries = data?.pages.flatMap((page) => page.entries) ?? [];

  return (
    <>
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-medicore-blue">Could not load the log trail.</p>}
      <div ref={scrollRef} className={cn("max-h-[28rem] overflow-x-hidden overflow-y-auto pr-1", listClassName)}>
        <ul className="divide-y divide-border">
          {entries.map((entry) => (
            <li key={entry.id} className="py-3 text-sm wrap-anywhere">
              <p>
                <span className="font-medium text-medicore-navy">{entry.actorName}</span> {entry.summary}
              </p>
              <p className="text-muted-foreground">
                {!practiceId && entry.practiceName ? `${entry.practiceName} · ` : ""}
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
    </>
  );
}

export function LogTrailCard({
  className,
  listClassName,
  ...scope
}: LogTrailScope & { className?: string; listClassName?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">Log trail</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">{logTrailDescription(scope)}</p>
        <LogTrailList practiceId={scope.practiceId} listClassName={listClassName} />
      </CardContent>
    </Card>
  );
}

/** Icon button that opens the log trail in a pop-up; used where the card is hidden (phones). */
export function LogTrailButton({ className, ...scope }: LogTrailScope & { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        size="icon"
        className={cn("shrink-0", className)}
        aria-label="Log trail"
        title="Log trail"
        onClick={() => setOpen(true)}
      >
        <History />
      </Button>
      {open && (
        <ModalDialog title="Log trail" description={logTrailDescription(scope)} onClose={() => setOpen(false)}>
          <LogTrailList practiceId={scope.practiceId} listClassName="max-h-[min(28rem,calc(100dvh-16rem))]" />
          <ModalActions>
            <Button
              type="button"
              className="bg-medicore-navy hover:bg-medicore-navy/85"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
          </ModalActions>
        </ModalDialog>
      )}
    </>
  );
}
