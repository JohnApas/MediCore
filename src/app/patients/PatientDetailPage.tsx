import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BackLink } from "@/components/atoms/back-link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientDetail } from "@/types/patient";
import type { DemographicRequest } from "@/types/demographics";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useMe } from "@/hooks/use-me";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { GENDERS } from "@/utilities/constants/genders";
import { ageFromBirthdate } from "@/utilities/birthday";
import { PatientLogTrailCard, patientLogTrailQueryKey } from "./PatientLogTrailCard";
import { Button } from "@/components/ui/button";

export function PatientDetailPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const { readOnly } = useActivePractice();

  const { data: requestsData } = useQuery({
    queryKey: ["demographic-requests", patientId, practiceId],
    enabled: Boolean(patientId && practiceId),
    queryFn: () =>
      apiRequest<{ requests: DemographicRequest[] }>(
        `/api/v1/patients/${patientId}/demographic-requests?practiceId=${practiceId}`,
      ),
  });

  const { data, isLoading, isError } = useQuery({
    queryKey: ["patient", patientId, practiceId],
    enabled: Boolean(patientId && practiceId),
    queryFn: () =>
      apiRequest<PatientDetail>(`/api/v1/patients/${patientId}?practiceId=${practiceId}`),
  });

  const endRelationship = useMutation({
    mutationFn: (relationshipId: string) =>
      apiRequest(`/api/v1/doctor-patient-relationships/${relationshipId}/end`, {
        method: "POST",
        json: { endDate: new Date().toISOString().slice(0, 10), reason: "Ended from patient profile" },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId, practiceId] });
      await queryClient.invalidateQueries({ queryKey: patientLogTrailQueryKey(patientId, practiceId ?? "") });
    },
  });

  if (!practiceId) {
    return <p className="text-sm text-muted-foreground">Select a practice to view this patient.</p>;
  }

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !data) return <p className="text-sm text-medicore-blue">Patient not available in this practice.</p>;

  const demo = data.demographics;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <BackLink to="/app/patients" label="Back to patients" />
        <div>
          <h1 className="text-2xl font-semibold">
            {demo ? `${demo.firstName} ${demo.lastName}` : data.patient.patientNumber}
          </h1>
          <p className="text-sm text-muted-foreground">
            {data.patient.patientNumber} · {data.patient.patientStatus}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {!readOnly && (
          <>
            <Button asChild size="sm">
              <Link to={`/app/patients/${patientId}/demographics/edit`}>Edit demographics</Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to={`/app/patients/${patientId}/link-doctor`}>Link doctor</Link>
            </Button>
          </>
        )}
        {isDoctor && (
          <>
            <Button asChild size="sm" variant="secondary">
              <Link to={`/app/patients/${patientId}/medical-history`}>Medical history</Link>
            </Button>
            <Button asChild size="sm" variant="secondary">
              <Link to={`/app/patients/${patientId}/clinical-records`}>Clinical records</Link>
            </Button>
          </>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Demographics (approved snapshot)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">Birthdate</span>
            <br />
            {demo?.dateOfBirth ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Age</span>
            <br />
            {ageFromBirthdate(demo?.dateOfBirth) ?? "—"}
          </p>
          <p>
            <span className="text-muted-foreground">Sex</span>
            <br />
            {GENDERS.find((g) => g.value === data?.patient.gender)?.label ?? "—"}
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
            <span className="text-muted-foreground">Address</span>
            <br />
            {[demo?.addressLine1, demo?.cityMunicipality, demo?.province].filter(Boolean).join(", ") || "—"}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Demographic change history</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {(requestsData?.requests ?? []).map((req) => (
              <li key={req.id} className="flex justify-between gap-3 border-b border-border pb-2 last:border-0">
                <span>{req.status}</span>
                <span className="text-muted-foreground">{req.submittedAt ?? req.reviewedAt ?? "draft"}</span>
              </li>
            ))}
            {(requestsData?.requests.length ?? 0) === 0 && (
              <p className="text-muted-foreground">No change requests yet.</p>
            )}
          </ul>
        </CardContent>
      </Card>

      <PatientLogTrailCard patientId={patientId} practiceId={practiceId} isDoctor={isDoctor} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Doctor relationships (this practice)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {data.relationships.map((r) => (
              <li
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2 last:border-0"
              >
                <span>{r.relationshipType}</span>
                <span className="text-muted-foreground">
                  {r.status} · since {r.startDate}
                </span>
                {isDoctor && r.status === "active" && (
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={endRelationship.isPending}
                    onClick={() => endRelationship.mutate(r.id)}
                  >
                    End
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {endRelationship.isError && endRelationship.error instanceof ApiClientError && (
            <p className="mt-2 text-sm text-medicore-blue">{endRelationship.error.message}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}