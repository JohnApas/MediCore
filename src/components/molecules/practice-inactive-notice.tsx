import { cn } from "@/lib/utils";

const MESSAGES = {
  inactive:
    "This practice is inactive. You can still view records, but you can't make changes until a doctor reactivates it.",
  suspended:
    "Your access to this practice is suspended. You can't view or work with its patients until a doctor reactivates you.",
} as const;

export function PracticeInactiveNotice({
  reason = "inactive",
  className,
}: {
  reason?: keyof typeof MESSAGES;
  className?: string;
}) {
  return (
    <p
      role="status"
      className={cn(
        "rounded-md border border-medicore-red/40 bg-medicore-red/10 px-4 py-3 text-sm text-medicore-red",
        className,
      )}
    >
      {MESSAGES[reason]}
    </p>
  );
}
