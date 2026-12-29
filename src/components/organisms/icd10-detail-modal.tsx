import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ModalDialog, ModalActions } from "@/components/molecules/modal-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
import type { Icd10ChangeLog, Icd10Code } from "@/types/icd10";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

type Icd10DetailModalProps = {
  codeId: string;
  onClose: () => void;
};

export function Icd10DetailModal({ codeId, onClose }: Icd10DetailModalProps) {
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");

  const { data: codeData, isLoading } = useQuery({
    queryKey: ["icd10", codeId],
    enabled: Boolean(codeId),
    queryFn: () => apiRequest<{ code: Icd10Code }>(`/api/v1/icd10/${codeId}`),
  });

  const { data: historyData } = useQuery({
    queryKey: ["icd10", codeId, "history"],
    enabled: Boolean(codeId),
    queryFn: () => apiRequest<{ history: Icd10ChangeLog[] }>(`/api/v1/icd10/${codeId}/history`),
  });

  const patch = useMutation({
    mutationFn: (body: { status?: string; description?: string; reason?: string }) =>
      apiRequest<{ code: Icd10Code }>(`/api/v1/icd10/${codeId}`, {
        method: "PATCH",
        json: body,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["icd10"] });
    },
  });

  const code = codeData?.code;

  if (isLoading) {
    return (
      <ModalDialog title="ICD-10 Details" onClose={onClose}>
        <p className="text-sm text-muted-foreground">Loading…</p>
      </ModalDialog>
    );
  }

  if (!code) {
    return (
      <ModalDialog title="ICD-10 Details" onClose={onClose}>
        <p className="text-sm text-muted-foreground">Code not found.</p>
      </ModalDialog>
    );
  }

  return (
    <ModalDialog title={code.code} onClose={onClose} size="lg">
      <div className="space-y-4">
        <div className="rounded-md border border-border p-4">
          <p className="text-sm">{code.description}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Status: <span className="font-medium text-foreground">{code.status}</span> · Source:{" "}
            {code.source} {code.sourceVersion ?? ""}
            {code.isCustom ? " · local" : " · official"}
          </p>
        </div>

        {isDoctor && code.isCustom && (
          <div className="rounded-md border border-border p-4 space-y-3">
            <h3 className="text-sm font-medium">Maintain (doctor)</h3>
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              {code.status !== "inactive" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => patch.mutate({ status: "inactive", reason })}
                  disabled={patch.isPending}
                >
                  Deactivate
                </Button>
              )}
              {code.status !== "active" && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => patch.mutate({ status: "active", reason })}
                  disabled={patch.isPending}
                >
                  Reactivate
                </Button>
              )}
              {code.status !== "retired" && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => patch.mutate({ status: "retired", reason })}
                  disabled={patch.isPending}
                >
                  Retire
                </Button>
              )}
            </div>
            {patch.isError && patch.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{patch.error.message}</p>
            )}
          </div>
        )}

        <div className="rounded-md border border-border p-4">
          <h3 className="mb-3 text-sm font-medium">Change history</h3>
          {(historyData?.history ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No history available.</p>
          ) : (
            <ul className="space-y-2 text-sm text-muted-foreground">
              {(historyData?.history ?? []).map((log) => (
                <li key={log.id}>
                  <span className="font-medium text-foreground">{log.action}</span> · {log.changedAt}
                  {log.reason ? ` — ${log.reason}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>

        <ModalActions>
          <Button type="button" onClick={onClose}>
            Close
          </Button>
        </ModalActions>
      </div>
    </ModalDialog>
  );
}
