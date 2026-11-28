import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientDetail } from "@/types/patient";
import { apiRequest } from "@/utilities/api-client";

export function PatientDetailPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);

  const { data, isLoading, isError } = useQuery({
    queryKey: ["patient", patientId, practiceId],
    enabled: Boolean(patientId && practiceId),
    queryFn: () =>
      apiRequest<PatientDetail>(`/api/v1/patients/${patientId}?practiceId=${practiceId}`),
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice to view this patient.</p>;
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-medicore-blue">Patient not available in this practice.</p>;

  const demo = data.demographics;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">
          {demo ? `${demo.firstName} ${demo.lastName}` : data.patient.patientNumber}
        </h1>
        <p className="text-sm text-muted-foreground">
          {data.patient.patientNumber} · {data.patient.patientStatus}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Demographics (approved snapshot)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">DOB</span>
            <br />
            {demo?.dateOfBirth ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Mobile</span>
            <br />
            {demo?.mobileNumber ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Email</span>
            <br />
            {demo?.email ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Location</span>
            <br />
            {[demo?.cityMunicipality, demo?.province].filter(Boolean).join(", ") || "—"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Doctor relationships (this practice)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {data.relationships.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 border-b border-border pb-2 last:border-0">
                <span>{r.relationshipType}</span>
                <span className="text-muted-foreground">
                  {r.status} · since {r.startDate}
                </span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}