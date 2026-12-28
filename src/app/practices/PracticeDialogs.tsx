import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ModalActions, ModalCancelButton, ModalDialog } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { usePracticeStore } from "@/stores/practice-store";
import type { Practice } from "@/types/practice";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

const createSchema = z.object({
  name: z.string().min(2, "Enter at least 2 characters"),
  timezone: z.string().min(1).max(64),
});

export function CreatePracticeDialog({ onClose }: { onClose: () => void }) {
  const queryClient = useQueryClient();
  const setActivePracticeId = usePracticeStore((s) => s.setActivePracticeId);
  const form = useZodForm(createSchema, { name: "", timezone: "Asia/Manila" });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof createSchema>) =>
      apiRequest<{ practice: Practice }>("/api/v1/practices", { method: "POST", json: values }),
    onSuccess: async (data) => {
      setActivePracticeId(data.practice.id);
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      onClose();
    },
  });

  return (
    <ModalDialog title="Create practice" onClose={onClose} dismissible={!mutation.isPending}>
      <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <div className="space-y-2">
          <Label htmlFor="create-practice-name">Practice name</Label>
          <Input
            id="create-practice-name"
            autoFocus
            placeholder="e.g. Sampaguita Medical Clinic"
            {...form.register("name")}
          />
          {form.formState.errors.name && (
            <p className="text-sm text-medicore-blue">{form.formState.errors.name.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="create-practice-timezone">Timezone</Label>
          <Input id="create-practice-timezone" {...form.register("timezone")} />
        </div>
        {mutation.isError && mutation.error instanceof ApiClientError && (
          <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
        )}
        <ModalActions>
          <ModalCancelButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Create practice"}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}

const settingsSchema = z.object({
  name: z.string().min(2, "Enter at least 2 characters").max(200),
  timezone: z.string().min(1).max(64),
  status: z.enum(["active", "inactive"]),
});

export function PracticeSettingsDialog({ practice, onClose }: { practice: Practice; onClose: () => void }) {
  const queryClient = useQueryClient();
  const form = useZodForm(settingsSchema, {
    name: practice.name,
    timezone: practice.timezone,
    status: practice.status === "inactive" ? "inactive" : "active",
  });

  const mutation = useMutation({
    mutationFn: (values: z.infer<typeof settingsSchema>) =>
      apiRequest<{ practice: Practice }>(`/api/v1/practices/${practice.id}`, {
        method: "PATCH",
        json: values,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      await queryClient.invalidateQueries({ queryKey: ["practice", practice.id] });
      onClose();
    },
  });

  return (
    <ModalDialog
      title="Practice settings"
      description={practice.name}
      onClose={onClose}
      dismissible={!mutation.isPending}
    >
      <form className="space-y-4" onSubmit={form.handleSubmit((v) => mutation.mutate(v))}>
        <div className="space-y-2">
          <Label htmlFor="practice-settings-name">Name</Label>
          <Input id="practice-settings-name" {...form.register("name")} />
          {form.formState.errors.name && (
            <p className="text-sm text-medicore-blue">{form.formState.errors.name.message}</p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="practice-settings-timezone">Timezone</Label>
          <Input id="practice-settings-timezone" {...form.register("timezone")} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="practice-settings-status">Status</Label>
          <select
            id="practice-settings-status"
            className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
            {...form.register("status")}
          >
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        {mutation.isError && mutation.error instanceof ApiClientError && (
          <p className="text-sm text-medicore-blue">{mutation.error.message}</p>
        )}
        <ModalActions>
          <ModalCancelButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save settings"}
          </Button>
        </ModalActions>
      </form>
    </ModalDialog>
  );
}
