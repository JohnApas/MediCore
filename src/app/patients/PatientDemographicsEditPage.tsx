import { z } from "zod";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useZodForm } from "@/hooks/use-zod-form";
import { usePracticeStore } from "@/stores/practice-store";
import type { DemographicRequestDetail, DemographicSnapshot } from "@/types/demographics";
import type { PatientDetail } from "@/types/patient";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  firstName: z.string().min(1),
  middleName: z.string().optional(),
  lastName: z.string().min(1),
  suffix: z.string().optional(),
  dateOfBirth: z.string().optional(),
  mobileNumber: z.string().optional(),
  email: z.string().optional(),
  addressLine1: z.string().optional(),
  cityMunicipality: z.string().optional(),
  province: z.string().optional(),
  countryCode: z.string().optional(),
  changeSummary: z.string().optional(),
});

function ComparisonTable({ detail }: { detail: DemographicRequestDetail }) {
  return (
    <table className="mt-4 w-full border-collapse text-sm">
      <thead>
        <tr className="border-b border-border text-left text-muted-foreground">
          <th className="py-2 pr-4">Field</th>
          <th className="py-2 pr-4">Before</th>
          <th className="py-2">After</th>
        </tr>
      </thead>
      <tbody>
        {detail.items.map((item) => (
          <tr key={item.id} className="border-b border-border">
            <td className="py-2 pr-4 font-medium">{item.fieldName}</td>
            <td className="py-2 pr-4 text-muted-foreground">{String(item.oldValue ?? "—")}</td>
            <td className="py-2">{String(item.newValue ?? "—")}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function PatientDemographicsEditPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { readOnly } = useActivePractice();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [draftId, setDraftId] = useState<string | null>(null);
  const [preview, setPreview] = useState<DemographicRequestDetail | null>(null);

  const { data: patient } = useQuery({
    queryKey: ["patient", patientId, practiceId],
    enabled: Boolean(patientId && practiceId),
    queryFn: () =>
      apiRequest<PatientDetail>(`/api/v1/patients/${patientId}?practiceId=${practiceId}`),
  });

  const demo = patient?.demographics;
  const form = useZodForm(schema, {
    firstName: demo?.firstName ?? "",
    middleName: demo?.middleName ?? "",
    lastName: demo?.lastName ?? "",
    suffix: demo?.suffix ?? "",
    dateOfBirth: demo?.dateOfBirth ?? "",
    mobileNumber: demo?.mobileNumber ?? "",
    email: demo?.email ?? "",
    addressLine1: demo?.addressLine1 ?? "",
    cityMunicipality: demo?.cityMunicipality ?? "",
    province: demo?.province ?? "",
    countryCode: demo?.countryCode ?? "PH",
    changeSummary: "",
  });

  useEffect(() => {
    if (!demo) return;
    form.reset({
      firstName: demo.firstName,
      middleName: demo.middleName ?? "",
      lastName: demo.lastName,
      suffix: demo.suffix ?? "",
      dateOfBirth: demo.dateOfBirth ?? "",
      mobileNumber: demo.mobileNumber ?? "",
      email: demo.email ?? "",
      addressLine1: demo.addressLine1 ?? "",
      cityMunicipality: demo.cityMunicipality ?? "",
      province: demo.province ?? "",
      countryCode: demo.countryCode ?? "PH",
      changeSummary: "",
    });
  }, [demo, form]);

  type SaveDraftResponse = {
    request: DemographicRequestDetail["request"];
    items: DemographicRequestDetail["items"];
    before: DemographicSnapshot | null;
    after: DemographicSnapshot;
  };

  const saveDraft = useMutation({
    mutationFn: async (values: z.infer<typeof schema>) => {
      if (!practiceId) throw new Error("No practice");
      const { changeSummary, ...proposedValues } = values;
      const payload = {
        practiceId,
        proposedValues,
        changeSummary,
      };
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
    onSuccess: (data) => {
      setDraftId(data.request.id);
      setPreview({
        request: data.request,
        items: data.items,
        before: data.before,
        after: data.after,
        isStale: false,
        currentDemographicsVersionId: null,
      });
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
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      navigate(`/app/patients/${patientId}`);
    },
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }
  if (readOnly) return <Navigate to={`/app/patients/${patientId}`} replace />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Edit demographics</h1>
        <Button asChild variant="secondary" size="sm">
          <Link to={`/app/patients/${patientId}`}>Back to patient</Link>
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Changes are saved as a draft, then submitted for doctor approval. The approved snapshot updates
        only after approval.
      </p>

      <Card>
        <CardContent className="pt-6">
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => saveDraft.mutate(values))}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" {...form.register("firstName")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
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
            <div className="space-y-2">
              <Label htmlFor="changeSummary">Summary for approver</Label>
              <Input id="changeSummary" {...form.register("changeSummary")} />
            </div>

            {saveDraft.isError && saveDraft.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{saveDraft.error.message}</p>
            )}

            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={saveDraft.isPending}>
                {saveDraft.isPending ? "Saving…" : draftId ? "Update draft" : "Save draft"}
              </Button>
              {draftId && (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitRequest.isPending}
                  onClick={() => submitRequest.mutate()}
                >
                  Submit for approval
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      {preview && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Before / after</CardTitle>
          </CardHeader>
          <CardContent>
            <ComparisonTable detail={preview} />
            {submitRequest.isError && submitRequest.error instanceof ApiClientError && (
              <p className="mt-3 text-sm text-medicore-blue">{submitRequest.error.message}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}