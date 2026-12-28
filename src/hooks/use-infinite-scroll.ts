import { useEffect, type RefObject } from "react";

/**
 * Calls `fetchNextPage` when `sentinelRef` scrolls within 120px of the bottom
 * of the scrollable `rootRef` container, or of the viewport when `rootRef` is omitted.
 */
export function useInfiniteScroll({
  rootRef,
  sentinelRef,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
}: {
  rootRef?: RefObject<HTMLElement | null>;
  sentinelRef: RefObject<HTMLElement | null>;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
}) {
  useEffect(() => {
    const root = rootRef ? rootRef.current : null;
    const sentinel = sentinelRef.current;
    if ((rootRef && !root) || !sentinel || !hasNextPage) return;
    const observer = new IntersectionObserver(
      (items) => {
        if (items[0]?.isIntersecting && !isFetchingNextPage) void fetchNextPage();
      },
      { root, rootMargin: "120px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [rootRef, sentinelRef, hasNextPage, isFetchingNextPage, fetchNextPage]);
}
