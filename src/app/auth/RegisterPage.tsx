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

const schema = z
  .object({
    email: z.string().email("Enter a valid email address"),
    password: z.string().min(10, "Password must be at least 10 characters"),
    firstName: z.string().min(1, "First name is required"),
    lastName: z.string().min(1, "Last name is required"),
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
    lastName: "",
    accountType: defaultRegistrationAccountType,
    licenseNumber: "",
  });

  const accountType = form.watch("accountType");
  const selectedAccountType = getRegistrationAccountType(accountType);
  const { errors } = form.formState;

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) => {
      const { licenseNumber, ...rest } = values;
      const config = getRegistrationAccountType(values.accountType);
      const json =
        config?.requiresLicense && licenseNumber ? { ...rest, licenseNumber } : rest;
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
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" aria-invalid={Boolean(errors.firstName)} {...form.register("firstName")} />
                <FieldError message={errors.firstName?.message} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="lastName">Last name</Label>
                <Input id="lastName" aria-invalid={Boolean(errors.lastName)} {...form.register("lastName")} />
                <FieldError message={errors.lastName?.message} />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" aria-invalid={Boolean(errors.email)} {...form.register("email")} />
              <FieldError message={errors.email?.message} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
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
            <div className="space-y-2">
              <Label htmlFor="accountType">Account type</Label>
              <select
                id="accountType"
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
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
                    Practice roles include {formatPracticeStaffRoleLabels()}. Your role is set when you accept a
                    practice invitation.
                  </p>
                )}
              </div>
            </div>
            {selectedAccountType?.requiresLicense && (
              <div className="space-y-2">
                <Label htmlFor="licenseNumber">PRC license number</Label>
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