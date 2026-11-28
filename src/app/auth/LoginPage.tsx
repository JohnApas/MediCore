import { z } from "zod";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { AuthPageLayout } from "@/app/auth/AuthPageLayout";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const form = useZodForm(schema, { email: "", password: "" });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ userId: string }>("/api/v1/auth/login", { method: "POST", json: values }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["auth"] });
      const from = (location.state as { from?: string } | null)?.from ?? "/app";
      navigate(from, { replace: true });
    },
  });

  return (
    <AuthPageLayout>
      <Card className="w-full max-w-md border-medicore-teal/25 bg-medicore-white/95 backdrop-blur-sm">
        <CardHeader>
        <CardTitle className="text-xl text-medicore-navy text-center">
          Sign in
        </CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
              {form.formState.errors.email && (
                <p className="text-sm text-medicore-blue">{form.formState.errors.email.message}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input id="password" type="password" autoComplete="current-password" {...form.register("password")} />
            </div>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm text-muted-foreground">
            No account yet?{" "}
            <Link to="/register" className="text-medicore-teal underline-offset-2 hover:underline">
              Register
            </Link>
          </p>
        </CardContent>
      </Card>
    </AuthPageLayout>
  );
}