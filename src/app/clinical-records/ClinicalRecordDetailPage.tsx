import { useEffect, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BackLink } from "@/components/atoms/back-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { ClinicalDiagnosis, ClinicalRecord, DiagnosisInput } from "@/types/clinical-record";
import type { Icd10Code } from "@/types/icd10";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

type FormState = {
  encounterDate: string;
  recordType: ClinicalRecord["recordType"];
  chiefComplaint: string;
  historyOfPresentIllness: string;
  physicalExamination: string;
  assessment: string;
  plan: string;
};

function recordToForm(record: ClinicalRecord): FormState {
  return {
    encounterDate: record.encounterDate.slice(0, 16),
    recordType: record.recordType,
    chiefComplaint: record.chiefComplaint ?? "",
    historyOfPresentIllness: record.historyOfPresentIllness ?? "",
    physicalExamination: record.physicalExamination ?? "",
    assessment: record.assessment ?? "",
    plan: record.plan ?? "",
  };
}

export function ClinicalRecordDetailPage() {
  const { recordId, patientId: patientIdParam } = useParams();
  const location = useLocation();
  const isCreate = location.pathname.endsWith("/new");
  const patientId = patientIdParam ?? "";
  const practiceId = usePracticeStore((s) => s.activePracticeId) ?? "";
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const [form, setForm] = useState<FormState>({
    encounterDate: new Date().toISOString().slice(0, 16),
    recordType: "consultation",
    chiefComplaint: "",
    historyOfPresentIllness: "",
    physicalExamination: "",
    assessment: "",
    plan: "",
  });
  const [icdQuery, setIcdQuery] = useState("");
  const [diagnoses, setDiagnoses] = useState<DiagnosisInput[]>([]);
  const [amendReason, setAmendReason] = useState("");
  const [showAmend, setShowAmend] = useState(false);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["clinical-record", recordId, practiceId],
    enabled: Boolean(recordId && practiceId && isDoctor && !isCreate),
    queryFn: () =>
      apiRequest<{
        record: ClinicalRecord;
        diagnoses: ClinicalDiagnosis[];
        versions: { versionNumber: number; versionType: string; amendmentReason: string | null; changedAt: string }[];
      }>(`/api/v1/clinical-records/${recordId}?practiceId=${practiceId}`),
  });

  useEffect(() => {
    if (data?.record) {
      setForm(recordToForm(data.record));
      setDiagnoses(
        data.diagnoses.map((d) => ({
          icd10CodeId: d.icd10CodeId ?? undefined,
          code: d.codeSnapshot,
          description: d.descriptionSnapshot,
          diagnosisType: d.diagnosisType,
          notes: d.notes ?? undefined,
        })),
      );
    }
  }, [data?.record, data?.diagnoses]);

  const { data: icdResults } = useQuery({
    queryKey: ["icd10", icdQuery, practiceId],
    enabled: icdQuery.length >= 2 && isDoctor && Boolean(practiceId),
    queryFn: () =>
      apiRequest<{ codes: Icd10Code[] }>(
        `/api/v1/icd10?q=${encodeURIComponent(icdQuery)}&limit=8&practiceId=${practiceId}`,
      ),
  });

  const record = data?.record;
  const readOnly = Boolean(record && record.status !== "draft" && !showAmend);

  const saveDraft = useMutation({
    mutationFn: async () => {
      const payload = {
        practiceId,
        encounterDate: new Date(form.encounterDate).toISOString(),
        recordType: form.recordType,
        chiefComplaint: form.chiefComplaint || undefined,
        historyOfPresentIllness: form.historyOfPresentIllness || undefined,
        physicalExamination: form.physicalExamination || undefined,
        assessment: form.assessment || undefined,
        plan: form.plan || undefined,
        diagnoses: diagnoses.length ? diagnoses : undefined,
      };
      if (isCreate) {
        return apiRequest<{ record: ClinicalRecord }>(
          `/api/v1/patients/${patientId}/clinical-records`,
          { method: "POST", json: payload },
        );
      }
      return apiRequest(`/api/v1/clinical-records/${recordId}`, {
        method: "PATCH",
        json: payload,
      });
    },
    onSuccess: async (res) => {
      if (isCreate) {
        const created = (res as { record: ClinicalRecord }).record;
        navigate(`/app/clinical-records/${created.id}`);
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["clinical-record", recordId] });
    },
  });

  const signRecord = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/clinical-records/${recordId}/sign`, {
        method: "POST",
        json: { practiceId },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["clinical-record", recordId] });
    },
  });

  const amendRecord = useMutation({
    mutationFn: () =>
      apiRequest(`/api/v1/clinical-records/${recordId}/amendments`, {
        method: "POST",
        json: {
          practiceId,
          amendmentReason: amendReason,
          chiefComplaint: form.chiefComplaint || undefined,
          assessment: form.assessment || undefined,
          plan: form.plan || undefined,
          diagnoses: diagnoses.length ? diagnoses : undefined,
        },
      }),
    onSuccess: async () => {
      setShowAmend(false);
      await queryClient.invalidateQueries({ queryKey: ["clinical-record", recordId] });
    },
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }

  if (!isDoctor) {
    return <p className="text-sm text-muted-foreground">Clinical records are doctor-only.</p>;
  }

  if (!isCreate && isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!isCreate && (isError || !record)) {
    return <p className="text-sm text-medicore-blue">Clinical record not available.</p>;
  }

  const setField = (key: keyof FormState, value: string) => {
    if (readOnly) return;
    setForm((f) => ({ ...f, [key]: value }));
  };

  function addDiagnosis(code: Icd10Code) {
    setDiagnoses((d) => [
      ...d,
      {
        icd10CodeId: code.id,
        code: code.code,
        description: code.description,
        diagnosisType: d.length === 0 ? "primary" : "secondary",
      },
    ]);
    setIcdQuery("");
  }

  const backTo = isCreate
    ? `/app/patients/${patientId}/clinical-records`
    : record
      ? `/app/patients/${record.patientId}/clinical-records`
      : "/app/patients";

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <BackLink to={backTo} label="Back to records" />
          <div>
            <h1 className="text-2xl font-semibold">{isCreate ? "New clinical record" : "Clinical record"}</h1>
            {record && (
              <p className="text-sm text-muted-foreground">
                {record.recordType} · {record.status}
              </p>
            )}
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Encounter</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2 sm:col-span-2">
            <Label>Encounter date</Label>
            <Input
              type="datetime-local"
              value={form.encounterDate}
              disabled={readOnly}
              onChange={(e) => setField("encounterDate", e.target.value)}
            />
          </div>
          {(
            [
              ["chiefComplaint", "Chief complaint"],
              ["historyOfPresentIllness", "History of present illness"],
              ["physicalExamination", "Physical examination"],
              ["assessment", "Assessment"],
              ["plan", "Plan"],
            ] as const
          ).map(([key, label]) => (
            <div key={key} className="space-y-2 sm:col-span-2">
              <Label>{label}</Label>
              <Input
                value={form[key]}
                disabled={readOnly}
                onChange={(e) => setField(key, e.target.value)}
              />
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Diagnoses (ICD-10)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <ul className="space-y-1 text-sm">
            {diagnoses.map((d, i) => (
              <li key={i}>
                {d.code} — {d.description} ({d.diagnosisType})
              </li>
            ))}
            {diagnoses.length === 0 && <p className="text-muted-foreground">No diagnoses added.</p>}
          </ul>
          {!readOnly && (
            <>
              <Input
                placeholder="Search ICD-10…"
                value={icdQuery}
                onChange={(e) => setIcdQuery(e.target.value)}
              />
              <ul className="text-sm">
                {(icdResults?.codes ?? []).map((code) => (
                  <li key={code.id}>
                    <button
                      type="button"
                      className="text-medicore-cyan hover:underline"
                      onClick={() => addDiagnosis(code)}
                    >
                      {code.code} — {code.description}
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </CardContent>
      </Card>

      {record && (record.status === "signed" || record.status === "amended") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Signed record</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Signed {record.signedAt?.slice(0, 19) ?? "—"}
          </CardContent>
        </Card>
      )}

      {data?.versions && data.versions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Version history</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {data.versions.map((v) => (
                <li key={v.versionNumber}>
                  v{v.versionNumber} · {v.versionType}
                  {v.amendmentReason ? ` — ${v.amendmentReason}` : ""} · {v.changedAt.slice(0, 10)}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap gap-2">
        {(isCreate || record?.status === "draft") && (
          <Button type="button" disabled={saveDraft.isPending} onClick={() => saveDraft.mutate()}>
            {isCreate ? "Create draft" : "Save draft"}
          </Button>
        )}
        {record?.status === "draft" && (
          <Button
            type="button"
            variant="secondary"
            disabled={signRecord.isPending}
            onClick={() => signRecord.mutate()}
          >
            Sign record
          </Button>
        )}
        {(record?.status === "signed" || record?.status === "amended") && !showAmend && (
          <Button type="button" variant="secondary" onClick={() => setShowAmend(true)}>
            Amend
          </Button>
        )}
      </div>

      {showAmend && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Amendment</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label>Reason (required)</Label>
              <Input value={amendReason} onChange={(e) => setAmendReason(e.target.value)} />
            </div>
            {amendRecord.isError && amendRecord.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{amendRecord.error.message}</p>
            )}
            <Button
              type="button"
              disabled={!amendReason.trim() || amendRecord.isPending}
              onClick={() => amendRecord.mutate()}
            >
              Submit amendment
            </Button>
          </CardContent>
        </Card>
      )}

      {(saveDraft.isError || signRecord.isError) && (
        <p className="text-sm text-medicore-blue">
          {(saveDraft.error ?? signRecord.error) instanceof ApiClientError
            ? (saveDraft.error ?? signRecord.error)?.message
            : "Request failed"}
        </p>
      )}
    </div>
  );
}