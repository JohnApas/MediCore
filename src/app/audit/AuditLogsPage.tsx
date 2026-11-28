import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

export function AuditLogsPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const [entityType, setEntityType] = useState("");
  const [patientId, setPatientId] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [pages, setPages] = useState<AuditEntry[]>([]);

  const { data, isLoading, isError, isFetching } = useQuery({
    queryKey: ["audit-logs", practiceId, entityType, patientId, cursor],
    enabled: Boolean(practiceId),
    queryFn: async () => {
      const params = new URLSearchParams({ practiceId: practiceId ?? "", limit: "25" });
      if (entityType) params.set("entityType", entityType);
      if (patientId.trim()) params.set("patientId", patientId.trim());
      if (cursor) params.set("before", cursor);
      return apiRequest<AuditPage>(`/api/v1/audit-logs?${params.toString()}`);
    },
  });

  const entries = cursor ? [...pages, ...(data?.entries ?? [])] : (data?.entries ?? []);
  const scope = data?.scope;

  function applyFilters(nextEntity: string, nextPatient: string) {
    setEntityType(nextEntity);
    setPatientId(nextPatient);
    setCursor(null);
    setPages([]);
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
          <form
            className="grid gap-4 md:grid-cols-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              applyFilters(String(form.get("entityType") ?? ""), String(form.get("patientId") ?? ""));
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="entityType">Record type</Label>
              <select
                id="entityType"
                name="entityType"
                defaultValue={entityType}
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
              <Input id="patientId" name="patientId" defaultValue={patientId} placeholder="Optional UUID" />
            </div>
            <div className="md:col-span-3">
              <Button type="submit">Apply</Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
      {isError && <p className="text-sm text-medicore-blue">Could not load audit logs.</p>}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Activity</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="divide-y divide-border text-sm">
            {entries.map((entry) => (
              <li key={entry.id} className="py-3">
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
          {!isLoading && entries.length === 0 && (
            <p className="py-6 text-center text-muted-foreground">No audit entries for these filters.</p>
          )}
          {data?.nextBefore && (
            <div className="pt-4">
              <Button
                type="button"
                variant="secondary"
                disabled={isFetching}
                onClick={() => {
                  setPages(entries);
                  setCursor(data.nextBefore);
                }}
              >
                Load older
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
