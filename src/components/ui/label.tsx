import { RequiredMark } from "@/components/atoms/required-mark";
import { cn } from "@/lib/utils";
import type { ComponentProps } from "react";

export function Label({
  className,
  required,
  children,
  ...props
}: ComponentProps<"label"> & { required?: boolean }) {
  return (
    <label
      className={cn("text-sm font-medium text-foreground", className)}
      {...props}
    >
      {children}
      {required && <RequiredMark />}
    </label>
  );
}
