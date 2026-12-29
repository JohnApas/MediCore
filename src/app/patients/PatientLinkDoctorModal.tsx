import { z } from "zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ModalActions, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { patientLogTrailQueryKey } from "./PatientLogTrailCard";

type PracticeDoctor = {
  doctorId: string;
  membershipRole: string;
  firstName: string;
  lastName: string;
  licenseNumber: string;
};

const schema = z.object({
  doctorId: z.string().uuid("Select a doctor"),
  relationshipType: z.enum(["primary", "consulting", "referred", "other"]),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

const selectClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";

type PatientLinkDoctorModalProps = {
  patientId: string;
  practiceId: string;
  /** Doctor IDs already linked to this patient (active relationships) */
  linkedDoctorIds: string[];
  onClose: () => void;
};

export function PatientLinkDoctorModal({
  patientId,
  practiceId,
  linkedDoctorIds,
  onClose,
}: PatientLinkDoctorModalProps) {
  const queryClient = useQueryClient();
  const today = new Date().toISOString().slice(0, 10);

  const form = useZodForm(schema, {
    doctorId: "",
    relationshipType: "consulting",
    startDate: today,
  });
  const { errors } = form.formState;

  const { data: doctorsData, isLoading: doctorsLoading } = useQuery({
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
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["patient", patientId] });
      await queryClient.invalidateQueries({ queryKey: patientLogTrailQueryKey(patientId, practiceId) });
      onClose();
    },
  });

  // Filter out doctors who are already linked
  const availableDoctors = (doctorsData?.doctors ?? []).filter(
    (d) => !linkedDoctorIds.includes(d.doctorId)
  );

  const noDoctorsAvailable = !doctorsLoading && availableDoctors.length === 0;

  return (
    <ModalDialog
      title="Link doctor"
      description={
        noDoctorsAvailable
          ? "All doctors in this practice are already linked to this patient."
          : "Add a doctor–patient relationship."
      }
      onClose={onClose}
      dismissible={!mutation.isPending}
    >
      {noDoctorsAvailable ? (
        <ModalActions>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </ModalActions>
      ) : (
        <form
          className="space-y-4"
          onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
        >
          <div className="space-y-2">
            <Label htmlFor="doctorId" required>
              Doctor
            </Label>
            <select
              id="doctorId"
              className={selectClass}
              aria-invalid={Boolean(errors.doctorId)}
              {...form.register("doctorId")}
            >
              <option value="">Select…</option>
              {availableDoctors.map((d) => (
                <option key={d.doctorId} value={d.doctorId}>
                  Dr. {d.firstName} {d.lastName} ({d.licenseNumber})
                </option>
              ))}
            </select>
            {errors.doctorId?.message && (
              <p className="text-sm text-medicore-blue">{errors.doctorId.message}</p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="relationshipType" required>
              Relationship type
            </Label>
            <select
              id="relationshipType"
              className={selectClass}
              {...form.register("relationshipType")}
            >
              <option value="primary">Primary</option>
              <option value="consulting">Consulting</option>
              <option value="referred">Referred</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="startDate" required>
              Start date
            </Label>
            <input
              id="startDate"
              type="date"
              className={selectClass}
              {...form.register("startDate")}
            />
          </div>
          {mutation.isError && mutation.error instanceof ApiClientError && (
            <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
          )}
          <ModalActions>
            <Button type="button" variant="destructive" onClick={onClose} disabled={mutation.isPending}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending || doctorsLoading}>
              {mutation.isPending ? "Linking…" : "Link doctor"}
            </Button>
          </ModalActions>
        </form>
      )}
    </ModalDialog>
  );
}
