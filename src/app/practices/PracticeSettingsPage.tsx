import { z } from "zod";
import { useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { useMe } from "@/hooks/use-me";
import type { Practice } from "@/types/practice";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  name: z.string().min(2).max(200),
  timezone: z.string().min(1).max(64),
  status: z.enum(["active", "inactive"]),
});

export function PracticeSettingsPage() {
  const { practiceId = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);

  const { data, isLoading } = useQuery({
    queryKey: ["practice", practiceId],
    enabled: Boolean(practiceId),
    queryFn: () => apiRequest<{ practice: Practice }>(`/api/v1/practices/${practiceId}`),
  });

  const practice = data?.practice;
  const form = useZodForm(schema, {
    name: practice?.name ?? "",
    timezone: practice?.timezone ?? "Asia/Manila",
    status: (practice?.status === "inactive" ? "inactive" : "active") as "active" | "inactive",
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ practice: Practice }>(`/api/v1/practices/${practiceId}`, {
        method: "PATCH",
        json: values,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      await queryClient.invalidateQueries({ queryKey: ["practice", practiceId] });
      navigate("/app/practices");
    },
  });

  useEffect(() => {
    if (!practice) return;
    form.reset({
      name: practice.name,
      timezone: practice.timezone,
      status: practice.status === "inactive" ? "inactive" : "active",
    });
  }, [practice, form]);

  if (!isDoctor) {
    return (
      <p className="text-sm text-muted-foreground">Only doctors can change practice settings.</p>
    );
  }

  if (isLoading || !practice) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="flex items-center gap-3">
        <Button asChild variant="secondary" size="sm">
          <Link to="/app/practices">Back</Link>
        </Button>
        <h1 className="text-2xl font-semibold">Practice settings</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{practice.name}</CardTitle>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            onSubmit={form.handleSubmit((v) => mutation.mutate(v))}
          >
            <div className="space-y-2">
              <Label htmlFor="name">Name</Label>
              <Input id="name" {...form.register("name")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Input id="timezone" {...form.register("timezone")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <select
                id="status"
                className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                {...form.register("status")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <Button type="submit" disabled={mutation.isPending}>
              Save settings
            </Button>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}