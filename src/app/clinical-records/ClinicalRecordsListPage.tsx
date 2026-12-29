import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { BackLink } from "@/components/atoms/back-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { ClinicalRecord } from "@/types/clinical-record";
import { apiRequest } from "@/utilities/api-client";

export function ClinicalRecordsListPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const [status, setStatus] = useState("all");
  const [recordType, setRecordType] = useState("all");
  const [query, setQuery] = useState("");

  const { data, isLoading, isError } = useQuery({
    queryKey: ["clinical-records", patientId, practiceId],
    enabled: Boolean(patientId && practiceId && isDoctor),
    queryFn: () =>
      apiRequest<{ records: ClinicalRecord[] }>(
        `/api/v1/patients/${patientId}/clinical-records?practiceId=${practiceId}`,
      ),
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }

  if (!isDoctor) {
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <div className="flex items-center gap-3">
          <BackLink to={`/app/patients/${patientId}`} label="Back to patient" />
          <p className="text-sm text-muted-foreground">
            Clinical records are available to doctors only in this release.
          </p>
        </div>
      </div>
    );
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError) return <p className="text-sm text-medicore-blue">Unable to load clinical records.</p>;

  const records = (data?.records ?? []).filter((record) => {
    if (status !== "all" && record.status !== status) return false;
    if (recordType !== "all" && record.recordType !== recordType) return false;
    if (!query.trim()) return true;
    const needle = query.trim().toLowerCase();
    return (
      record.encounterDate.slice(0, 10).includes(needle) ||
      record.recordType.replaceAll("_", " ").includes(needle) ||
      (record.chiefComplaint ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackLink to={`/app/patients/${patientId}`} label="Back to patient" />
          <div>
            <h1 className="text-2xl font-semibold">Clinical records</h1>
            <p className="text-sm text-muted-foreground">Encounters and consultations</p>
          </div>
        </div>
        <Button asChild size="sm">
          <Link to={`/app/patients/${patientId}/clinical-records/new`}>New encounter</Link>
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="space-y-2 md:col-span-1">
          <Label htmlFor="record-search">Search</Label>
          <Input
            id="record-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Date, type, or complaint"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="record-status">Status</Label>
          <select
            id="record-status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="all">All statuses</option>
            <option value="draft">Draft</option>
            <option value="signed">Signed</option>
            <option value="amended">Amended</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="record-type">Type</Label>
          <select
            id="record-type"
            value={recordType}
            onChange={(event) => setRecordType(event.target.value)}
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
          >
            <option value="all">All types</option>
            <option value="consultation">Consultation</option>
            <option value="follow_up">Follow up</option>
            <option value="procedure">Procedure</option>
            <option value="other">Other</option>
          </select>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All records</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {records.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2 last:border-0">
                <div>
                  <p className="font-medium">{r.recordType.replace("_", " ")}</p>
                  <p className="text-muted-foreground">
                    {r.encounterDate.slice(0, 10)} · {r.status}
                  </p>
                </div>
                <Button asChild size="sm" variant="secondary">
                  <Link to={`/app/clinical-records/${r.id}`}>Open</Link>
                </Button>
              </li>
            ))}
            {records.length === 0 && (
              <p className="text-muted-foreground">No clinical records match these filters.</p>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}