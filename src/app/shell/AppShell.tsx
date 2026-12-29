import { Link, Navigate, Outlet, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  Users,
} from "lucide-react";
import { ApprovalsModal } from "@/components/organisms/approvals-modal";
import { StaffApprovalsModal } from "@/components/organisms/staff-approvals-modal";
import { PracticeInactiveNotice } from "@/components/molecules/practice-inactive-notice";
import { ProfileAvatar } from "@/components/molecules/profile-avatar";
import { Button } from "@/components/ui/button";
import { useMe } from "@/hooks/use-me";
import { usePracticeStore } from "@/stores/practice-store";
import { useUiStore } from "@/stores/ui-store";
import type { Practice } from "@/types/practice";
import { apiRequest } from "@/utilities/api-client";
import { useEffect, useState } from "react";

const PATIENT_NAV_LINKS = [
  { to: "/app/dashboard", label: "Dashboard" },
  { to: "/app/appointments", label: "Appointments" },
  { to: "/app/results", label: "Results" },
] as const;

const PATIENT_ONLY_PREFIXES = ["/app/appointments", "/app/results"] as const;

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
  const [showApprovalsModal, setShowApprovalsModal] = useState(false);
  const toggleMobileNav = useUiStore((s) => s.toggleMobileNav);
  const setMobileNavOpen = useUiStore((s) => s.setMobileNavOpen);
  const mobileNavOpen = useUiStore((s) => s.mobileNavOpen);
  const sidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const isPatient = me?.user.accountType === "patient";

  const { data: practicesData } = useQuery({
    queryKey: ["practices"],
    queryFn: () => apiRequest<{ practices: Practice[] }>("/api/v1/practices"),
    enabled: Boolean(me) && !isPatient,
  });

  const practices = practicesData?.practices ?? [];

  useEffect(() => {
    if (!practicesData) return;
    if (activePracticeId && practices.some((practice) => practice.id === activePracticeId)) return;
    setActivePracticeId(practices[0]?.id ?? null);
  }, [activePracticeId, practices, practicesData, setActivePracticeId]);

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
  const isStaff = Boolean(me) && !isPatient && !isDoctor;
  const activePractice = practices.find((p) => p.id === activePracticeId);
  const practiceSuspended = !isPatient && activePractice?.accessStatus === "suspended";
  const practiceReadOnly =
    !practiceSuspended && !isPatient && !isDoctor && activePractice?.status === "inactive";
  const navLinkClass = "rounded-md px-3 py-2 hover:bg-white/10";

  useEffect(() => {
    if (!isStaff || searchParams.get("approvals") !== "1") return;
    setShowApprovalsModal(true);
    const next = new URLSearchParams(searchParams);
    next.delete("approvals");
    setSearchParams(next, { replace: true });
  }, [isStaff, searchParams, setSearchParams]);

  if (meLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-sm text-muted-foreground">
        Loading…
      </div>
    );
  }

  const currentPath = location.pathname.replace(/\/$/, "");
  const onPatientPage = PATIENT_NAV_LINKS.some((link) => link.to === currentPath);
  const onPatientOnlyPage = PATIENT_ONLY_PREFIXES.some(
    (prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`),
  );
  const blockedBySuspension =
    practiceSuspended &&
    PRACTICE_SCOPED_PREFIXES.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`));

  if (isPatient && !onPatientPage) {
    return <Navigate to="/app/dashboard" replace />;
  }

  if (!isPatient && onPatientOnlyPage) {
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
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-border bg-medicore-navy text-medicore-white transition-all lg:translate-x-0 ${
          mobileNavOpen ? "translate-x-0" : "-translate-x-full"
        } ${sidebarCollapsed ? "w-16" : "w-64"}`}
      >
        <div className={`flex h-16 items-center gap-2 border-b border-white/10 ${sidebarCollapsed ? "justify-center px-2" : "px-5"}`}>
          <img
            src="/medicore-logo.png"
            alt="MediCore"
            className={`shrink-0 ${sidebarCollapsed ? "size-8" : "size-6"}`}
          />
          {!sidebarCollapsed && <span className="font-semibold tracking-tight">MEDICORE</span>}
        </div>
        {isPatient && (
          <nav className={`flex flex-col gap-1 p-3 text-sm ${sidebarCollapsed ? "items-center" : ""}`}>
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
          <>
            <nav className={`flex flex-col gap-1 p-3 text-sm ${sidebarCollapsed ? "items-center" : ""}`}>
              <Link
                to="/app/dashboard"
                className={sidebarCollapsed ? "rounded-md p-2 hover:bg-white/10" : navLinkClass}
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
                title={sidebarCollapsed ? "Dashboard" : undefined}
              >
                {sidebarCollapsed ? <LayoutDashboard className="size-5" aria-hidden /> : "Dashboard"}
              </Link>
              <Link
                to="/app/patients"
                className={sidebarCollapsed ? "rounded-md p-2 hover:bg-white/10" : navLinkClass}
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
                title={sidebarCollapsed ? "Patients" : undefined}
              >
                {sidebarCollapsed ? <Users className="size-5" aria-hidden /> : "Patients"}
              </Link>
            </nav>
            <div className={`mt-auto flex items-center gap-2 border-t border-white/10 p-3 ${sidebarCollapsed ? "flex-col" : ""}`}>
              <Link
                to="/app/icd10"
                className="rounded-md p-2 hover:bg-white/10"
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
                aria-label="ICD-10 Catalogue"
                title="ICD-10 Catalogue"
              >
                <Settings className="size-5" aria-hidden />
              </Link>
              <Link
                to="/app/audit"
                className="rounded-md p-2 hover:bg-white/10"
                onClick={() => useUiStore.getState().setMobileNavOpen(false)}
                aria-label="Audit Logs"
                title="Audit Logs"
              >
                <History className="size-5" aria-hidden />
              </Link>
            </div>
          </>
        )}
        <button
          type="button"
          className="absolute -right-3 top-20 hidden rounded-full border border-white/10 bg-medicore-navy p-1 text-medicore-white shadow-sm hover:bg-medicore-navy/85 lg:block"
          onClick={toggleSidebar}
          aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="size-4" aria-hidden />
          ) : (
            <ChevronLeft className="size-4" aria-hidden />
          )}
        </button>
      </aside>

      <div className={`flex min-h-screen flex-1 flex-col ${sidebarCollapsed ? "lg:pl-16" : "lg:pl-64"}`}>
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
          </div>

          <div className="flex items-center gap-3">
            {isPatient ? (
              <Link
                to="/app/account"
                className="hidden text-sm text-muted-foreground hover:text-foreground sm:block"
              >
                {displayName}
              </Link>
            ) : (
              me && (
                <Link
                  to="/app/account"
                  className="cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-medicore-cyan"
                  aria-label="Account"
                  title={displayName}
                >
                  <ProfileAvatar key={me.user.profilePhotoVersion ?? "none"} me={me} sizeClassName="size-9" />
                </Link>
              )
            )}
            {(isDoctor || isStaff) && (
              <Button
                type="button"
                variant="secondary"
                size="icon"
                onClick={() => setShowApprovalsModal(true)}
                aria-label="Approvals"
              >
                <ClipboardCheck className="size-4" aria-hidden />
              </Button>
            )}
            <Button
              type="button"
              variant="secondary"
              size="icon"
              onClick={handleLogout}
              aria-label="Sign out"
            >
              <LogOut className="size-4" aria-hidden />
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-8">
          {practiceSuspended && <PracticeInactiveNotice reason="suspended" className="mx-auto mb-6 max-w-5xl" />}
          {practiceReadOnly && <PracticeInactiveNotice className="mx-auto mb-6 max-w-5xl" />}
          {!blockedBySuspension && <Outlet />}
        </main>
      </div>

      {showApprovalsModal && isDoctor && <ApprovalsModal onClose={() => setShowApprovalsModal(false)} />}
      {showApprovalsModal && isStaff && <StaffApprovalsModal onClose={() => setShowApprovalsModal(false)} />}
    </div>
  );
}
