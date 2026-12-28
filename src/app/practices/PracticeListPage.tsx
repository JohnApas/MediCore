import { useState, type KeyboardEvent } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardTitle } from "@/components/ui/card";
import { useMe } from "@/hooks/use-me";
import { cn } from "@/lib/utils";
import type { Practice } from "@/types/practice";
import { apiRequest } from "@/utilities/api-client";
import { CreatePracticeDialog, PracticeSettingsDialog } from "./PracticeDialogs";
import { PendingInvitationsCard } from "./PendingInvitationsCard";
import { LogTrailButton, LogTrailCard } from "./LogTrailCard";

export function PracticeListPage() {
  const { data: me } = useMe();
  const { data, isLoading } = useQuery({
    queryKey: ["practices"],
    queryFn: () => apiRequest<{ practices: Practice[] }>("/api/v1/practices"),
  });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Practice | null>(null);

  const isDoctor = Boolean(me?.user.doctorProfile);
  const isStaff = Boolean(me) && !isDoctor;

  const practiceList = (
    <div className="space-y-3">
      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <ul className="space-y-3">
        {(data?.practices ?? []).map((practice) => (
          <li key={practice.id}>
            <Card
              className={cn(
                isDoctor &&
                  "cursor-pointer transition-colors hover:border-medicore-teal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan",
              )}
              {...(isDoctor && {
                role: "button",
                tabIndex: 0,
                "aria-label": `Practice settings for ${practice.name}`,
                onClick: () => setEditing(practice),
                onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    setEditing(practice);
                  }
                },
              })}
            >
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{practice.name}</CardTitle>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-sm",
                        practice.status === "inactive"
                          ? "bg-medicore-red text-medicore-white"
                          : "bg-accent text-accent-foreground",
                      )}
                    >
                      {practice.status}
                    </span>
                    {practice.accessStatus === "suspended" && (
                      <span className="rounded-full bg-medicore-red px-2 py-0.5 text-sm text-medicore-white">
                        you are suspended
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">{practice.timezone}</p>
                </div>
                {isDoctor && (
                  <Button asChild size="sm" onClick={(event) => event.stopPropagation()}>
                    <Link to={`/app/practices/${practice.id}/staff`}>Manage staff</Link>
                  </Button>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>

      {!isLoading && (data?.practices.length ?? 0) === 0 && (
        <Card>
          <CardContent className="py-8 text-center text-sm text-muted-foreground">
            {isDoctor
              ? "Create your first practice to invite staff and register patients."
              : "You have no active practice memberships yet. Accept an invitation from your doctor."}
          </CardContent>
        </Card>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Your practices</h1>
          <p className="text-sm text-muted-foreground">
            Switch practices from the header. Staff can belong to multiple workspaces.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {me && <LogTrailButton isDoctor={isDoctor} className="md:hidden" />}
          {isDoctor && (
            <Button type="button" onClick={() => setCreating(true)}>
              New practice
            </Button>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_20rem] lg:grid-cols-2">
        {practiceList}
        <div className={cn("min-w-0 space-y-6 md:sticky md:top-20 lg:static", !isStaff && "max-md:hidden")}>
          {isStaff && <PendingInvitationsCard />}
          {me && (
            <LogTrailCard
              isDoctor={isDoctor}
              className="max-md:hidden"
              listClassName="md:max-h-[min(28rem,calc(100dvh-16rem))] lg:max-h-[28rem]"
            />
          )}
        </div>
      </div>

      {creating && <CreatePracticeDialog onClose={() => setCreating(false)} />}
      {editing && <PracticeSettingsDialog practice={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}
