import { Link, Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { LogOut, Menu, Stethoscope, Users } from "lucide-react";
import { PracticeInactiveNotice } from "@/components/molecules/practice-inactive-notice";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import { useUiStore } from "@/stores/ui-store";
import type { Practice } from "@/types/practice";
import { apiRequest } from "@/utilities/api-client";
import { useEffect } from "react";

const PATIENT_NAV_LINKS = [
  { to: "/app/dashboard", label: "Dashboard" },
  { to: "/app/appointments", label: "Appointments" },
  { to: "/app/results", label: "Results" },
] as const;

/** Pages that read practice data; hidden while the user's staff access to the active practice is suspended. */
const PRACTICE_SCOPED_PREFIXES = [
  "/app/patients",
  "/app/clinical-records",
  "/app/approvals",
  "/app/audit",
  "/app/icd10",
] as const;

export function AppShell() {
  const { data: me, isLoading: meLoading } = useMe();
  const { activePracticeId, setActivePracticeId } = usePracticeStore();
  const toggleMobileNav = useUiStore((s) => s.toggleMobileNav);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const isPatient = me?.user.accountType === "patient";

  const { data: practicesData } = useQuery({
    queryKey: ["practices"],
    queryFn: () => apiRequest<{ practices: Practice[] }>("/api/v1/practices"),
    enabled: Boolean(me) && !isPatient,
  });

  const practices = practicesData?.practices ?? [];

  useEffect(() => {
    if (!activePracticeId && practices[0]) {
      setActivePracticeId(practices[0].id);
    }
  }, [activePracticeId, practices, setActivePracticeId]);

  useEffect(() => {
    if (!mobileNavOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileNavOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileNavOpen, setMobileNavOpen]);

  async function handleLogout() {
    await apiRequest<{ ok: boolean }>("/api/v1/auth/logout", { method: "POST" });
    queryClient.clear();
    navigate("/login");
  }

  const displayName = me
    ? `${me.user.person.firstName} ${me.user.person.lastName}`
  : "Account";

  const isDoctor = Boolean(me?.user.doctorProfile);
  const activePractice = practices.find((p) => p.id === activePracticeId);
  const practiceSuspended = !isPatient && activePractice?.accessStatus === "suspended";
  const practiceReadOnly =
    !practiceSuspended && !isPatient && !isDoctor && activePractice?.status === "inactive";
  const navLinkClass = "rounded-md px-3 py-2 hover:bg-white/10";

  if (meLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const currentPath = location.pathname.replace(/\/$/, "");
  const onPatientPage = PATIENT_NAV_LINKS.some((link) => link.to === currentPath);
  const blockedBySuspension =
    practiceSuspended &&
    PRACTICE_SCOPED_PREFIXES.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`));

  if (isPatient && !onPatientPage) {
    return <Navigate to="/app/dashboard" replace />;
  }

  if (!isPatient && onPatientPage) {
    return <Navigate to="/app" replace />;
  }

  return (
    <div className="flex min-h-screen bg-background">
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-[35] bg-medicore-navy/40 lg:hidden"
          aria-hidden
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-border bg-medicore-navy text-medicore-white transition-transform lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center gap-2 border-b border-white/10 px-5">
          <Stethoscope className="size-5 text-medicore-cyan" aria-hidden />
          <span className="font-semibold tracking-tight">MEDICORE</span>
        </div>
        {isPatient && (
          <nav className="flex flex-col gap-1 p-3 text-sm">
            {PATIENT_NAV_LINKS.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={navLinkClass}
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
              >
                {link.label}
              </Link>
            ))}
          </nav>
        )}
        {!isPatient && (
          <nav className="flex flex-col gap-1 p-3 text-sm">
            <Link
              to="/app/practices"
              className={navLinkClass}
              onClick={() => useUiStore.getState().setMobileNavOpen(false)}
            >
              Practices
            </Link>
            <Link
              to="/app/patients"
              className={navLinkClass}
              onClick={() => useUiStore.getState().setMobileNavOpen(false)}
            >
              Patients
            </Link>
            {isDoctor && (
              <Link
                to="/app/approvals/demographics"
                className={navLinkClass}
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
              >
                Approvals
              </Link>
            )}
            <Link
              to="/app/icd10"
              className={navLinkClass}
              onClick={() => useUiStore.getState().setMobileNavOpen(false)}
            >
              ICD-10
            </Link>
            <Link
              to="/app/audit"
              className={navLinkClass}
              onClick={() => useUiStore.getState().setMobileNavOpen(false)}
            >
              Audit
            </Link>
            <Link
              to="/app/settings"
              className={navLinkClass}
              onClick={() => useUiStore.getState().setMobileNavOpen(false)}
            >
              Account
            </Link>
          </nav>
        )}
      </aside>

      <div className="flex min-h-screen flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border bg-background/95 px-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md border border-border p-2 lg:hidden"
              onClick={toggleMobileNav}
              aria-label="Toggle navigation"
            >
              <Menu className="size-4" />
            </button>
            <div className="hidden text-sm text-muted-foreground sm:block">
              <Users className="mr-1 inline size-4 align-text-bottom" aria-hidden />
              {displayName}
            </div>
          </div>

          <div className="flex items-center gap-3">
            {!isPatient && (
              <>
                <label className="sr-only" htmlFor="practice-switcher">
                  Active practice
                </label>
                <select
                  id="practice-switcher"
                  className="h-9 max-w-[220px] rounded-md border border-border bg-background px-2 text-sm"
                  value={activePracticeId ?? ""}
                  onChange={(e) => setActivePracticeId(e.target.value || null)}
                  disabled={practices.length === 0}
                >
                  {practices.length === 0 ? (
                    <option value="">No practice</option>
                  ) : (
                    practices.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.accessStatus === "suspended"
                          ? " (suspended)"
                          : p.status === "inactive"
                            ? " (inactive)"
                            : ""}
                      </option>
                    ))
                  )}
                </select>
              </>
            )}
            <Button type="button" variant="secondary" size="sm" onClick={handleLogout}>
              <LogOut className="size-4" aria-hidden />
              Sign out
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          {practiceSuspended && <PracticeInactiveNotice reason="suspended" className="mx-auto mb-6 max-w-5xl" />}
          {practiceReadOnly && <PracticeInactiveNotice className="mx-auto mb-6 max-w-5xl" />}
          {!blockedBySuspension && <Outlet />}
        </main>
      </div>
    </div>
  );
}