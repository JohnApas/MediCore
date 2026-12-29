import { useRef, useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { History } from "lucide-react";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { cn } from "@/lib/utils";
import { apiRequest } from "@/utilities/api-client";

type ProfileActivityEntry = {
  id: string;
  action: string;
  occurredAt: string;
  actorName: string;
  summary: string;
};

type ProfileActivityPage = {
  entries: ProfileActivityEntry[];
  nextCursor: string | null;
};

export const profileLogTrailQueryKey = ["profile-activity"] as const;

const dateTimeFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

function ProfileLogTrailList({ listClassName }: { listClassName?: string }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = useInfiniteQuery({
    queryKey: profileLogTrailQueryKey,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: "20" });
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<ProfileActivityPage>(`/api/v1/profile-activity?${params.toString()}`);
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

export function ProfileLogTrailCard({
  className,
  listClassName,
}: {
  className?: string;
  listClassName?: string;
}) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="text-base">Log trail</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="mb-4 text-sm text-muted-foreground">Your profile changes, including your picture.</p>
        <ProfileLogTrailList listClassName={listClassName} />
      </CardContent>
    </Card>
  );
}

export function ProfileLogTrailButton({ className }: { className?: string }) {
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
        <ModalDialog
          title="Log trail"
          description="Your profile changes, including your picture."
          onClose={() => setOpen(false)}
        >
          <ProfileLogTrailList listClassName="max-h-[min(28rem,calc(100dvh-16rem))]" />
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
