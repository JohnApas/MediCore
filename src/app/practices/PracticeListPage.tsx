import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMe } from "@/hooks/use-me";
import type { Practice } from "@/types/practice";
import { apiRequest } from "@/utilities/api-client";

export function PracticeListPage() {
  const { data: me } = useMe();
  const { data, isLoading } = useQuery({
    queryKey: ["practices"],
    queryFn: () => apiRequest<{ practices: Practice[] }>("/api/v1/practices"),
  });

  const isDoctor = Boolean(me?.user.doctorProfile);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Your practices</h1>
          <p className="text-sm text-muted-foreground">
            Switch practices from the header. Staff can belong to multiple workspaces.
          </p>
        </div>
        {isDoctor && (
          <Button asChild>
            <Link to="/app/practices/new">New practice</Link>
          </Button>
        )}
      </div>

      {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}

      <ul className="space-y-3">
        {(data?.practices ?? []).map((practice) => (
          <li key={practice.id}>
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">{practice.name}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                <span>{practice.timezone}</span>
                <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">{practice.status}</span>
                {isDoctor && (
                  <>
                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/app/practices/${practice.id}/settings`}>Settings</Link>
                    </Button>
                    <Button asChild variant="secondary" size="sm">
                      <Link to={`/app/practices/${practice.id}/staff`}>Manage staff</Link>
                    </Button>
                  </>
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
}