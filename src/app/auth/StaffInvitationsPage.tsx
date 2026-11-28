import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PRACTICE_STAFF_ROLES } from "@/utilities/constants/practice-staff-roles";
import { ApiClientError, apiRequest } from "@/utilities/api-client";

type PendingInvitation = {
  id: string;
  practiceId: string;
  practiceName: string;
  intendedRole: string;
  expiresAt: string;
  createdAt: string;
  invitedByFirstName: string;
  invitedByLastName: string;
};

function roleLabel(value: string) {
  return PRACTICE_STAFF_ROLES.find((r) => r.value === value)?.label ?? value;
}

export function StaffInvitationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const invitations = useQuery({
    queryKey: ["invitations", "mine"],
    queryFn: () => apiRequest<{ invitations: PendingInvitation[] }>("/api/v1/invitations/mine"),
  });

  const acceptMutation = useMutation({
    mutationFn: (invitationId: string) =>
      apiRequest<{ practiceId: string }>(`/api/v1/invitations/${invitationId}/accept`, {
        method: "POST",
      }),
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", "mine"] });
      await queryClient.invalidateQueries({ queryKey: ["practices"] });
      navigate(`/app/practices/${data.practiceId}/staff`, { replace: true });
    },
  });

  const declineMutation = useMutation({
    mutationFn: (invitationId: string) =>
      apiRequest(`/api/v1/invitations/${invitationId}/decline`, { method: "POST" }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", "mine"] });
    },
  });

  const pendingId =
    acceptMutation.isPending ? acceptMutation.variables : declineMutation.isPending ? declineMutation.variables : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Practice invitations</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Doctors invite you by the email on your account. Accept to join their practice or decline if you are not
          interested.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Pending</CardTitle>
        </CardHeader>
        <CardContent>
          {invitations.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          <ul className="divide-y divide-border">
            {(invitations.data?.invitations ?? []).map((invitation) => (
              <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <div>
                  <p className="font-medium">{invitation.practiceName}</p>
                  <p className="text-muted-foreground">
                    {roleLabel(invitation.intendedRole)} · invited by {invitation.invitedByFirstName}{" "}
                    {invitation.invitedByLastName}
                  </p>
                  <p className="text-muted-foreground">Expires {invitation.expiresAt.slice(0, 10)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={pendingId !== null}
                    onClick={() => acceptMutation.mutate(invitation.id)}
                  >
                    {acceptMutation.isPending && pendingId === invitation.id ? "Accepting…" : "Accept"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={pendingId !== null}
                    onClick={() => declineMutation.mutate(invitation.id)}
                  >
                    {declineMutation.isPending && pendingId === invitation.id ? "Declining…" : "Decline"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {!invitations.isLoading && (invitations.data?.invitations.length ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground">No pending invitations for your email.</p>
          )}
          {(acceptMutation.isError || declineMutation.isError) && (
            <p className="mt-2 text-sm text-medicore-blue">
              {acceptMutation.error instanceof ApiClientError
                ? acceptMutation.error.message
                : declineMutation.error instanceof ApiClientError
                  ? declineMutation.error.message
                  : "Something went wrong."}
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}