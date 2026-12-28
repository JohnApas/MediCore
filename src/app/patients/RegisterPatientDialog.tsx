import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RequiredMark } from "@/components/atoms/required-mark";
import { GenderToggle } from "@/components/molecules/gender-toggle";
import { ModalActions, ModalCancelButton, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import type { DuplicateCandidate } from "@/types/patient";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { BIRTH_YEARS, birthdayIssue, DAYS, MONTHS, toIsoDate } from "@/utilities/birthday";
import { GENDERS } from "@/utilities/constants/genders";

const selectClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";

const schema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required"),
    middleName: z.string().trim().min(1, "Middle name is required"),
    lastName: z.string().trim().min(1, "Last name is required"),
    gender: z
      .string({ required_error: "Select sex", invalid_type_error: "Select sex" })
      .refine((value) => GENDERS.some((g) => g.value === value), "Select sex"),
    addressLine1: z.string().trim().min(1, "Address is required").max(200),
    birthMonth: z.string().min(1, "Select birth month"),
    birthDay: z.string().min(1, "Select birth day"),
    birthYear: z.string().min(1, "Select birth year"),
    email: z.string().trim().min(1, "Email address is required").email("Enter a valid email address"),
    mobileNumber: z.string().trim().min(1, "Contact number is required").max(32),
  })
  .superRefine((val, ctx) => {
    if (val.birthMonth && val.birthDay && val.birthYear) {
      const issue = birthdayIssue(val.birthYear, val.birthMonth, val.birthDay);
      if (issue) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue.message, path: [issue.path] });
      }
    }
  });

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-sm text-medicore-blue">{message}</p>;
}

export function RegisterPatientDialog({ practiceId, onClose }: { practiceId: string; onClose: () => void }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useZodForm(schema, {
    firstName: "",
    middleName: "",
    lastName: "",
    gender: "",
    addressLine1: "",
    birthMonth: "",
    birthDay: "",
    birthYear: "",
    email: "",
    mobileNumber: "",
  });
  const { errors } = form.formState;
  const birthdayError = errors.birthMonth?.message ?? errors.birthDay?.message ?? errors.birthYear?.message;

  const firstName = form.watch("firstName");
  const lastName = form.watch("lastName");
  const [birthMonth, birthDay, birthYear] = form.watch(["birthMonth", "birthDay", "birthYear"]);
  const dateOfBirth =
    birthMonth && birthDay && birthYear && !birthdayIssue(birthYear, birthMonth, birthDay)
      ? toIsoDate(birthYear, birthMonth, birthDay)
      : "";

  const { data: duplicates } = useQuery({
    queryKey: ["duplicate-candidates", practiceId, firstName, lastName, dateOfBirth],
    enabled: Boolean(firstName || lastName),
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
    mutationFn: (values: z.infer<typeof schema>) => {
      const { birthMonth, birthDay, birthYear, ...fields } = values;
      return apiRequest<{ patient: { id: string } }>(`/api/v1/practices/${practiceId}/patients`, {
        method: "POST",
        json: { ...fields, dateOfBirth: toIsoDate(birthYear, birthMonth, birthDay) },
      });
    },
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["patients", practiceId] });
      onClose();
      navigate(`/app/patients/${data.patient.id}`);
    },
  });

  const candidates = duplicates?.candidates ?? [];

  return (
    <ModalDialog title="Register patient" size="lg" onClose={onClose} dismissible={!mutation.isPending}>
      {candidates.length > 0 && (
        <div className="mb-4 space-y-2 rounded-md border border-medicore-cyan/40 bg-accent/40 p-4 text-sm">
          <p className="font-medium">Possible duplicates</p>
          <p className="text-muted-foreground">
            These records look similar. Review before creating a new profile — merging is not automatic.
          </p>
          <ul className="list-disc pl-5">
            {candidates.map((c) => (
              <li key={c.patientId}>
                <Link className="text-medicore-teal underline" to={`/app/patients/${c.patientId}`}>
                  {c.firstName} {c.lastName} ({c.patientNumber})
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="firstName" required>First name</Label>
            <Input id="firstName" autoFocus aria-invalid={Boolean(errors.firstName)} {...form.register("firstName")} />
            <FieldError message={errors.firstName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="middleName" required>Middle name</Label>
            <Input id="middleName" aria-invalid={Boolean(errors.middleName)} {...form.register("middleName")} />
            <FieldError message={errors.middleName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName" required>Last name</Label>
            <Input id="lastName" aria-invalid={Boolean(errors.lastName)} {...form.register("lastName")} />
            <FieldError message={errors.lastName?.message} />
          </div>
        </div>
        <GenderToggle legend="Sex" registration={form.register("gender")} error={errors.gender?.message} />
        <div className="space-y-2">
          <Label htmlFor="addressLine1" required>Address</Label>
          <Input
            id="addressLine1"
            autoComplete="street-address"
            aria-invalid={Boolean(errors.addressLine1)}
            {...form.register("addressLine1")}
          />
          <FieldError message={errors.addressLine1?.message} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium leading-none">
            Birthday
            <RequiredMark />
          </legend>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label htmlFor="birthMonth" className="sr-only">
                Birth month
              </Label>
              <select
                id="birthMonth"
                className={selectClass}
                aria-invalid={Boolean(errors.birthMonth)}
                {...form.register("birthMonth")}
              >
                <option value="">Month</option>
                {MONTHS.map((name, index) => (
                  <option key={name} value={String(index + 1)}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="birthDay" className="sr-only">
                Birth day
              </Label>
              <select
                id="birthDay"
                className={selectClass}
                aria-invalid={Boolean(errors.birthDay)}
                {...form.register("birthDay")}
              >
                <option value="">Day</option>
                {DAYS.map((day) => (
                  <option key={day} value={String(day)}>
                    {day}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor="birthYear" className="sr-only">
                Birth year
              </Label>
              <select
                id="birthYear"
                className={selectClass}
                aria-invalid={Boolean(errors.birthYear)}
                {...form.register("birthYear")}
              >
                <option value="">Year</option>
                {BIRTH_YEARS.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <FieldError message={birthdayError} />
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="email" required>Email address</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              {...form.register("email")}
            />
            <FieldError message={errors.email?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mobileNumber" required>Contact number</Label>
            <Input
              id="mobileNumber"
              type="tel"
              autoComplete="tel"
              aria-invalid={Boolean(errors.mobileNumber)}
              {...form.register("mobileNumber")}
            />
            <FieldError message={errors.mobileNumber?.message} />
          </div>
        </div>
        {mutation.isError && mutation.error instanceof ApiClientError && (
          <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
        )}
        <ModalActions>
          <ModalCancelButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Create patient profile"}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}
