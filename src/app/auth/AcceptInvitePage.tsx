import { z } from "zod";
import { Link, useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  token: z.string().min(16),
});

export function AcceptInvitePage() {
  const navigate = useNavigate();
  const form = useZodForm(schema, { token: "" });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ membership: { id: string }; practiceId: string }>("/api/v1/invitations/accept", {
        method: "POST",
        json: values,
      }),
    onSuccess: (data) => {
      navigate(`/app/practices/${data.practiceId}/staff`, { replace: true });
    },
  });

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <Card className="w-full max-w-md border-border">
        <CardHeader>
          <CardTitle>Accept staff invitation</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-muted-foreground">
            Sign in with the invited email first, then paste your invitation token.
          </p>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
          >
            <div className="space-y-2">
              <Label htmlFor="token">Invitation token</Label>
              <Input id="token" {...form.register("token")} />
            </div>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" className="w-full" disabled={mutation.isPending}>
              {mutation.isPending ? "Accepting…" : "Accept invitation"}
            </Button>
          </form>
          <p className="mt-4 text-center text-sm">
            <Link to="/login" className="text-medicore-teal underline-offset-2 hover:underline">
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}