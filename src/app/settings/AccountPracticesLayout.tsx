import { type KeyboardEvent } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

const TABS = [
  { to: "/app/account", id: "account", label: "Account" },
  { to: "/app/practices", id: "practices", label: "Practices" },
] as const;

export function AccountPracticesLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const reduceMotion = useReducedMotion();
  const activeId = location.pathname.startsWith("/app/practices") ? "practices" : "account";

  function handleTabKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const nextId = event.key === "ArrowRight" ? "practices" : "account";
    const next = nextId === "practices" ? "/app/practices" : "/app/account";
    navigate(next);
    requestAnimationFrame(() => {
      document.getElementById(`account-tab-${nextId}`)?.focus();
    });
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div
        role="tablist"
        aria-label="Account and practices"
        className="flex gap-1 border-b border-border"
        onKeyDown={handleTabKeyDown}
      >
        {TABS.map((tab) => {
          const selected = tab.id === activeId;
          return (
            <NavLink
              key={tab.id}
              to={tab.to}
              role="tab"
              id={`account-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`account-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={cn(
                "-mb-px border-b-2 px-4 py-2 text-sm font-semibold transition-colors",
                selected
                  ? "border-medicore-teal text-medicore-teal"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {tab.label}
            </NavLink>
          );
        })}
      </div>
      <motion.div
        key={location.pathname}
        id={`account-panel-${activeId}`}
        role="tabpanel"
        aria-labelledby={`account-tab-${activeId}`}
        initial={reduceMotion ? false : { opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        <Outlet />
      </motion.div>
    </div>
  );
}
