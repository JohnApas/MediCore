import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { usePracticeStore } from "@/stores/practice-store";
import type { DuplicateCandidate } from "@/types/patient";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  firstName: z.string().min(1),
  middleName: z.string().optional(),
  lastName: z.string().min(1),
  dateOfBirth: z.string().optional(),
  mobileNumber: z.string().optional(),
  email: z.string().email().optional().or(z.literal("")),
});

export function PatientNewPage() {
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const navigate = useNavigate();
  const form = useZodForm(schema, {
    firstName: "",
    middleName: "",
    lastName: "",
    dateOfBirth: "",
    mobileNumber: "",
    email: "",
  });

  const firstName = form.watch("firstName");
  const lastName = form.watch("lastName");
  const dateOfBirth = form.watch("dateOfBirth");

  const { data: duplicates } = useQuery({
    queryKey: ["duplicate-candidates", practiceId, firstName, lastName, dateOfBirth],
    enabled: Boolean(practiceId && (firstName || lastName)),
    queryFn: () => {
      const params = new URLSearchParams();
      if (firstName) params.set("firstName", firstName);
      if (lastName) params.set("lastName", lastName);
      if (dateOfBirth) params.set("dateOfBirth", dateOfBirth);
      return apiRequest<{ candidates: DuplicateCandidate[] }>(
        `/api/v1/practices/${practiceId}/patients/duplicate-candidates?${params}`,
      );
    },
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ patient: { id: string } }>(`/api/v1/practices/${practiceId}/patients`, {
        method: "POST",
        json: {
          ...values,
          email: values.email || undefined,
        },
      }),
    onSuccess: (data) => {
      navigate(`/app/patients/${data.patient.id}`);
    },
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice before registering a patient.</p>;
  }

  const hasDuplicates = (duplicates?.candidates.length ?? 0) > 0;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold">Register patient</h1>

      {hasDuplicates && (
        <Card className="border-medicore-cyan/40 bg-accent/40">
          <CardHeader>
            <CardTitle className="text-base">Possible duplicates</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              These records look similar. Review before creating a new profile — merging is not automatic.
            </p>
            <ul className="list-disc pl-5">
              {duplicates?.candidates.map((c) => (
                <li key={c.patientId}>
                  <Link className="text-medicore-teal underline" to={`/app/patients/${c.patientId}`}>
                    {c.firstName} {c.lastName} ({c.patientNumber})
                  </Link>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardContent className="pt-6">
          <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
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
              <Label htmlFor="email">Email (optional)</Label>
              <Input id="email" type="email" {...form.register("email")} />
            </div>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Create patient profile"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}