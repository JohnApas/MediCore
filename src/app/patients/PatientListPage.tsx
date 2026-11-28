import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientListItem } from "@/types/patient";
import { apiRequest } from "@/utilities/api-client";

export function PatientListPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const [q, setQ] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["patients", practiceId, q],
    enabled: Boolean(practiceId),
    queryFn: () => {
      const params = new URLSearchParams();
      if (q) params.set("q", q);
      const qs = params.toString();
      return apiRequest<{ patients: PatientListItem[] }>(
        `/api/v1/practices/${practiceId}/patients${qs ? `?${qs}` : ""}`,
      );
    },
  });

  if (!practiceId) {
    return (
      <Card>
        <CardContent className="py-8 text-center text-sm text-muted-foreground">
          Select a practice from the header to view patients.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Patient directory</h1>
          <p className="text-sm text-muted-foreground">Scoped to your active practice.</p>
        </div>
        <Button asChild>
          <Link to="/app/patients/new">Register patient</Link>
        </Button>
      </div>

      <div className="max-w-md">
        <Input
          placeholder="Search name or patient number"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-medicore-blue">Could not load patients.</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Patients</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {(data?.patients ?? []).map((p) => (
              <li key={p.patientId} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-medium">
                    {p.firstName} {p.lastName}
                  </p>
                  <p className="text-muted-foreground">
                    {p.patientNumber}
                    {p.dateOfBirth ? ` · DOB ${p.dateOfBirth}` : ""}
                  </p>
                </div>
                <Button asChild variant="secondary" size="sm">
                  <Link to={`/app/patients/${p.patientId}`}>Open</Link>
                </Button>
              </li>
            ))}
          </ul>
          {!isLoading && (data?.patients.length ?? 0) === 0 && (
            <p className="py-6 text-center text-muted-foreground">No patients yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}