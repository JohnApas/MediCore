import { Navigate } from "react-router-dom";
import { useMe } from "@/hooks/use-me";

/** Legacy invitation URLs: staff open Approvals; doctors go to the Practices tab. */
export function InvitationsRedirect() {
  const { data: me, isLoading } = useMe();

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (me?.user.doctorProfile) {
    return <Navigate to="/app/practices" replace />;
  }

  if (me?.user.accountType === "staff") {
    return <Navigate to="/app/dashboard?approvals=1" replace />;
  }

  return <Navigate to="/app" replace />;
}
