import { z } from "zod";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { BackLink } from "@/components/atoms/back-link";
import { GenderToggle } from "@/components/molecules/gender-toggle";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useZodForm } from "@/hooks/use-zod-form";
import { usePracticeStore } from "@/stores/practice-store";
import type { DemographicRequestDetail } from "@/types/demographics";
import type { PatientDetail } from "@/types/patient";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { patientLogTrailQueryKey } from "./PatientLogTrailCard";

const schema = z.object({
  firstName: z.string().min(1),
  middleName: z.string().optional(),
  lastName: z.string().min(1),
  suffix: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.string().nullish(),
  mobileNumber: z.string().optional(),
  email: z.string().optional(),
  addressLine1: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
  countryCode: z.string().optional(),
  approverDoctorId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

const remarksSchema = z.object({
  changeSummary: z.string().trim().min(1, "Remarks are required").max(2000),
});

type SaveInput = { values: FormValues; changeSummary: string };

const FORM_ID = "demographics-edit-form";

const selectClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";

function splitValues(values: FormValues) {
  const { approverDoctorId, gender, ...rest } = values;
  return { approverDoctorId, proposedValues: { ...rest, gender: gender || null } };
}

function RemarksDialog({
  title,
  confirmLabel,
  defaultRemarks,
  pending,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  confirmLabel: string;
  defaultRemarks: string;
  pending: boolean;
  error: unknown;
  onConfirm: (changeSummary: string) => void;
  onClose: () => void;
}) {
  const form = useZodForm(remarksSchema, { changeSummary: defaultRemarks });
  const { errors } = form.formState;

  return (
    <ModalDialog
      title={title}
      description="Explain why this is changing. Remarks appear in the patient's log trail."
      onClose={onClose}
      dismissible={!pending}
    >
      <form
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => onConfirm(values.changeSummary.trim()))}
      >
        <div className="space-y-2">
          <Label htmlFor="changeSummary" required>
            Remarks
          </Label>
          <Input
            id="changeSummary"
            autoFocus
            placeholder="For example: typo at registration"
            aria-invalid={Boolean(errors.changeSummary)}
            {...form.register("changeSummary")}
          />
          {errors.changeSummary?.message && (
            <p className="text-sm text-medicore-blue">{errors.changeSummary.message}</p>
          )}
        </div>
        {error instanceof ApiClientError && <p className="text-sm text-medicore-blue">{error.message}</p>}
        <ModalActions>
          <Button type="button" variant="destructive" onClick={onClose} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : confirmLabel}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}

