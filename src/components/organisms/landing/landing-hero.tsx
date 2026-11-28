import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Eyebrow } from "@/components/atoms/eyebrow";
import { Button } from "@/components/ui/button";
import { DashboardMockup } from "@/components/organisms/landing/dashboard-mockup";

const teamAvatars = ["MD", "RN", "CL"] as const;
const avatarStyles = [
  "bg-medicore-teal",
  "bg-medicore-blue",
  "bg-medicore-cyan",
] as const;

export function LandingHero() {
  return (
    <section id="platform" className="px-6 pb-16 pt-12">
      <div className="mx-auto grid max-w-[var(--max-width-page)] items-center gap-12 lg:grid-cols-2">
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45 }}
        >
          <Eyebrow>THE MODERN CLINIC PLATFORM</Eyebrow>
          <h1 className="mb-5 text-4xl font-bold leading-tight text-medicore-navy md:text-5xl">
            Healthcare,
            <br />
            <span className="text-medicore-teal">intelligently connected.</span>
          </h1>
          <p className="mb-7 max-w-lg text-[1.0625rem] leading-relaxed text-muted-foreground">
            A complete clinic management platform designed around how care teams actually work —
            patient records, appointments, and day-to-day workflows in one connected experience.
          </p>
          <div className="mb-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href="#features">
                Explore the platform
                <ArrowRight />
              </a>
            </Button>
            <Button variant="ghost" asChild size="lg">
              <a href="#why">
                Discover features
                <ArrowRight />
              </a>
            </Button>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex" aria-hidden>
              {teamAvatars.map((initials, i) => (
                <span
                  key={initials}
                  className={`flex size-9 items-center justify-center rounded-full border-2 border-medicore-white text-[0.65rem] font-bold text-medicore-white ${avatarStyles[i]} ${i > 0 ? "-ml-2" : ""}`}
                >
                  {initials}
                </span>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Designed around the needs of modern clinics
            </p>
          </div>
        </motion.div>
        <DashboardMockup />
      </div>
    </section>
  );
}