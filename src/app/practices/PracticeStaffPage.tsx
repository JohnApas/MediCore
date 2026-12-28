import { z } from "zod";
import { useRef, useState, type KeyboardEvent } from "react";
import { Controller } from "react-hook-form";
import { useParams } from "react-router-dom";
import { BackLink } from "@/components/atoms/back-link";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { ConfirmDialog } from "@/components/molecules/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { useZodForm } from "@/hooks/use-zod-form";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui-store";
import { ApiClientError, apiRequest } from "@/utilities/api-client";
import {
  defaultPracticeStaffRole,
  formatRoleLabels,
  practiceStaffRolesSchema,
  type PracticeStaffRole,
} from "@/utilities/constants/practice-staff-roles";
import { EditStaffRolesDialog, StaffRoleCheckboxes } from "./EditStaffRolesDialog";
import { LogTrailButton, LogTrailCard, logTrailQueryKey } from "./LogTrailCard";

type StaffRow = {
  id: string;
  userId: string;
  roles: string[];
  status: string;
  acceptedAt: string | null;
  email: string;
  firstName: string;
  lastName: string;
};

type InvitationRow = {
  id: string;
  email: string;
  intendedRoles: string[];
  expiresAt: string;
  createdAt: string;
};

type StaffPage = { staff: StaffRow[]; nextCursor: string | null };
type InvitationPage = { invitations: InvitationRow[]; nextCursor: string | null };

const STAFF_PAGE_SIZE = 20;
const INVITATIONS_PAGE_SIZE = 10;

type ConfirmAction =
  | { kind: "suspend" | "revoke" | "reactivate"; membership: StaffRow }
  | null;

const inviteSchema = z.object({
  email: z.string().email(),
  intendedRoles: practiceStaffRolesSchema,
});

const inviteDefaults = { email: "", intendedRoles: [defaultPracticeStaffRole] };

