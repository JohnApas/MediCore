import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GenderToggle } from "@/components/molecules/gender-toggle";
import { ModalActions, ModalCancelButton, ModalDialog } from "@/components/molecules/modal-dialog";
import { RequiredMark } from "@/components/atoms/required-mark";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import type { MeResponse } from "@/types/auth";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { BIRTH_YEARS as YEARS, birthdayIssue, DAYS, MONTHS, toIsoDate } from "@/utilities/birthday";
import { GENDERS } from "@/utilities/constants/genders";

const selectClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";
const FORM_ID = "profile-edit-modal-form";

const schema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required"),
    middleName: z.string().max(120).optional(),
    lastName: z.string().trim().min(1, "Last name is required"),
    birthMonth: z.string().min(1, "Select your birth month"),
    birthDay: z.string().min(1, "Select your birth day"),
    birthYear: z.string().min(1, "Select your birth year"),
    gender: z
      .string({ required_error: "Select a gender", invalid_type_error: "Select a gender" })
      .refine((value) => GENDERS.some((g) => g.value === value), "Select a gender"),
    email: z.string(),
    licenseNumber: z.string().optional(),
    isDoctor: z.boolean(),
  })
  .superRefine((val, ctx) => {
    if (val.isDoctor && (!val.licenseNumber || val.licenseNumber.trim().length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "License number is required for doctors",
        path: ["licenseNumber"],
      });
    }
    if (!val.isDoctor && val.licenseNumber && val.licenseNumber.trim().length > 0 && val.licenseNumber.trim().length < 3) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "License number must be at least 3 characters",
        path: ["licenseNumber"],
      });
    }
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

function splitIsoDate(iso: string | null) {
  const match = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return { birthYear: "", birthMonth: "", birthDay: "" };
  return {
    birthYear: match[1],
    birthMonth: String(Number(match[2])),
    birthDay: String(Number(match[3])),
  };
}

export function ProfileEditModal({ me, onClose }: { me: MeResponse; onClose: () => void }) {
  const queryClient = useQueryClient();
  const isDoctor = Boolean(me.user.doctorProfile);
  const birthday = splitIsoDate(me.user.person.dateOfBirth);
  const form = useZodForm(schema, {
    firstName: me.user.person.firstName,
    middleName: me.user.person.middleName ?? "",
    lastName: me.user.person.lastName,
    birthMonth: birthday.birthMonth,
    birthDay: birthday.birthDay,
    birthYear: birthday.birthYear,
    gender: me.user.person.gender ?? "",
    email: me.user.email,
    licenseNumber: me.user.doctorProfile?.licenseNumber ?? me.user.licenseNumber ?? "",
    isDoctor,
  });
  const { errors } = form.formState;
  const birthdayError = errors.birthMonth?.message ?? errors.birthDay?.message ?? errors.birthYear?.message;

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) => {
      const trimmedLicense = values.licenseNumber?.trim() ?? "";
      return apiRequest<{ ok: boolean }>("/api/v1/auth/me", {
        method: "PATCH",
        json: {
          firstName: values.firstName,
          middleName: values.middleName?.trim() || null,
          lastName: values.lastName,
          dateOfBirth: toIsoDate(values.birthYear, values.birthMonth, values.birthDay),
          gender: values.gender,
          licenseNumber: trimmedLicense || undefined,
        },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      await queryClient.invalidateQueries({ queryKey: ["profile-activity"] });
      onClose();
    },
  });

  return (
    <ModalDialog title="Edit profile" onClose={onClose} size="lg">
      <form
        id={FORM_ID}
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="profileFirstName" required>
              First name
            </Label>
            <Input
              id="profileFirstName"
              aria-invalid={Boolean(errors.firstName)}
              {...form.register("firstName")}
            />
            <FieldError message={errors.firstName?.message} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="profileLastName" required>
              Last name
            </Label>
            <Input
              id="profileLastName"
              aria-invalid={Boolean(errors.lastName)}
              {...form.register("lastName")}
            />
            <FieldError message={errors.lastName?.message} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="profileMiddleName">Middle name</Label>
          <Input id="profileMiddleName" {...form.register("middleName")} />
        </div>
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium leading-none">
            Birthday
            <RequiredMark />
          </legend>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label htmlFor="profileBirthMonth" className="sr-only">
                Birth month
              </Label>
              <select
                id="profileBirthMonth"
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
              <Label htmlFor="profileBirthDay" className="sr-only">
                Birth day
              </Label>
              <select
                id="profileBirthDay"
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
              <Label htmlFor="profileBirthYear" className="sr-only">
                Birth year
              </Label>
              <select
                id="profileBirthYear"
                className={selectClass}
                aria-invalid={Boolean(errors.birthYear)}
                {...form.register("birthYear")}
              >
                <option value="">Year</option>
                {YEARS.map((year) => (
                  <option key={year} value={String(year)}>
                    {year}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <FieldError message={birthdayError} />
        </fieldset>
        <GenderToggle legend="Gender" registration={form.register("gender")} error={errors.gender?.message} />
        <div className="space-y-2">
          <Label htmlFor="profileEmail" required>
            Email
          </Label>
          <Input id="profileEmail" type="email" disabled {...form.register("email")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="profileLicenseNumber" required={isDoctor}>
            PRC license number
          </Label>
          <Input
            id="profileLicenseNumber"
            aria-invalid={Boolean(errors.licenseNumber)}
            {...form.register("licenseNumber")}
          />
          <FieldError message={errors.licenseNumber?.message} />
        </div>
        {mutation.isError && mutation.error instanceof ApiClientError && (
          <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
        )}
        <ModalActions>
          <ModalCancelButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save"}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}
