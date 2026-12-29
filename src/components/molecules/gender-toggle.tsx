import { Mars, Venus, type LucideIcon } from "lucide-react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { RequiredMark } from "@/components/atoms/required-mark";
import { cn } from "@/lib/utils";
import { GENDERS, type Gender } from "@/utilities/constants/genders";

const GENDER_OPTION_STYLES: Record<Gender, { icon: LucideIcon; className: string }> = {
  male: {
    icon: Mars,
    className:
      "[&>svg]:text-medicore-blue hover:border-medicore-blue/70 hover:bg-medicore-blue/5 has-[:checked]:border-medicore-blue has-[:checked]:bg-medicore-blue has-[:checked]:hover:bg-medicore-blue/90 has-[:focus-visible]:ring-medicore-blue/40",
  },
  female: {
    icon: Venus,
    className:
      "[&>svg]:text-pink-500 hover:border-pink-500/70 hover:bg-pink-500/5 has-[:checked]:border-pink-500 has-[:checked]:bg-pink-500 has-[:checked]:hover:bg-pink-500/90 has-[:focus-visible]:ring-pink-500/40",
  },
};

/** Male / Female radio toggle used by account sign-up, patient registration, and demographics edits. */
export function GenderToggle({
  legend,
  registration,
  error,
  required = true,
}: {
  legend: string;
  registration: UseFormRegisterReturn;
  error?: string;
  required?: boolean;
}) {
  return (
    <fieldset className="space-y-2" aria-invalid={Boolean(error)}>
      <legend className="text-sm font-medium leading-none">
        {legend}
        {required && <RequiredMark />}
      </legend>
      <div className="flex gap-3">
        {GENDERS.map((g) => {
          const { icon: Icon, className } = GENDER_OPTION_STYLES[g.value];
          return (
            <label
              key={g.value}
              className={cn(
                "group flex h-10 flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-medicore-navy/25 bg-background px-3 text-sm font-medium text-medicore-navy shadow-xs transition-colors has-[:checked]:font-semibold has-[:checked]:text-medicore-white has-[:checked]:shadow-sm has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-offset-2",
                className,
              )}
            >
              <input type="radio" value={g.value} className="sr-only" {...registration} />
              <Icon className="size-4 transition-colors group-has-[:checked]:text-medicore-white" aria-hidden />
              {g.label}
            </label>
          );
        })}
      </div>
      {error && <p className="text-sm text-medicore-blue">{error}</p>}
    </fieldset>
  );
}