export function PracticeStaffPage() {
  const { practiceId = "" } = useParams();
  const queryClient = useQueryClient();
  const { data: me } = useMe();
  const isDoctor = Boolean(me?.user.doctorProfile);
  const form = useZodForm(inviteSchema, inviteDefaults);
  const [confirm, setConfirm] = useState<ConfirmAction>(null);
  const [editingRoles, setEditingRoles] = useState<StaffRow | null>(null);
  const [invitationToCancel, setInvitationToCancel] = useState<InvitationRow | null>(null);
  const [alreadyMember, setAlreadyMember] = useState<StaffRow | null>(null);

  const staffQuery = useInfiniteQuery({
    queryKey: ["staff", practiceId],
    enabled: Boolean(practiceId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(STAFF_PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<StaffPage>(`/api/v1/practices/${practiceId}/staff?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const staffList = staffQuery.data?.pages.flatMap((page) => page.staff) ?? [];
  const staffScrollRef = useRef<HTMLDivElement>(null);
  const staffSentinelRef = useRef<HTMLDivElement>(null);
  useInfiniteScroll({
    rootRef: staffScrollRef,
    sentinelRef: staffSentinelRef,
    hasNextPage: staffQuery.hasNextPage,
    isFetchingNextPage: staffQuery.isFetchingNextPage,
    fetchNextPage: staffQuery.fetchNextPage,
  });

  const invitations = useInfiniteQuery({
    queryKey: ["invitations", practiceId],
    enabled: Boolean(practiceId && isDoctor),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const params = new URLSearchParams({ limit: String(INVITATIONS_PAGE_SIZE) });
      if (pageParam) params.set("cursor", pageParam);
      return apiRequest<InvitationPage>(`/api/v1/practices/${practiceId}/invitations?${params.toString()}`);
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const invitationList = invitations.data?.pages.flatMap((page) => page.invitations) ?? [];
  const invitationScrollRef = useRef<HTMLDivElement>(null);
  const invitationSentinelRef = useRef<HTMLDivElement>(null);
  useInfiniteScroll({
    rootRef: invitationScrollRef,
    sentinelRef: invitationSentinelRef,
    hasNextPage: invitations.hasNextPage,
    isFetchingNextPage: invitations.isFetchingNextPage,
    fetchNextPage: invitations.fetchNextPage,
  });

  const inviteMutation = useMutation({
    mutationFn: (values: z.infer<typeof inviteSchema>) =>
      apiRequest<{ invitationId: string }>(`/api/v1/practices/${practiceId}/invitations`, {
        method: "POST",
        json: values,
      }),
    onSuccess: async (_result, values) => {
      form.reset(inviteDefaults);
      await queryClient.invalidateQueries({ queryKey: ["invitations", practiceId] });
      await queryClient.invalidateQueries({ queryKey: logTrailQueryKey });
      useUiStore.getState().showToast({
        title: "Invitation sent",
        message: `${values.email} will see it after signing in with that email (Practice invitations).`,
        durationMs: 8000,
      });
    },
    onError: async (error, values) => {
      if (!(error instanceof ApiClientError) || error.code !== "already_member") return;
      await queryClient.invalidateQueries({ queryKey: ["staff", practiceId] });
      const params = new URLSearchParams({ email: values.email, limit: "1" });
      const { staff } = await apiRequest<StaffPage>(`/api/v1/practices/${practiceId}/staff?${params.toString()}`);
      const member = staff.find((m) => m.status !== "revoked");
      if (member) setAlreadyMember(member);
    },
  });

  const resendMutation = useMutation({
    mutationFn: (invitation: InvitationRow) =>
      apiRequest(`/api/v1/practices/${practiceId}/invitations/${invitation.id}/resend`, {
        method: "POST",
      }),
    onSuccess: async (_result, invitation) => {
      await queryClient.invalidateQueries({ queryKey: ["invitations", practiceId] });
      await queryClient.invalidateQueries({ queryKey: logTrailQueryKey });
      useUiStore.getState().showToast({
        title: "Invitation renewed",
        message: `A fresh invitation is waiting for ${invitation.email} in the app.`,
        durationMs: 6000,
      });
    },
  });

  const cancelInvitationMutation = useMutation({
    mutationFn: (invitation: InvitationRow) =>
      apiRequest(`/api/v1/practices/${practiceId}/invitations/${invitation.id}/cancel`, {
        method: "POST",
      }),
    onSuccess: async (_result, invitation) => {
      setInvitationToCancel(null);
      await queryClient.invalidateQueries({ queryKey: ["invitations", practiceId] });
      await queryClient.invalidateQueries({ queryKey: logTrailQueryKey });
      useUiStore.getState().showToast({
        title: "Invitation cancelled",
        message: `${invitation.email} can no longer accept this invitation.`,
        durationMs: 6000,
      });
    },
  });

  const patchMutation = useMutation({
    mutationFn: (body: { membershipId: string; roles?: PracticeStaffRole[]; status?: string }) =>
      apiRequest(`/api/v1/staff-memberships/${body.membershipId}`, {
        method: "PATCH",
        json: { roles: body.roles, status: body.status },
      }),
    onSuccess: async () => {
      setConfirm(null);
      setEditingRoles(null);
      await queryClient.invalidateQueries({ queryKey: ["staff", practiceId] });
      await queryClient.invalidateQueries({ queryKey: logTrailQueryKey });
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
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center gap-3">
        <BackLink to="/app/practices" />
        <h1 className="text-2xl font-semibold">Staff</h1>
        {isDoctor && <LogTrailButton isDoctor={isDoctor} practiceId={practiceId} className="ml-auto md:hidden" />}
      </div>

      <div
        className={cn(
          isDoctor && "grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem] lg:grid-cols-2 xl:grid-cols-3",
        )}
      >
        <div className="flex min-w-0 flex-col gap-6 lg:contents">
          {isDoctor && (
            <div className="flex flex-col gap-6 xl:contents">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Invite staff</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="mb-4 text-sm text-muted-foreground">
                    Enter the email they will use for their staff account. They accept or decline in the app — no email is
                    sent.
                  </p>
                  <form className="grid gap-4" onSubmit={form.handleSubmit((v) => inviteMutation.mutate(v))}>
                    <div className="space-y-2">
                      <Label htmlFor="email">Staff account email</Label>
                      <Input id="email" type="email" {...form.register("email")} />
                    </div>
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-medium">Roles</legend>
                      <Controller
                        control={form.control}
                        name="intendedRoles"
                        render={({ field }) => (
                          <StaffRoleCheckboxes idPrefix="invite-role" value={field.value} onChange={field.onChange} />
                        )}
                      />
                      {form.formState.errors.intendedRoles && (
                        <p className="text-sm text-medicore-blue">{form.formState.errors.intendedRoles.message}</p>
                      )}
                    </fieldset>
                    <div>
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
                  <CardTitle className="text-base">Open invitations</CardTitle>
                </CardHeader>
                <CardContent>
                  {invitations.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
                  {invitations.isError && <p className="text-sm text-medicore-blue">Could not load invitations.</p>}
                  <div ref={invitationScrollRef} className="max-h-[28rem] overflow-y-auto pr-1">
                    <ul className="divide-y divide-border">
                      {invitationList.map((invitation) => (
                        <li key={invitation.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                          <div className="min-w-0">
                            <p className="truncate font-medium">{invitation.email}</p>
                            <p className="text-muted-foreground">
                              {formatRoleLabels(invitation.intendedRoles)} · expires {invitation.expiresAt.slice(0, 10)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Button
                              type="button"
                              size="sm"
                              disabled={resendMutation.isPending}
                              onClick={() => resendMutation.mutate(invitation)}
                            >
                              Resend
                            </Button>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              disabled={cancelInvitationMutation.isPending}
                              onClick={() => setInvitationToCancel(invitation)}
                            >
                              Cancel
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                    <div ref={invitationSentinelRef} aria-hidden className="h-px" />
                    {invitations.isFetchingNextPage && (
                      <p className="py-2 text-sm text-muted-foreground">Loading more invitations…</p>
                    )}
                  </div>
                  {!invitations.isLoading && !invitations.isError && invitationList.length === 0 && (
                    <p className="text-sm text-muted-foreground">No open invitations.</p>
                  )}
                  {cancelInvitationMutation.isError && cancelInvitationMutation.error instanceof ApiClientError && (
                    <p className="mt-2 text-sm text-medicore-blue">{cancelInvitationMutation.error.message}</p>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          <Card className="lg:col-span-2 lg:row-start-2 xl:col-span-3">
            <CardHeader>
              <CardTitle className="text-base">Team members</CardTitle>
            </CardHeader>
            <CardContent>
              {staffQuery.isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
              {staffQuery.isError && <p className="text-sm text-medicore-blue">Could not load team members.</p>}
              <div ref={staffScrollRef} className="-mx-2 max-h-[32rem] overflow-y-auto px-2">
                <ul className="divide-y divide-border">
                  {staffList.map((member) => {
                    const canEditRoles = isDoctor && member.status !== "revoked";
                    const openEditRoles = () => {
                      patchMutation.reset();
                      setEditingRoles(member);
                    };
                    return (
                      <li
                        key={member.id}
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-3 py-3 text-sm",
                          canEditRoles &&
                            "-mx-2 cursor-pointer rounded-md px-2 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan",
                        )}
                        {...(canEditRoles && {
                          role: "button",
                          tabIndex: 0,
                          "aria-label": `Edit roles for ${member.firstName} ${member.lastName}`,
                          onClick: openEditRoles,
                          onKeyDown: (event: KeyboardEvent<HTMLLIElement>) => {
                            if (event.target !== event.currentTarget) return;
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              openEditRoles();
                            }
                          },
                        })}
                      >
                        <div>
                          <p className="font-medium">
                            {member.firstName} {member.lastName}
                          </p>
                          <p className="text-medicore-navy">{formatRoleLabels(member.roles)}</p>
                          <p className="text-muted-foreground">
                            {member.email} · {member.status}
                            {member.acceptedAt ? ` · joined ${member.acceptedAt.slice(0, 10)}` : ""}
                          </p>
                        </div>
                        {isDoctor && (
                          <div className="flex flex-wrap items-center gap-2" onClick={(event) => event.stopPropagation()}>
                            {member.status === "active" && (
                              <Button
                                type="button"
                                size="sm"
                                className="bg-[#111728] hover:bg-[#111728]/85"
                                onClick={() => setConfirm({ kind: "suspend", membership: member })}
                              >
                                Suspend
                              </Button>
                            )}
                            {member.status === "suspended" && (
                              <Button type="button" variant="secondary" size="sm" onClick={() => setConfirm({ kind: "reactivate", membership: member })}>
                                Reactivate
                              </Button>
                            )}
                            {member.status !== "revoked" && (
                              <Button type="button" variant="destructive" size="sm" onClick={() => setConfirm({ kind: "revoke", membership: member })}>
                                Revoke
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
                <div ref={staffSentinelRef} aria-hidden className="h-px" />
                {staffQuery.isFetchingNextPage && (
                  <p className="py-2 text-sm text-muted-foreground">Loading more team members…</p>
                )}
              </div>
              {!staffQuery.isLoading && !staffQuery.isError && staffList.length === 0 && (
                <p className="text-sm text-muted-foreground">No team members yet.</p>
              )}
              {patchMutation.isError && patchMutation.error instanceof ApiClientError && (
                <p className="mt-2 text-sm text-medicore-blue">{patchMutation.error.message}</p>
              )}
            </CardContent>
          </Card>
        </div>

        {isDoctor && (
          <LogTrailCard
            isDoctor={isDoctor}
            practiceId={practiceId}
            className="max-md:hidden md:sticky md:top-20 lg:static lg:col-start-2 lg:row-start-1 xl:col-start-3"
            listClassName="md:max-h-[min(28rem,calc(100dvh-16rem))] lg:max-h-[28rem]"
          />
        )}
      </div>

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

      {editingRoles && (
        <EditStaffRolesDialog
          memberName={`${editingRoles.firstName} ${editingRoles.lastName}`}
          initialRoles={editingRoles.roles}
          pending={patchMutation.isPending}
          error={patchMutation.error instanceof ApiClientError ? patchMutation.error.message : undefined}
          onCancel={() => setEditingRoles(null)}
          onSave={(roles) => patchMutation.mutate({ membershipId: editingRoles.id, roles })}
        />
      )}

      <ConfirmDialog
        open={alreadyMember !== null}
        title="Already on the team"
        message={
          alreadyMember
            ? `${alreadyMember.firstName} ${alreadyMember.lastName} (${alreadyMember.email}) is already on this team as ${formatRoleLabels(alreadyMember.roles)}${alreadyMember.status === "suspended" ? " (suspended)" : ""}. Edit their roles instead of sending another invitation.`
            : ""
        }
        confirmLabel="Edit roles"
        cancelLabel="Close"
        onCancel={() => setAlreadyMember(null)}
        onConfirm={() => {
          if (!alreadyMember) return;
          form.reset(inviteDefaults);
          inviteMutation.reset();
          patchMutation.reset();
          setEditingRoles(alreadyMember);
          setAlreadyMember(null);
        }}
      />

      <ConfirmDialog
        open={invitationToCancel !== null}
        title="Cancel invitation"
        message={
          invitationToCancel
            ? `${invitationToCancel.email} will no longer be able to accept this invitation. You can invite them again later.`
            : ""
        }
        confirmLabel="Cancel invitation"
        confirmVariant="destructive"
        cancelLabel="Keep invitation"
        pending={cancelInvitationMutation.isPending}
        onCancel={() => setInvitationToCancel(null)}
        onConfirm={() => {
          if (invitationToCancel) cancelInvitationMutation.mutate(invitationToCancel);
        }}
      />
    </div>
  );
}