export function PatientDemographicsEditPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { readOnly } = useActivePractice();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draftId, setDraftId] = useState<string | null>(null);
  const [pendingValues, setPendingValues] = useState<FormValues | null>(null);
  const [lastRemarks, setLastRemarks] = useState("");

  const { data: patient, isLoading } = useQuery({
    queryKey: ["patient", patientId, practiceId],
    enabled: Boolean(patientId && practiceId),
    queryFn: () =>
      apiRequest<PatientDetail>(`/api/v1/patients/${patientId}?practiceId=${practiceId}`),
  });

  const demo = patient?.demographics;
  const mode = patient?.demographicsEditMode;
  const approvers = patient?.demographicsApprovers ?? [];
  const sexRecorded = Boolean(demo?.gender);
  const noApprover = mode === "draft" && approvers.length === 0;

  const form = useZodForm(schema, {
    firstName: demo?.firstName ?? "",
    middleName: demo?.middleName ?? "",
    lastName: demo?.lastName ?? "",
    suffix: demo?.suffix ?? "",
    dateOfBirth: demo?.dateOfBirth ?? "",
    gender: demo?.gender ?? null,
    mobileNumber: demo?.mobileNumber ?? "",
    email: demo?.email ?? "",
    addressLine1: demo?.addressLine1 ?? "",
    cityMunicipality: demo?.cityMunicipality ?? "",
    province: demo?.province ?? "",
    countryCode: demo?.countryCode ?? "PH",
    approverDoctorId: "",
  });
  const { errors, dirtyFields, isDirty } = form.formState;

  useEffect(() => {
    const demo = patient?.demographics;
    if (!demo) return;
    const approvers = patient.demographicsApprovers;
    form.reset({
      firstName: demo.firstName,
      middleName: demo.middleName ?? "",
      lastName: demo.lastName,
      suffix: demo.suffix ?? "",
      dateOfBirth: demo.dateOfBirth ?? "",
      gender: demo.gender ?? null,
      mobileNumber: demo.mobileNumber ?? "",
      email: demo.email ?? "",
      addressLine1: demo.addressLine1 ?? "",
      cityMunicipality: demo.cityMunicipality ?? "",
      province: demo.province ?? "",
      countryCode: demo.countryCode ?? "PH",
      approverDoctorId: approvers.length === 1 ? approvers[0].doctorId : "",
    });
  }, [patient, form]);

  async function refreshPatient() {
    await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
    await queryClient.invalidateQueries({ queryKey: patientLogTrailQueryKey(patientId, practiceId ?? "") });
  }

  type SaveDraftResponse = { request: DemographicRequestDetail["request"] };

  const saveDraft = useMutation({
    mutationFn: async ({ values, changeSummary }: SaveInput) => {
      if (!practiceId) throw new Error("No practice");
      const { approverDoctorId, proposedValues } = splitValues(values);
      const payload = { practiceId, proposedValues, changeSummary, approverDoctorId };
      if (draftId) {
        return apiRequest<SaveDraftResponse>(`/api/v1/demographic-requests/${draftId}`, {
          method: "PATCH",
          json: payload,
        });
      }
      return apiRequest<SaveDraftResponse>(`/api/v1/patients/${patientId}/demographic-requests`, {
        method: "POST",
        json: payload,
      });
    },
    onSuccess: (data, { values, changeSummary }) => {
      setPendingValues(null);
      setLastRemarks(changeSummary);
      setDraftId(data.request.id);
      form.reset(values);
    },
  });

  const submitRequest = useMutation({
    mutationFn: async () => {
      if (!draftId || !practiceId) throw new Error("Save a draft first");
      return apiRequest<{ request: { id: string }; isStale: boolean }>(
        `/api/v1/demographic-requests/${draftId}/submit?practiceId=${practiceId}`,
        { method: "POST", json: {} },
      );
    },
    onSuccess: async () => {
      await refreshPatient();
      navigate(`/app/patients/${patientId}`);
    },
  });

  const saveDirect = useMutation({
    mutationFn: async ({ values, changeSummary }: SaveInput) => {
      if (!practiceId || !demo) throw new Error("No practice");
      const { proposedValues } = splitValues(values);
      return apiRequest(`/api/v1/patients/${patientId}/demographic-changes`, {
        method: "POST",
        json: { practiceId, baseDemographicsVersionId: demo.id, proposedValues, changeSummary },
      });
    },
    onSuccess: async () => {
      await refreshPatient();
      navigate(`/app/patients/${patientId}`);
    },
  });

  function onSubmit(values: FormValues) {
    if (mode === "draft" && !values.approverDoctorId) {
      form.setError("approverDoctorId", { message: "Choose the doctor who will approve this change" });
      return;
    }
    saveDirect.reset();
    saveDraft.reset();
    setPendingValues(values);
  }

  function onConfirmRemarks(changeSummary: string) {
    if (!pendingValues) return;
    const input = { values: pendingValues, changeSummary };
    if (mode === "direct") saveDirect.mutate(input);
    else saveDraft.mutate(input);
  }

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }
  if (readOnly || mode === "none") return <Navigate to={`/app/patients/${patientId}`} replace />;
  if (isLoading || !patient) return <p className="text-sm text-muted-foreground">Loading…</p>;

  const savePending = mode === "direct" ? saveDirect.isPending : saveDraft.isPending;
  const saveLabel = mode === "direct" ? "Save changes" : draftId ? "Update draft" : "Save draft";
  // Picking an approver alone is not a demographic change, but it is a valid draft update.
  const hasChanges = draftId
    ? isDirty
    : Object.keys(dirtyFields).some((field) => field !== "approverDoctorId");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <BackLink to={`/app/patients/${patientId}`} label="Back to patient" />
        <h1 className="text-2xl font-semibold">Edit demographics</h1>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {mode === "direct" ? (
            <Button type="submit" form={FORM_ID} disabled={savePending || !hasChanges}>
              {saveLabel}
            </Button>
          ) : (
            <>
              <Button type="submit" form={FORM_ID} disabled={savePending || noApprover || !hasChanges}>
                {saveLabel}
              </Button>
              {draftId && (
                <Button
                  type="button"
                  className="bg-medicore-blue text-medicore-white hover:bg-medicore-blue/90"
                  disabled={submitRequest.isPending || noApprover}
                  onClick={() => submitRequest.mutate()}
                >
                  Submit for approval
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        {mode === "direct"
          ? "As this patient's doctor, your changes apply immediately. When you save, you'll be asked for remarks explaining the change; they appear in the log trail."
          : "Changes are saved as a draft, then submitted to the doctor you choose for approval. When you save the draft, you'll be asked for remarks. The approved snapshot updates only after approval."}
      </p>

      {submitRequest.error instanceof ApiClientError && (
        <p className="text-sm text-medicore-blue">{submitRequest.error.message}</p>
      )}

      <Card>
        <CardContent className="pt-6">
          <form id={FORM_ID} className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName" required>
                  First name
                </Label>
                <Input id="firstName" {...form.register("firstName")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" required>
                  Last name
                </Label>
                <Input id="lastName" {...form.register("lastName")} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="dateOfBirth">Date of birth</Label>
                <Input id="dateOfBirth" type="date" {...form.register("dateOfBirth")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mobileNumber">Mobile</Label>
                <Input id="mobileNumber" {...form.register("mobileNumber")} />
              </div>
            </div>
            <GenderToggle legend="Sex" required={sexRecorded} registration={form.register("gender")} />
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" {...form.register("email")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="addressLine1">Address</Label>
              <Input id="addressLine1" {...form.register("addressLine1")} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="cityMunicipality">City</Label>
                <Input id="cityMunicipality" {...form.register("cityMunicipality")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="province">Province</Label>
                <Input id="province" {...form.register("province")} />
              </div>
            </div>

            {mode === "draft" && (
              <div className="space-y-2">
                <Label htmlFor="approverDoctorId" required>
                  Approver
                </Label>
                {noApprover ? (
                  <p className="text-sm text-medicore-blue">
                    No doctor in this practice is actively linked to this patient, so there is no one to
                    approve a change. Link a doctor first.
                  </p>
                ) : (
                  <select
                    id="approverDoctorId"
                    className={selectClass}
                    aria-invalid={Boolean(errors.approverDoctorId)}
                    {...form.register("approverDoctorId")}
                  >
                    <option value="">Select a doctor</option>
                    {approvers.map((approver) => (
                      <option key={approver.doctorId} value={approver.doctorId}>
                        {approver.displayName}
                        {approver.isPrimary ? " (primary)" : ""}
                      </option>
                    ))}
                  </select>
                )}
                {errors.approverDoctorId?.message && (
                  <p className="text-sm text-medicore-blue">{errors.approverDoctorId.message}</p>
                )}
              </div>
            )}
          </form>
        </CardContent>
      </Card>

      {pendingValues && (
        <RemarksDialog
          title={saveLabel}
          confirmLabel={saveLabel}
          defaultRemarks={lastRemarks}
          pending={savePending}
          error={mode === "direct" ? saveDirect.error : saveDraft.error}
          onConfirm={onConfirmRemarks}
          onClose={() => setPendingValues(null)}
        />
      )}
    </div>
  );
}
