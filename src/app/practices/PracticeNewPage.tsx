import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import type { Practice } from "@/types/practice";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import { usePracticeStore } from "@/stores/practice-store";

const schema = z.object({
  name: z.string().min(2),
  timezone: z.string().default("Asia/Manila"),
});

export function PracticeNewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const setActivePracticeId = usePracticeStore((s) => s.setActivePracticeId);
  const form = useZodForm(schema, { name: "", timezone: "Asia/Manila" });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ practice: Practice }>("/api/v1/practices", { method: "POST", json: values }),
    onSuccess: async (data) => {
      setActivePracticeId(data.practice.id);
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      navigate("/app/practices");
    },
  });

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle>Create practice</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
            <div className="space-y-2">
              <Label htmlFor="name">Practice name</Label>
              <Input id="name" {...form.register("name")} placeholder="e.g. Sampaguita Medical Clinic" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="timezone">Timezone</Label>
              <Input id="timezone" {...form.register("timezone")} />
            </div>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving…" : "Create practice"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}