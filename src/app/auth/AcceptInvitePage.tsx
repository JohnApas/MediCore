import { Navigate } from "react-router-dom";

/** Legacy path — invitations are accepted in-app on `/app/practices`. */
export function AcceptInvitePage() {
  return <Navigate to="/app/practices" replace />;
}