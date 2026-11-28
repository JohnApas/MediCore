import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { Icd10Code } from "@/types/icd10";
import { apiRequest } from "@/utilities/api-client";

export function Icd10SearchPage() {
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const { data, isLoading } = useQuery({
    queryKey: ["icd10", search, practiceId],
    queryFn: () => {
      const params = new URLSearchParams({ status: "active" });
      if (search) params.set("q", search);
      if (practiceId) params.set("practiceId", practiceId);
      return apiRequest<{ codes: Icd10Code[] }>(`/api/v1/icd10?${params}`);
    },
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">ICD-10 catalogue</h1>
        {isDoctor && (
          <Button asChild>
            <Link to="/app/icd10/new">Add custom code</Link>
          </Button>
        )}
      </div>

      <form
        className="flex max-w-lg gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(q.trim());
        }}
      >
        <Input
          placeholder="Search code or description"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <Button type="submit">Search</Button>
      </form>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Results</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          <ul className="divide-y divide-border text-sm">
            {(data?.codes ?? []).map((code) => (
              <li key={code.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div>
                  <p className="font-mono font-semibold text-medicore-teal">{code.code}</p>
                  <p>{code.description}</p>
                  <p className="text-muted-foreground">
                    {code.source} {code.sourceVersion ? `· ${code.sourceVersion}` : ""}
                    {code.isCustom ? " · local" : " · official"}
                  </p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/app/icd10/${code.id}`}>Details</Link>
                </Button>
              </li>
            ))}
          </ul>
          {!isLoading && (data?.codes.length ?? 0) === 0 && (
            <p className="py-6 text-center text-muted-foreground">
              No codes found. Run <code className="text-xs">npm run db:seed-icd10</code> for samples.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}