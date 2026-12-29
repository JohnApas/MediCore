import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BackLink } from "@/components/atoms/back-link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useActivePractice } from "@/hooks/use-active-practice";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";
import { usePracticeStore } from "@/stores/practice-store";
import type { PatientDetail } from "@/types/patient";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { GENDERS } from "@/utilities/constants/genders";
import { ageFromBirthdate } from "@/utilities/birthday";
import { PatientLinkDoctorModal } from "./PatientLinkDoctorModal";
import { PatientLogTrailButton, PatientLogTrailCard, patientLogTrailQueryKey } from "./PatientLogTrailCard";
import { PatientMedicalHistoryModal } from "./PatientMedicalHistoryModal";

export function PatientDetailPage() {
  const { patientId = "" } = useParams();
  const practiceId = usePracticeStore((s) => s.activePracticeId);
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const { readOnly } = useActivePractice();
  const [showLinkDoctorModal, setShowLinkDoctorModal] = useState(false);
  const [showMedicalHistoryModal, setShowMedicalHistoryModal] = useState(false);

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
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center gap-3">
        <BackLink to="/app/patients" label="Back to patients" />
        <div>
          <h1 className="text-2xl font-semibold">
            {demo ? `${demo.firstName} ${demo.lastName}` : data.patient.patientNumber}
          </h1>
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>{data.patient.patientNumber}</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs capitalize",
                data.patient.patientStatus === "inactive"
                  ? "bg-medicore-red text-medicore-white"
                  : "bg-accent text-accent-foreground",
              )}
            >
              {data.patient.patientStatus}
            </span>
          </p>
        </div>
        <PatientLogTrailButton
          patientId={patientId}
          practiceId={practiceId}
          isDoctor={isDoctor}
          className="ml-auto md:hidden"
        />
      </div>

      {isDoctor && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => setShowMedicalHistoryModal(true)}>
            Medical history
          </Button>
          <Button asChild size="sm">
            <Link to={`/app/patients/${patientId}/clinical-records`}>Clinical records</Link>
          </Button>
        </div>
      )}

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem] lg:grid-cols-2">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Demographics</CardTitle>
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
              <p className="sm:col-span-2">
                <span className="text-muted-foreground">Email</span>
                <br />
                <span className="break-all">{demo?.email ?? "—"}</span>
              </p>
              <p className="sm:col-span-2">
                <span className="text-muted-foreground">Address</span>
                <br />
                {[demo?.addressLine1, demo?.cityMunicipality, demo?.province].filter(Boolean).join(", ") || "—"}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3">
              <CardTitle className="text-base">Doctors</CardTitle>
              {!readOnly && (
                <Button type="button" size="sm" onClick={() => setShowLinkDoctorModal(true)}>
                  Add a Doctor
                </Button>
              )}
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {data.relationships.map((r) => (
                  <li
                    key={r.id}
                    className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-2 last:border-0"
                  >
                    <span>{r.relationshipType}</span>
                    <span className="flex items-center gap-2 text-muted-foreground">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-xs capitalize",
                          r.status === "ended"
                            ? "bg-medicore-red text-medicore-white"
                            : "bg-accent text-accent-foreground",
                        )}
                      >
                        {r.status}
                      </span>
                      <span>since {r.startDate}</span>
                    </span>
                    {isDoctor && r.status === "active" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="destructive"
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

        <PatientLogTrailCard
          patientId={patientId}
          practiceId={practiceId}
          isDoctor={isDoctor}
          className="min-w-0 max-md:hidden md:sticky md:top-20 lg:static"
          listClassName="md:max-h-[min(28rem,calc(100dvh-16rem))] lg:max-h-[28rem]"
        />
      </div>

      {showLinkDoctorModal && practiceId && (
        <PatientLinkDoctorModal
          patientId={patientId}
          practiceId={practiceId}
          linkedDoctorIds={data.relationships
            .filter((r) => r.status === "active")
            .map((r) => r.doctorId)}
          onClose={() => setShowLinkDoctorModal(false)}
        />
      )}

      {showMedicalHistoryModal && practiceId && (
        <PatientMedicalHistoryModal
          patientId={patientId}
          practiceId={practiceId}
          onClose={() => setShowMedicalHistoryModal(false)}
        />
      )}
    </div>
  );
}