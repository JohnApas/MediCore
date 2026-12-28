import { useQuery } from "@tanstack/react-query";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import type { Practice } from "@/types/practice";
import { apiRequest } from "@/utilities/api-client";

/**
 * The practice picked in the header switcher. `readOnly` is true for staff while that
 * practice is inactive; the API rejects their changes with `practice_inactive`.
 * `suspended` is true when the signed-in staff member is suspended there; the API refuses
 * every practice-scoped request with `staff_suspended`.
 */
export function useActivePractice() {
  const activePracticeId = usePracticeStore((s) => s.activePracticeId);
  const { data: me } = useMe();
  const { data } = useQuery({
    queryKey: ["practices"],
    queryFn: () => apiRequest<{ practices: Practice[] }>("/api/v1/practices"),
    enabled: Boolean(me) && me?.user.accountType !== "patient",
  });

  const practice = data?.practices.find((p) => p.id === activePracticeId) ?? null;
  const isDoctor = Boolean(me?.user.doctorProfile);

  const suspended = practice?.accessStatus === "suspended";

  return {
    practice,
    suspended,
    readOnly: suspended || (!isDoctor && practice?.status === "inactive"),
  };
}
