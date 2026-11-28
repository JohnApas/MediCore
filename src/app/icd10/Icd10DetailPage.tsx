import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useMe } from "@/hooks/use-me";
import type { Icd10ChangeLog, Icd10Code } from "@/types/icd10";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

export function Icd10DetailPage() {
  const { codeId = "" } = useParams();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");

  const { data: codeData } = useQuery({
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
      await queryClient.invalidateQueries({ queryKey: ["icd10", codeId] });
    },
  });

  const code = codeData?.code;
  if (!code) return <p className="text-sm text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center gap-4">
        <Button asChild variant="secondary" size="sm">
          <Link to="/app/icd10">Back</Link>
        </Button>
        <h1 className="font-mono text-2xl font-semibold">{code.code}</h1>
      </div>

      <Card>
        <CardContent className="space-y-2 pt-6 text-sm">
          <p>{code.description}</p>
          <p className="text-muted-foreground">
            Status: {code.status} · Source: {code.source} {code.sourceVersion ?? ""}
          </p>
        </CardContent>
      </Card>

      {isDoctor && code.isCustom && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Maintain (doctor)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="reason">Reason</Label>
              <Input id="reason" value={reason} onChange={(e) => setReason(e.target.value)} />
            </div>
            <div className="flex flex-wrap gap-2">
              {code.status !== "inactive" && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => patch.mutate({ status: "inactive", reason })}
                >
                  Deactivate
                </Button>
              )}
              {code.status !== "active" && (
                <Button type="button" onClick={() => patch.mutate({ status: "active", reason })}>
                  Reactivate
                </Button>
              )}
              {code.status !== "retired" && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => patch.mutate({ status: "retired", reason })}
                >
                  Retire
                </Button>
              )}
            </div>
            {patch.isError && patch.error instanceof ApiClientError && (
              <p className="text-sm text-medicore-blue">{patch.error.message}</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Change history</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {(historyData?.history ?? []).map((log) => (
              <li key={log.id}>
                <span className="font-medium text-foreground">{log.action}</span> · {log.changedAt}
                {log.reason ? ` — ${log.reason}` : ""}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}