import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ModalActions, ModalCancelButton, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import type { Icd10Code } from "@/types/icd10";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const schema = z.object({
  code: z.string().trim().min(1, "Enter a code").max(32, "Code must be 32 characters or fewer"),
  description: z
    .string()
    .trim()
    .min(1, "Enter a description")
    .max(4000, "Description must be 4000 characters or fewer"),
  categoryCode: z.string().max(32, "Category must be 32 characters or fewer").optional(),
  reason: z.string().max(2000, "Reason must be 2000 characters or fewer").optional(),
});

const fields = [
  { name: "code", label: "Code", required: true },
  { name: "description", label: "Description", required: true },
  { name: "categoryCode", label: "Category (optional)", required: false },
  { name: "reason", label: "Reason", required: false },
] as const;

export function Icd10NewModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (codeId: string) => void;
}) {
  const queryClient = useQueryClient();
  const form = useZodForm(schema, {
    code: "",
    description: "",
    categoryCode: "",
    reason: "",
  });
  const { errors } = form.formState;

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
      void queryClient.invalidateQueries({ queryKey: ["icd10"] });
      onCreated(data.code.id);
    },
  });

  return (
    <ModalDialog title="Add local ICD-10 code" onClose={onClose} dismissible={!mutation.isPending}>
      <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        {fields.map(({ name, label, required }) => (
          <div key={name} className="space-y-2">
            <Label htmlFor={name} required={required}>
              {label}
            </Label>
            <Input id={name} aria-invalid={Boolean(errors[name])} {...form.register(name)} />
            {errors[name]?.message && <p className="text-sm text-medicore-blue">{errors[name].message}</p>}
          </div>
        ))}
        {mutation.isError && (
          <p className="text-sm text-medicore-blue">
            {mutation.error instanceof ApiClientError ? mutation.error.message : "Could not save the code"}
          </p>
        )}
        <ModalActions>
          <ModalCancelButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save code"}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}
