import { PatientWelcome } from "@/app/shell/PatientWelcome";
import { useMe } from "@/hooks/use-me";

export function PatientDashboardPage() {
  const { data: me } = useMe();

  if (!me) return null;

  return <PatientWelcome displayName={`${me.user.person.firstName} ${me.user.person.lastName}`} />;
}
