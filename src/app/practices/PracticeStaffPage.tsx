import { z } from "zod";
import { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
import { useMe } from "@/hooks/use-me";
import { useUiStore } from "@/stores/ui-store";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import {
  defaultPracticeStaffRole,
  practiceStaffRoleSchema,
  PRACTICE_STAFF_ROLES,
} from "@/utilities/constants/practice-staff-roles";

type StaffRow = {
  id: string;
  userId: string;
  role: string;
  status: string;
  acceptedAt: string | null;
  email: string;
  firstName: string;
  lastName: string;
};

type InvitationRow = {
  id: string;
  email: string;
  intendedRole: string;
  expiresAt: string;
  createdAt: string;
};

type ConfirmAction =
  | { kind: "suspend" | "revoke" | "reactivate"; membership: StaffRow }
  | null;

const inviteSchema = z.object({
  email: z.string().email(),
  intendedRole: practiceStaffRoleSchema,
});

export function PracticeStaffPage() {
  const { practiceId = "" } = useParams();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const form = useZodForm(inviteSchema, { email: "", intendedRole: defaultPracticeStaffRole });
  const [confirm, setConfirm] = useState<ConfirmAction>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["staff", practiceId],
    enabled: Boolean(practiceId),
    queryFn: () => apiRequest<{ staff: StaffRow[] }>(`/api/v1/practices/${practiceId}/staff`),
  });

  const invitations = useQuery({
    queryKey: ["invitations", practiceId],
    enabled: Boolean(practiceId && isDoctor),
    queryFn: () =>
      apiRequest<{ invitations: InvitationRow[] }>(`/api/v1/practices/${practiceId}/invitations`),
  });

  const inviteMutation = useMutation({
    mutationFn: (values: z.infer<typeof inviteSchema>) =>
      apiRequest<{ invitationId: string }>(`/api/v1/practices/${practiceId}/invitations`, {
        method: "POST",
        json: values,
      }),
    onSuccess: async (_result, values) => {
      form.reset({ email: "", intendedRole: defaultPracticeStaffRole });
      await queryClient.invalidateQueries({ queryKey: ["invitations", practiceId] });
      useUiStore.getState().showToast({
        title: "Invitation sent",
        message: `${values.email} will see it after signing in with that email (Practice invitations).`,
        durationMs: 8000,
      });
    },
  });

  const resendMutation = useMutation({
    mutationFn: (invitation: InvitationRow) =>
      apiRequest(`/api/v1/practices/${practiceId}/invitations/${invitation.id}/resend`, {
        method: "POST",
      }),
    onSuccess: async (_result, invitation) => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", practiceId] });
      useUiStore.getState().showToast({
        title: "Invitation renewed",
        message: `A fresh invitation is waiting for ${invitation.email} in the app.`,
        durationMs: 6000,
      });
    },
  });

  const patchMutation = useMutation({
    mutationFn: (body: { membershipId: string; role?: string; status?: string }) =>
      apiRequest(`/api/v1/staff-memberships/${body.membershipId}`, {
        method: "PATCH",
        json: { role: body.role, status: body.status },
      }),
    onSuccess: async () => {
      setConfirm(null);
      await queryClient.invalidateQueries({ queryKey: ["staff", practiceId] });
    },
  });

  function confirmMessage(action: ConfirmAction) {
    if (!action) return "";
    const name = `${action.membership.firstName} ${action.membership.lastName}`;
    if (action.kind === "suspend") return `${name} will lose access until you reactivate them.`;
    if (action.kind === "revoke") return `${name} will lose access to this practice.`;
    return `${name} will be able to work in this practice again.`;
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Staff</h1>

      {isDoctor && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Invite staff</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="mb-4 text-sm text-muted-foreground">
              Enter the email they will use for their staff account. They accept or decline in the app — no email is
              sent.
            </p>
            <form className="grid gap-4 md:grid-cols-3" onSubmit={form.handleSubmit((v) => inviteMutation.mutate(v))}>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="email">Staff account email</Label>
                <Input id="email" type="email" {...form.register("email")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="intendedRole">Role</Label>
                <select
                  id="intendedRole"
                  className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                  {...form.register("intendedRole")}
                >
                  {PRACTICE_STAFF_ROLES.map((role) => (
                    <option key={role.value} value={role.value}>
                      {role.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-3">
                <Button type="submit" disabled={inviteMutation.isPending}>
                  Send invitation
                </Button>
              </div>
            </form>
            {inviteMutation.isError && inviteMutation.error instanceof ApiClientError && (
              <p className="mt-2 text-sm text-medicore-blue">{inviteMutation.error.message}</p>
            )}
          </CardContent>
        </Card>
      )}

      {isDoctor && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Open invitations</CardTitle>
          </CardHeader>
          <CardContent>
            {invitations.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
            <ul className="divide-y divide-border">
              {(invitations.data?.invitations ?? []).map((invitation) => (
                <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-medium">{invitation.email}</p>
                    <p className="text-muted-foreground">
                      {invitation.intendedRole} · expires {invitation.expiresAt.slice(0, 10)}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={resendMutation.isPending}
                    onClick={() => resendMutation.mutate(invitation)}
                  >
                    Resend
                  </Button>
                </li>
              ))}
            </ul>
            {!invitations.isLoading && (invitations.data?.invitations.length ?? 0) === 0 && (
              <p className="text-sm text-muted-foreground">No open invitations.</p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Team members</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          <ul className="divide-y divide-border">
            {(data?.staff ?? []).map((member) => (
              <li key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-medium">
                    {member.firstName} {member.lastName}
                  </p>
                  <p className="text-muted-foreground">
                    {member.email} · {member.status}
                    {member.acceptedAt ? ` · joined ${member.acceptedAt.slice(0, 10)}` : ""}
                  </p>
                </div>
                {isDoctor && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="sr-only" htmlFor={`role-${member.id}`}>
                      Role for {member.firstName}
                    </label>
                    <select
                      id={`role-${member.id}`}
                      className="h-9 rounded-md border border-border bg-background px-2 text-sm"
                      value={member.role}
                      disabled={patchMutation.isPending || member.status === "revoked"}
                      onChange={(event) =>
                        patchMutation.mutate({ membershipId: member.id, role: event.target.value })
                      }
                    >
                      {PRACTICE_STAFF_ROLES.map((role) => (
                        <option key={role.value} value={role.value}>
                          {role.label}
                        </option>
                      ))}
                    </select>
                    {member.status === "active" && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm({ kind: "suspend", membership: member })}>
                        Suspend
                      </Button>
                    )}
                    {member.status === "suspended" && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm({ kind: "reactivate", membership: member })}>
                        Reactivate
                      </Button>
                    )}
                    {member.status !== "revoked" && (
                      <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm({ kind: "revoke", membership: member })}>
                        Revoke
                      </Button>
                    )}
                  </div>
                )}
                {!isDoctor && (
                  <p className="text-muted-foreground">
                    {member.role}
                  </p>
                )}
              </li>
            ))}
          </ul>
          {patchMutation.isError && patchMutation.error instanceof ApiClientError && (
            <p className="mt-2 text-sm text-medicore-blue">{patchMutation.error.message}</p>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirm !== null}
        title={
          confirm?.kind === "revoke"
            ? "Revoke access"
            : confirm?.kind === "suspend"
              ? "Suspend access"
              : "Reactivate access"
        }
        message={confirmMessage(confirm)}
        confirmLabel={confirm?.kind === "revoke" ? "Revoke" : confirm?.kind === "suspend" ? "Suspend" : "Reactivate"}
        pending={patchMutation.isPending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (!confirm) return;
          const status =
            confirm.kind === "suspend" ? "suspended" : confirm.kind === "revoke" ? "revoked" : "active";
          patchMutation.mutate({ membershipId: confirm.membership.id, status });
        }}
      />
    </div>
  );
}
