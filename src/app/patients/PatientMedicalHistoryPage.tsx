import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { MedicalHistoryChangeLog, MedicalHistoryItem, MedicalHistoryType } from "@/types/medical-history";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const SECTIONS: { type: MedicalHistoryType; label: string }[] = [
  { type: "allergy", label: "Allergies" },
  { type: "medication", label: "Current medications" },
  { type: "medical", label: "Past medical conditions" },
  { type: "surgical", label: "Surgical history" },
  { type: "family", label: "Family history" },
  { type: "social", label: "Social history" },
  { type: "other", label: "Other" },
];

function itemSummary(item: MedicalHistoryItem): string {
  const c = item.content;
  if (item.historyType === "allergy") {
    return [c.substance, c.reaction, c.severity].filter(Boolean).join(" · ") || c.notes || "—";
  }
  if (item.historyType === "medication") {
    return [c.medicationName, c.dose, c.frequency].filter(Boolean).join(" · ") || c.notes || "—";
  }
  if (item.historyType === "surgical") return c.procedureName || c.notes || "—";
  if (item.historyType === "medical") return c.conditionName || c.title || c.notes || "—";
  if (item.historyType === "family") {
    return [c.conditionName, c.relationship].filter(Boolean).join(" · ") || c.notes || "—";
  }
  return c.title || c.notes || "—";
}

function HistoryTimeline({ historyId, practiceId }: { historyId: string; practiceId: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["medical-history-log", historyId, practiceId],
    queryFn: () =>
      apiRequest<{ history: MedicalHistoryChangeLog[] }>(
        `/api/v1/medical-history/${historyId}/history?practiceId=${practiceId}`,
      ),
  });

  if (isLoading) return <p className="mt-2 text-xs text-muted-foreground">Loading timeline…</p>;
  if (isError) return <p className="mt-2 text-xs text-medicore-blue">Could not load timeline.</p>;

  const rows = data?.history ?? [];
  if (rows.length === 0) return <p className="mt-2 text-xs text-muted-foreground">No recorded changes.</p>;

  return (
    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
      {rows.map((row) => (
        <li key={row.id}>
          {row.action} · {row.changedAt.slice(0, 16).replace("T", " ")}
          {row.reason ? ` · ${row.reason}` : ""}
        </li>
      ))}
    </ul>
  );
}

export function PatientMedicalHistoryPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const [addType, setAddType] = useState<MedicalHistoryType | null>(null);
  const [notes, setNotes] = useState("");
  const [title, setTitle] = useState("");
  const [substance, setSubstance] = useState("");
  const [openTimelineId, setOpenTimelineId] = useState<string | null>(null);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["medical-history", patientId, practiceId],
    enabled: Boolean(patientId && practiceId && isDoctor),
    queryFn: () =>
      apiRequest<{ items: MedicalHistoryItem[] }>(
        `/api/v1/patients/${patientId}/medical-history?practiceId=${practiceId}`,
      ),
  });

  const createItem = useMutation({
    mutationFn: (payload: { historyType: MedicalHistoryType; content: Record<string, string> }) =>
      apiRequest<{ item: MedicalHistoryItem }>(`/api/v1/patients/${patientId}/medical-history`, {
        method: "POST",
        json: { practiceId, ...payload },
      }),
    onSuccess: async () => {
      setAddType(null);
      setNotes("");
      setTitle("");
      setSubstance("");
      await queryClient.invalidateQueries({ queryKey: ["medical-history", patientId, practiceId] });
    },
  });

  const archiveItem = useMutation({
    mutationFn: (historyId: string) =>
      apiRequest(`/api/v1/medical-history/${historyId}`, {
        method: "PATCH",
        json: { practiceId, status: "archived", reason: "Archived from UI" },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["medical-history", patientId, practiceId] });
    },
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }

  if (!isDoctor) {
    return (
      <div className="mx-auto max-w-xl space-y-3">
        <p className="text-sm text-muted-foreground">
          Medical history is available to doctors only in this release.
        </p>
        <Button asChild size="sm" variant="secondary">
          <Link to={`/app/patients/${patientId}`}>Back to patient</Link>
        </Button>
      </div>
    );
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError) return <p className="text-sm text-medicore-blue">Unable to load medical history.</p>;

  const items = data?.items ?? [];
  const activeItems = items.filter((i) => i.status === "active");

  function openAdd(type: MedicalHistoryType) {
    setAddType(type);
    setNotes("");
    setTitle("");
    setSubstance("");
  }

  function submitAdd() {
    if (!addType) return;
    const content: Record<string, string> = {
      source: "clinician",
      notes,
    };
    if (addType === "allergy") content.substance = substance;
    if (addType === "medication") content.medicationName = title;
    if (addType === "medical" || addType === "family") content.conditionName = title;
    if (addType === "surgical") content.procedureName = title;
    if (addType === "other" || addType === "social") content.title = title;
    createItem.mutate({ historyType: addType, content });
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Medical history</h1>
          <p className="text-sm text-muted-foreground">Doctor-only · practice-scoped</p>
        </div>
        <Button asChild size="sm" variant="secondary">
          <Link to={`/app/patients/${patientId}`}>Patient overview</Link>
        </Button>
      </div>

      {SECTIONS.map((section) => {
        const sectionItems = activeItems.filter((i) => i.historyType === section.type);
        return (
          <Card key={section.type}>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-base">{section.label}</CardTitle>
              <Button type="button" size="sm" variant="secondary" onClick={() => openAdd(section.type)}>
                Add
              </Button>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3 text-sm">
                {sectionItems.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-2 last:border-0"
                  >
                    <div>
                      <p>{itemSummary(item)}</p>
                      <p className="text-xs text-muted-foreground">
                        Source: {item.content.source ?? "clinician"} · recorded {item.recordedAt.slice(0, 10)} ·
                        updated {item.updatedAt.slice(0, 10)}
                      </p>
                      {openTimelineId === item.id && practiceId && (
                        <HistoryTimeline historyId={item.id} practiceId={practiceId} />
                      )}
                    </div>
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setOpenTimelineId(openTimelineId === item.id ? null : item.id)}
                      >
                        Timeline
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={archiveItem.isPending}
                        onClick={() => archiveItem.mutate(item.id)}
                      >
                        Archive
                      </Button>
                    </div>
                  </li>
                ))}
                {sectionItems.length === 0 && (
                  <p className="text-muted-foreground">No active entries.</p>
                )}
              </ul>
            </CardContent>
          </Card>
        );
      })}

      {addType && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">New {addType} entry</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {addType === "allergy" && (
              <div className="space-y-2">
                <Label htmlFor="substance">Substance</Label>
                <Input id="substance" value={substance} onChange={(e) => setSubstance(e.target.value)} />
              </div>
            )}
            {addType !== "allergy" && (
              <div className="space-y-2">
                <Label htmlFor="title">Title / name</Label>
                <Input id="title" value={title} onChange={(e) => setTitle(e.target.value)} />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
            </div>
            {createItem.isError && createItem.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{createItem.error.message}</p>
            )}
            <div className="flex gap-2">
              <Button type="button" onClick={submitAdd} disabled={createItem.isPending}>
                Save
              </Button>
              <Button type="button" variant="secondary" onClick={() => setAddType(null)}>
                Cancel
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {items.some((i) => i.status !== "active") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Archived / corrected</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {items
                .filter((i) => i.status !== "active")
                .map((i) => (
                  <li key={i.id}>
                    {i.historyType} · {i.status} · {itemSummary(i)}
                  </li>
                ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}