import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BRAND } from "@/utilities/constants/brand";

type AuthPageLayoutProps = {
  children: ReactNode;
  /** Extra classes on the centered main column (e.g. more vertical padding for long forms). */
  mainClassName?: string;
};

export function AuthPageLayout({ children, mainClassName }: AuthPageLayoutProps) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden text-foreground">
      <div
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(165deg,color-mix(in_srgb,var(--color-medicore-teal)_24%,var(--color-medicore-white))_0%,color-mix(in_srgb,var(--color-medicore-cyan)_10%,var(--color-medicore-white))_38%,var(--color-medicore-white)_58%,color-mix(in_srgb,var(--color-medicore-blue)_12%,var(--color-medicore-white))_100%)]"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -left-28 top-0 h-[22rem] w-[22rem] rounded-full bg-medicore-teal/30 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute -right-20 bottom-0 h-[26rem] w-[26rem] rounded-full bg-medicore-cyan/25 blur-3xl"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute left-1/2 top-[18%] h-56 w-[32rem] -translate-x-1/2 rounded-full bg-medicore-blue/15 blur-3xl"
        aria-hidden
      />

      <header className="relative z-10 border-b border-medicore-navy/8 bg-medicore-white/40 px-6 py-5 backdrop-blur-sm">
        <Link
          to="/"
          className="mx-auto flex w-fit items-center gap-2.5 font-bold tracking-wide text-medicore-navy"
        >
          <img
            src={BRAND.logoSrc}
            alt=""
            className="size-10 rounded-lg object-cover shadow-sm"
            width={40}
            height={40}
          />
          <span>{BRAND.name}</span>
        </Link>
      </header>

      <main
        className={cn(
          "relative z-10 flex flex-1 items-center justify-center px-4 py-10",
          mainClassName,
        )}
      >
        {children}
      </main>

      <p className="relative z-10 pb-8 text-center text-sm font-medium text-medicore-navy/70">
        {BRAND.tagline}
      </p>
    </div>
  );
}