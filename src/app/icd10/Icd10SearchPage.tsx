import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Icd10DetailModal } from "@/components/organisms/icd10-detail-modal";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { Icd10Code } from "@/types/icd10";
import { apiRequest } from "@/utilities/api-client";
import { Icd10NewModal } from "./Icd10NewModal";

const SEARCH_DELAY_MS = 250;

type Icd10Response = {
  codes: Icd10Code[];
  nextCursor: string | null;
};

export function Icd10SearchPage() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCodeId, setSelectedCodeId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(q.trim()), SEARCH_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [q]);

  useEffect(() => {
    listRef.current?.scrollTo({ top: 0 });
  }, [search]);

  const {
    data,
    isLoading,
    isPlaceholderData,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteQuery({
    queryKey: ["icd10", search, practiceId],
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ status: "active", limit: "20" });
      if (search) params.set("q", search);
      if (practiceId) params.set("practiceId", practiceId);
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<Icd10Response>(`/api/v1/icd10?${params}`);
    },
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    placeholderData: keepPreviousData,
  });

  const handleObserver = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      const [entry] = entries;
      if (entry.isIntersecting && hasNextPage && !isFetchingNextPage && !isPlaceholderData) {
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, isPlaceholderData, fetchNextPage],
  );

  useEffect(() => {
    const element = loadMoreRef.current;
    if (!element) return;

    const observer = new IntersectionObserver(handleObserver, {
      root: null,
      rootMargin: "100px",
      threshold: 0,
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [handleObserver]);

  const allCodes = data?.pages.flatMap((page) => page.codes) ?? [];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">ICD-10 catalogue</h1>
        {isDoctor && (
          <Button type="button" onClick={() => setAdding(true)}>
            Add custom code
          </Button>
        )}
      </div>

      <Input
        type="search"
        className="max-w-lg"
        aria-label="Search code or description"
        placeholder="Search code or description"
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Results</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          <div ref={listRef} className="max-h-[480px] overflow-y-auto overflow-x-hidden">
            <ul className="divide-y divide-border text-sm">
              {allCodes.map((code) => (
                <li
                  key={code.id}
                  className="cursor-pointer py-3 hover:bg-accent/50 -mx-2 px-2 rounded-md transition-colors"
                  onClick={() => setSelectedCodeId(code.id)}
                >
                  <p className="font-mono font-semibold text-medicore-teal">{code.code}</p>
                  <p>{code.description}</p>
                  <p className="text-muted-foreground">
                    {code.source} {code.sourceVersion ? `· ${code.sourceVersion}` : ""}
                    {code.isCustom ? " · local" : " · official"}
                  </p>
                </li>
              ))}
            </ul>
            
            <div ref={loadMoreRef} className="py-4 text-center">
              {isFetchingNextPage && (
                <p className="text-sm text-muted-foreground">Loading more…</p>
              )}
              {!isLoading && !hasNextPage && allCodes.length > 0 && (
                <p className="text-sm text-muted-foreground">No more codes to load.</p>
              )}
            </div>
          </div>

          {!isLoading && allCodes.length === 0 && (
            <p className="py-6 text-center text-muted-foreground">
              {search ? (
                <>No codes match “{search}”.</>
              ) : (
                <>
                  No codes found. Run <code className="text-xs">npm run db:seed-icd10</code> for samples.
                </>
              )}
            </p>
          )}
        </CardContent>
      </Card>

      {adding && (
        <Icd10NewModal
          onClose={() => setAdding(false)}
          onCreated={(codeId) => {
            setAdding(false);
            setSelectedCodeId(codeId);
          }}
        />
      )}

      {selectedCodeId && (
        <Icd10DetailModal
          codeId={selectedCodeId}
          onClose={() => setSelectedCodeId(null)}
        />
      )}
    </div>
  );
}
