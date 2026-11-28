import { Navigate } from "react-router-dom";

/** Legacy path — invitations are accepted in-app at `/app/invitations`. */
export function AcceptInvitePage() {
  return <Navigate to="/app/invitations" replace />;
}