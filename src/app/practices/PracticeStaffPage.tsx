import { z } from "zod";
import { useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useZodForm } from "@/hooks/use-zod-form";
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

const inviteSchema = z.object({
  email: z.string().email(),
  intendedRole: practiceStaffRoleSchema,
});

export function PracticeStaffPage() {
  const { practiceId = "" } = useParams();
  const queryClient = useQueryClient();
  const form = useZodForm(inviteSchema, { email: "", intendedRole: defaultPracticeStaffRole });

  const { data, isLoading } = useQuery({
    queryKey: ["staff", practiceId],
    enabled: Boolean(practiceId),
    queryFn: () => apiRequest<{ staff: StaffRow[] }>(`/api/v1/practices/${practiceId}/staff`),
  });

  const inviteMutation = useMutation({
    mutationFn: (values: z.infer<typeof inviteSchema>) =>
      apiRequest<{ invitationId: string; acceptToken?: string }>(
        `/api/v1/practices/${practiceId}/invitations`,
        { method: "POST", json: values },
      ),
    onSuccess: async (result) => {
      form.reset({ email: "", intendedRole: defaultPracticeStaffRole });
      await queryClient.invalidateQueries({ queryKey: ["staff", practiceId] });
      if (result.acceptToken) {
        useUiStore.getState().showToast({
          title: "Invitation token (dev)",
          message: `Email is not wired yet. Copy this token for ${form.getValues("email")}:\n\n${result.acceptToken}`,
          durationMs: 30000,
        });
      }
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (membershipId: string) =>
      apiRequest<{ membership: { id: string } }>(`/api/v1/staff-memberships/${membershipId}`, {
        method: "PATCH",
        json: { status: "revoked" },
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["staff", practiceId] });
    },
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="text-2xl font-semibold">Staff</h1>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Invite staff</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-3" onSubmit={form.handleSubmit((v) => inviteMutation.mutate(v))}>
            <div className="space-y-2 md:col-span-2">
              <Label htmlFor="email">Email</Label>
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
                    {member.email} · {member.role} · {member.status}
                  </p>
                </div>
                {member.status === "active" && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => revokeMutation.mutate(member.id)}
                    disabled={revokeMutation.isPending}
                  >
                    Revoke
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}