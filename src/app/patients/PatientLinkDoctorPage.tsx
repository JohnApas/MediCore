import { z } from "zod";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useZodForm } from "@/hooks/use-zod-form";
import { usePracticeStore } from "@/stores/practice-store";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

type PracticeDoctor = {
  doctorId: string;
  membershipRole: string;
  firstName: string;
  lastName: string;
  licenseNumber: string;
};

const schema = z.object({
  doctorId: z.string().uuid(),
  relationshipType: z.enum(["primary", "consulting", "referred", "other"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export function PatientLinkDoctorPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const { readOnly } = useActivePractice();
  const navigate = useNavigate();
  const today = new Date().toISOString().slice(0, 10);

  const form = useZodForm(schema, {
    doctorId: "",
    relationshipType: "consulting",
    startDate: today,
  });

  const { data: doctorsData } = useQuery({
    queryKey: ["practice-doctors", practiceId],
    enabled: Boolean(practiceId),
    queryFn: () =>
      apiRequest<{ doctors: PracticeDoctor[] }>(`/api/v1/practices/${practiceId}/doctors`),
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ relationship: { id: string } }>("/api/v1/doctor-patient-relationships", {
        method: "POST",
        json: {
          ...values,
          patientId,
          practiceId,
        },
      }),
    onSuccess: () => navigate(`/app/patients/${patientId}`),
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice first.</p>;
  }
  if (readOnly) return <Navigate to={`/app/patients/${patientId}`} replace />;

  const doctors = doctorsData?.doctors ?? [];

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="secondary" size="sm">
          <Link to={`/app/patients/${patientId}`}>Back</Link>
        </Button>
        <h1 className="text-2xl font-semibold">Link doctor</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add doctor–patient relationship</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
          >
            <div className="space-y-2">
              <Label htmlFor="doctorId">Doctor</Label>
              <select
                id="doctorId"
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                {...form.register("doctorId")}
              >
                <option value="">Select…</option>
                {doctors.map((d) => (
                  <option key={d.doctorId} value={d.doctorId}>
                    Dr. {d.firstName} {d.lastName} ({d.licenseNumber})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="relationshipType">Relationship type</Label>
              <select
                id="relationshipType"
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                {...form.register("relationshipType")}
              >
                <option value="primary">Primary</option>
                <option value="consulting">Consulting</option>
                <option value="referred">Referred</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="startDate">Start date</Label>
              <input
                id="startDate"
                type="date"
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                {...form.register("startDate")}
              />
            </div>
            <Button type="submit" disabled={mutation.isPending || doctors.length === 0}>
              Link doctor
            </Button>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}