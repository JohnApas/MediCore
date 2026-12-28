import { ArrowLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

type BackLinkProps = {
  to: string;
  label?: string;
};

/** Icon-only back button; `label` shows as a tooltip on hover or keyboard focus. */
export function BackLink({ to, label = "Back" }: BackLinkProps) {
  return (
    <div className="group relative inline-flex">
      <Button asChild size="icon" className="size-9 bg-[#111728] hover:bg-[#111728]/85">
        <Link to={to} aria-label={label}>
          <ArrowLeft aria-hidden />
        </Link>
      </Button>
      <span
        role="tooltip"
        className="pointer-events-none absolute left-1/2 top-full z-20 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-medicore-navy px-2 py-1 text-xs font-medium text-medicore-white opacity-0 shadow transition-opacity group-hover:opacity-100 group-has-[:focus-visible]:opacity-100"
      >
        {label}
      </span>
    </div>
  );
}
