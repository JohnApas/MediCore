import { useEffect } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUiStore } from "@/stores/ui-store";

export function AppToast() {
  const toast = useUiStore((s) => s.toast);
  const clearToast = useUiStore((s) => s.clearToast);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => clearToast(), toast.durationMs ?? 12000);
    return () => window.clearTimeout(timer);
  }, [toast, clearToast]);

  if (!toast) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 max-w-md rounded-lg border border-border bg-background p-4 shadow-lg"
      role="status"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-foreground">{toast.title}</p>
          {toast.message && (
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{toast.message}</p>
          )}
        </div>
        <Button type="button" variant="secondary" size="sm" className="shrink-0" onClick={clearToast}>
          <X className="size-4" aria-hidden />
          <span className="sr-only">Dismiss</span>
        </Button>
      </div>
    </div>
  );
}