import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { AuthPageLayout } from "@/app/auth/AuthPageLayout";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import {
  defaultRegistrationAccountType,
  getRegistrationAccountType,
  registrationAccountTypeSchema,
  REGISTRATION_ACCOUNT_TYPES,
} from "@/utilities/constants/registration-account-types";
import { formatPracticeStaffRoleLabels } from "@/utilities/constants/practice-staff-roles";
import { GENDERS } from "@/utilities/constants/genders";
import { BIRTH_YEARS as YEARS, birthdayIssue, DAYS, MONTHS, toIsoDate } from "@/utilities/birthday";
import { RequiredMark } from "@/components/atoms/required-mark";
import { GenderToggle } from "@/components/molecules/gender-toggle";

const selectClass = "h-10 w-full rounded-md border border-border bg-background px-3 text-sm";

const schema = z
  .object({
    email: z.string().email("Enter a valid email address"),
    password: z.string().min(10, "Password must be at least 10 characters"),
    firstName: z.string().min(1, "First name is required"),
    middleName: z.string().max(120).optional(),
    lastName: z.string().min(1, "Last name is required"),
    birthMonth: z.string().min(1, "Select your birth month"),
    birthDay: z.string().min(1, "Select your birth day"),
    birthYear: z.string().min(1, "Select your birth year"),
    gender: z
      .string({ required_error: "Select a gender", invalid_type_error: "Select a gender" })
      .refine((value) => GENDERS.some((g) => g.value === value), "Select a gender"),
    accountType: registrationAccountTypeSchema,
    licenseNumber: z.string().optional(),
  })
  .superRefine((val, ctx) => {
    const config = getRegistrationAccountType(val.accountType);
    if (config?.requiresLicense && (!val.licenseNumber || val.licenseNumber.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "License number is required for doctors",
        path: ["licenseNumber"],
      });
    }
    if (
      val.accountType === "staff" &&
      val.licenseNumber &&
      val.licenseNumber.trim().length > 0 &&
      val.licenseNumber.trim().length < 3
    ) {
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

export function RegisterPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const form = useZodForm(schema, {
    email: "",
    password: "",
    firstName: "",
    middleName: "",
    lastName: "",
    birthMonth: "",
    birthDay: "",
    birthYear: "",
    gender: "",
    accountType: defaultRegistrationAccountType,
    licenseNumber: "",
  });

  const accountType = form.watch("accountType");
  const selectedAccountType = getRegistrationAccountType(accountType);
  const { errors } = form.formState;
  const birthdayError = errors.birthMonth?.message ?? errors.birthDay?.message ?? errors.birthYear?.message;

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) => {
      const { licenseNumber, middleName, birthMonth, birthDay, birthYear, ...fields } = values;
      const rest = {
        ...fields,
        middleName: middleName?.trim() || undefined,
        dateOfBirth: toIsoDate(birthYear, birthMonth, birthDay),
      };
      const trimmedLicense = licenseNumber?.trim();
      const config = getRegistrationAccountType(values.accountType);
      const json =
        (config?.requiresLicense || values.accountType === "staff") && trimmedLicense
          ? { ...rest, licenseNumber: trimmedLicense }
          : rest;
      return apiRequest<{ userId: string; email: string }>("/api/v1/auth/register", {
        method: "POST",
        json,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      navigate("/app", { replace: true });
    },
  });

  return (
    <AuthPageLayout mainClassName="items-start sm:items-center">
      <Card className="w-full max-w-lg border-medicore-teal/25 bg-medicore-white/95 backdrop-blur-sm">
        <CardHeader>
          <CardTitle className="text-xl text-medicore-navy">Create your MEDICORE account</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label htmlFor="accountType" required>Account type</Label>
              <select
                id="accountType"
                className={selectClass}
                aria-describedby="account-type-help"
                {...form.register("accountType")}
              >
                {REGISTRATION_ACCOUNT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <div id="account-type-help" className="space-y-1">
                {selectedAccountType && (
                  <p className="text-sm text-muted-foreground">{selectedAccountType.description}</p>
                )}
                {accountType === "staff" && (
                  <p className="text-sm text-muted-foreground">
                    Practice roles include {formatPracticeStaffRoleLabels()}. Your roles are set when you accept a
                    practice invitation.
                  </p>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName" required>First name</Label>
                <Input id="firstName" aria-invalid={Boolean(errors.firstName)} {...form.register("firstName")} />
                <FieldError message={errors.firstName?.message} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName" required>Last name</Label>
                <Input id="lastName" aria-invalid={Boolean(errors.lastName)} {...form.register("lastName")} />
                <FieldError message={errors.lastName?.message} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="middleName">Middle name</Label>
              <Input id="middleName" aria-invalid={Boolean(errors.middleName)} {...form.register("middleName")} />
              <FieldError message={errors.middleName?.message} />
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
              <Label htmlFor="email" required>Email</Label>
              <Input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...form.register("email")} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password" required>Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby="password-hint"
                {...form.register("password")}
              />
              <p id="password-hint" className="text-sm text-muted-foreground">
                At least 10 characters
              </p>
              <FieldError message={errors.password?.message} />
            </div>
            {(selectedAccountType?.requiresLicense || accountType === "staff") && (
              <div className="space-y-2">
                <Label htmlFor="licenseNumber" required={Boolean(selectedAccountType?.requiresLicense)}>
                  PRC license number
                </Label>
                <Input
                  id="licenseNumber"
                  aria-invalid={Boolean(errors.licenseNumber)}
                  {...form.register("licenseNumber")}
                />
                <FieldError message={errors.licenseNumber?.message} />
              </div>
            )}
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? "Creating account…" : "Create account"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            Already registered?{" "}
            <Link to="/login" className="text-medicore-teal underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthPageLayout>
  );
}