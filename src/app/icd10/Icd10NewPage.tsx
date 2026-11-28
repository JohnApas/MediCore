import { z } from "zod";
import { useNavigate } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import type { Icd10Code } from "@/types/icd10";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  code: z.string().min(1).max(32),
  description: z.string().min(1),
  categoryCode: z.string().optional(),
  reason: z.string().optional(),
});

export function Icd10NewPage() {
  const navigate = useNavigate();
  const form = useZodForm(schema, {
    code: "",
    description: "",
    categoryCode: "",
    reason: "",
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof schema>) =>
      apiRequest<{ code: Icd10Code }>("/api/v1/icd10", {
        method: "POST",
        json: {
          ...values,
          source: "local",
        },
      }),
    onSuccess: (data) => {
      navigate(`/app/icd10/${data.code.id}`);
    },
  });

  return (
    <div className="mx-auto max-w-lg">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add local ICD-10 code</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
            <div className="space-y-2">
              <Label htmlFor="code">Code</Label>
              <Input id="code" {...form.register("code")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Input id="description" {...form.register("description")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="categoryCode">Category (optional)</Label>
              <Input id="categoryCode" {...form.register("categoryCode")} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Input id="reason" {...form.register("reason")} />
            </div>
            {mutation.isError && mutation.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
            )}
            <Button type="submit" disabled={mutation.isPending}>
              Save code
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}