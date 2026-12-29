import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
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

type PatientMedicalHistoryModalProps = {
  patientId: string;
  practiceId: string;
  onClose: () => void;
};

export function PatientMedicalHistoryModal({ patientId, practiceId, onClose }: PatientMedicalHistoryModalProps) {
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

  if (!isDoctor) {
    return (
      <ModalDialog title="Medical history" onClose={onClose}>
        <p className="text-sm text-muted-foreground">
          Medical history is available to doctors only.
        </p>
        <ModalActions>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </ModalActions>
      </ModalDialog>
    );
  }

  if (isLoading) {
    return (
      <ModalDialog title="Medical history" onClose={onClose} size="xl">
        <p className="text-sm text-muted-foreground">Loading…</p>
      </ModalDialog>
    );
  }

  if (isError) {
    return (
      <ModalDialog title="Medical history" onClose={onClose} size="xl">
        <p className="text-sm text-medicore-blue">Unable to load medical history.</p>
        <ModalActions>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </ModalActions>
      </ModalDialog>
    );
  }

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

  function renderSectionCard(section: { type: MedicalHistoryType; label: string }) {
    const sectionItems = activeItems.filter((i) => i.historyType === section.type);
    return (
      <Card key={section.type} className="flex flex-col">
        <CardHeader className="flex flex-row items-center justify-between gap-3 pb-3">
          <CardTitle className="text-base">{section.label}</CardTitle>
          <button
            type="button"
            onClick={() => openAdd(section.type)}
            className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-medicore-teal/10 hover:text-medicore-teal"
            aria-label={`Add ${section.label.toLowerCase()}`}
          >
            <Plus className="size-4" />
          </button>
        </CardHeader>
        <CardContent className="flex-1 pt-0">
          {sectionItems.length === 0 ? (
            <p className="text-sm text-muted-foreground">No entries</p>
          ) : (
            <ul className="max-h-[16rem] space-y-2 overflow-y-auto text-sm">
              {sectionItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-md border border-border bg-accent/30 p-2"
                >
                  <p className="font-medium text-medicore-navy">{itemSummary(item)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.recordedAt.slice(0, 10)}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button
                      type="button"
                      className="text-xs text-medicore-cyan hover:underline"
                      onClick={() => setOpenTimelineId(openTimelineId === item.id ? null : item.id)}
                    >
                      {openTimelineId === item.id ? "Hide timeline" : "Timeline"}
                    </button>
                    <button
                      type="button"
                      className="text-xs text-medicore-red hover:underline"
                      disabled={archiveItem.isPending}
                      onClick={() => archiveItem.mutate(item.id)}
                    >
                      Archive
                    </button>
                  </div>
                  {openTimelineId === item.id && (
                    <HistoryTimeline historyId={item.id} practiceId={practiceId} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    );
  }

  const otherSection = SECTIONS.find((s) => s.type === "other")!;
  const gridSections = SECTIONS.filter((s) => s.type !== "other");

  return (
    <>
      <ModalDialog title="Medical history" onClose={onClose} size="xl">
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {gridSections.map((section) => renderSectionCard(section))}
          </div>

          {renderSectionCard(otherSection)}

          {items.some((i) => i.status !== "active") && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Archived</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  {items
                    .filter((i) => i.status !== "active")
                    .map((i) => (
                      <li key={i.id} className="flex items-center gap-2">
                        <span className="rounded-full bg-accent px-2 py-0.5 text-xs capitalize">{i.historyType}</span>
                        <span>{itemSummary(i)}</span>
                      </li>
                    ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <ModalActions>
            <Button type="button" onClick={onClose}>
              Close
            </Button>
          </ModalActions>
        </div>
      </ModalDialog>

      {addType && (
        <ModalDialog
          title={`Add ${SECTIONS.find((s) => s.type === addType)?.label.toLowerCase() ?? addType}`}
          onClose={() => setAddType(null)}
          dismissible={!createItem.isPending}
        >
          <div className="space-y-4">
            {addType === "allergy" && (
              <div className="space-y-2">
                <Label htmlFor="substance" required>
                  Substance
                </Label>
                <Input
                  id="substance"
                  autoFocus
                  value={substance}
                  onChange={(e) => setSubstance(e.target.value)}
                  placeholder="e.g., Penicillin"
                />
              </div>
            )}
            {addType !== "allergy" && (
              <div className="space-y-2">
                <Label htmlFor="title" required>
                  {addType === "medication" ? "Medication name" : addType === "surgical" ? "Procedure name" : "Condition / title"}
                </Label>
                <Input
                  id="title"
                  autoFocus
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={
                    addType === "medication"
                      ? "e.g., Metformin 500mg"
                      : addType === "surgical"
                        ? "e.g., Appendectomy"
                        : "e.g., Diabetes Type 2"
                  }
                />
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="notes">Notes</Label>
              <Input
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional details…"
              />
            </div>
            {createItem.isError && createItem.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{createItem.error.message}</p>
            )}
            <ModalActions>
              <Button type="button" variant="destructive" onClick={() => setAddType(null)} disabled={createItem.isPending}>
                Cancel
              </Button>
              <Button type="button" onClick={submitAdd} disabled={createItem.isPending}>
                {createItem.isPending ? "Saving…" : "Save"}
              </Button>
            </ModalActions>
          </div>
        </ModalDialog>
      )}
    </>
  );
}
