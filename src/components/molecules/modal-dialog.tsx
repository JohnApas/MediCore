import { useEffect, useId, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ModalDialogProps = {
  title: string;
  description?: ReactNode;
  /** Called on backdrop click or Escape; ignored while `dismissible` is false. */
  onClose: () => void;
  dismissible?: boolean;
  size?: "md" | "lg" | "xl";
  showCloseButton?: boolean;
  children: ReactNode;
};

/** Mount only while open so forms inside start fresh each time. */
export function ModalDialog({
  title,
  description,
  onClose,
  dismissible = true,
  size = "md",
  showCloseButton = false,
  children,
}: ModalDialogProps) {
  const titleId = useId();

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && dismissible) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, dismissible]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-medicore-navy/40 p-4"
      role="presentation"
      onClick={() => dismissible && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "max-h-[calc(100vh-2rem)] w-full overflow-y-auto rounded-lg border border-border bg-background p-6 shadow",
          size === "xl" ? "max-w-4xl" : size === "lg" ? "max-w-2xl" : "max-w-md",
        )}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-medicore-navy">
            {title}
          </h2>
          {showCloseButton && (
            <button
              type="button"
              className="cursor-pointer rounded-md p-1 text-medicore-navy hover:bg-accent"
              aria-label="Close"
              onClick={onClose}
              disabled={!dismissible}
            >
              <X className="size-5" aria-hidden />
            </button>
          )}
        </div>
        {description && <div className="mt-2 text-sm text-muted-foreground">{description}</div>}
        <div className="mt-4">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function ModalActions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex justify-end gap-2">{children}</div>;
}

export function ModalCancelButton({ onClick, disabled = false }: { onClick: () => void; disabled?: boolean }) {
  return (
    <Button type="button" className="bg-medicore-navy hover:bg-medicore-navy/85" onClick={onClick} disabled={disabled}>
      Cancel
    </Button>
  );
}
