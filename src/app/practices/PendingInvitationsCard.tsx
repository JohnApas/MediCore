import { useLayoutEffect, useRef, useState } from "react";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Inbox } from "lucide-react";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePracticeStore } from "@/stores/practice-store";
import { useUiStore } from "@/stores/ui-store";
import { formatRoleLabels } from "@/utilities/constants/practice-staff-roles";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { logTrailQueryKey } from "./LogTrailCard";

const VISIBLE_INVITATIONS = 3;
const INVITATIONS_PAGE_SIZE = 10;

type PendingInvitation = {
  id: string;
  practiceId: string;
  practiceName: string;
  intendedRoles: string[];
  expiresAt: string;
  createdAt: string;
  invitedByFirstName: string;
  invitedByLastName: string;
};

type PendingInvitationsPage = {
  invitations: PendingInvitation[];
  nextCursor: string | null;
};

/** Staff-side list of invitations sent to the signed-in account's email. */
export function PendingInvitationsCard({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const setActivePracticeId = usePracticeStore((s) => s.setActivePracticeId);

  const invitations = useInfiniteQuery({
    queryKey: ["invitations", "mine"],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(INVITATIONS_PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<PendingInvitationsPage>(`/api/v1/invitations/mine?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });

  const acceptMutation = useMutation({
    mutationFn: (invitation: PendingInvitation) =>
      apiRequest<{ practiceId: string }>(`/api/v1/invitations/${invitation.id}/accept`, {
        method: "POST",
      }),
    onSuccess: async (data, invitation) => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", "mine"] });
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      setActivePracticeId(data.practiceId);
      useUiStore.getState().showToast({
        title: "Invitation accepted",
        message: `You joined ${invitation.practiceName}. It is now your active practice.`,
        durationMs: 6000,
      });
    },
  });

  const declineMutation = useMutation({
    mutationFn: (invitation: PendingInvitation) =>
      apiRequest(`/api/v1/invitations/${invitation.id}/decline`, { method: "POST" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", "mine"] });
      await queryClient.invalidateQueries({ queryKey: logTrailQueryKey });
    },
  });

  const invitationList = invitations.data?.pages.flatMap((page) => page.invitations) ?? [];
  const scrollRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const [listMaxHeight, setListMaxHeight] = useState<number | null>(null);

  useInfiniteScroll({
    rootRef: scrollRef,
    sentinelRef,
    hasNextPage: invitations.hasNextPage,
    isFetchingNextPage: invitations.isFetchingNextPage,
    fetchNextPage: invitations.fetchNextPage,
  });

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    function measure() {
      const items = list!.children;
      if (items.length <= VISIBLE_INVITATIONS) {
        setListMaxHeight(null);
        return;
      }
      const last = items[VISIBLE_INVITATIONS - 1] as HTMLElement;
      setListMaxHeight(last.offsetTop + last.offsetHeight);
    }
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list);
    return () => observer.disconnect();
  }, [invitationList.length]);

  const pendingId = acceptMutation.isPending
    ? acceptMutation.variables?.id
    : declineMutation.isPending
      ? declineMutation.variables?.id
      : null;

  const isEmpty = !invitations.isLoading && !invitations.isError && invitationList.length === 0;

  const body = (
    <>
      {invitations.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isEmpty && (
        <div className="flex flex-col items-center py-8 text-muted-foreground">
          <Inbox className="mb-2 size-10" aria-hidden />
          <p className="text-sm">Inbox is clear.</p>
        </div>
      )}
      {!invitations.isLoading && invitationList.length > 0 && (
        <div
          ref={scrollRef}
          className="relative overflow-y-auto pr-1"
          style={listMaxHeight != null ? { maxHeight: listMaxHeight } : undefined}
        >
          <ul ref={listRef} className="divide-y divide-border">
            {invitationList.map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium">{invitation.practiceName}</p>
                  <p className="text-muted-foreground">
                    {formatRoleLabels(invitation.intendedRoles)} · invited by {invitation.invitedByFirstName}{" "}
                    {invitation.invitedByLastName}
                  </p>
                  <p className="text-muted-foreground">Expires {invitation.expiresAt.slice(0, 10)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={pendingId != null}
                    onClick={() => acceptMutation.mutate(invitation)}
                  >
                    {acceptMutation.isPending && pendingId === invitation.id ? "Accepting…" : "Accept"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="destructive"
                    disabled={pendingId != null}
                    onClick={() => declineMutation.mutate(invitation)}
                  >
                    {declineMutation.isPending && pendingId === invitation.id ? "Declining…" : "Decline"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          <div ref={sentinelRef} aria-hidden className="h-px" />
          {invitations.isFetchingNextPage && (
            <p className="py-2 text-sm text-muted-foreground">Loading more invitations…</p>
          )}
        </div>
      )}
      {invitations.isError && <p className="text-sm text-medicore-blue">Could not load invitations.</p>}
      {(acceptMutation.isError || declineMutation.isError) && (
        <p className="mt-2 text-sm text-medicore-blue">
          {acceptMutation.error instanceof ApiClientError
            ? acceptMutation.error.message
            : declineMutation.error instanceof ApiClientError
              ? declineMutation.error.message
              : "Something went wrong."}
        </p>
      )}
    </>
  );

  if (embedded) return body;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Practice invitations</CardTitle>
      </CardHeader>
      <CardContent>{body}</CardContent>
    </Card>
  );
}
