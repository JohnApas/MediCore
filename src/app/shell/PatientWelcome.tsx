import { motion, useReducedMotion } from "framer-motion";
import { HeartPulse } from "lucide-react";
import { BRAND } from "@/utilities/constants/brand";

type PatientWelcomeProps = {
  displayName: string;
};

export function PatientWelcome({ displayName }: PatientWelcomeProps) {
  const reduceMotion = useReducedMotion();

  return (
    <div className="flex min-h-[calc(100vh-7rem)] items-center justify-center md:min-h-[calc(100vh-8rem)]">
      <motion.section
        initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-medicore-teal/20 bg-medicore-white px-6 py-14 text-center shadow-xl shadow-medicore-navy/5 sm:px-12"
        aria-labelledby="patient-welcome-heading"
      >
        <div
          className="pointer-events-none absolute -left-24 -top-24 size-64 rounded-full bg-medicore-teal/20 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute -bottom-28 -right-20 size-72 rounded-full bg-medicore-cyan/20 blur-3xl"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute left-1/2 top-1/3 h-40 w-80 -translate-x-1/2 rounded-full bg-medicore-blue/10 blur-3xl"
          aria-hidden
        />

        <div className="relative flex flex-col items-center">
          <div className="relative mb-8">
            <img
              src={BRAND.logoSrc}
              alt=""
              width={72}
              height={72}
              className="size-18 rounded-2xl object-cover shadow-lg ring-4 ring-medicore-white"
            />
            <span className="absolute -bottom-2 -right-2 flex size-8 items-center justify-center rounded-full bg-medicore-teal text-medicore-white shadow-md">
              <HeartPulse className="size-4" aria-hidden />
            </span>
          </div>

          <h1 id="patient-welcome-heading" className="flex flex-col gap-2">
            <span className="text-sm font-semibold tracking-[0.35em] text-medicore-teal">WELCOME</span>
            <span className="bg-linear-to-r from-medicore-teal via-medicore-cyan to-medicore-blue bg-clip-text text-4xl font-bold leading-tight tracking-tight text-transparent sm:text-5xl">
              {displayName.toUpperCase()}
            </span>
          </h1>

          <p className="mt-6 max-w-md text-base leading-relaxed text-muted-foreground">
            We&apos;re glad you&apos;re here. Your health journey with Medicore starts now.
          </p>

          <p className="mt-8 text-sm font-medium text-medicore-navy/70">{BRAND.tagline}</p>
        </div>
      </motion.section>
    </div>
  );
}
