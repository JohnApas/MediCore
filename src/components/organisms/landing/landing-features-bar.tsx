import {
  Calendar,
  ClipboardList,
  Network,
  Users,
  type LucideIcon,
} from "lucide-react";
import { motion } from "framer-motion";

type Feature = {
  title: string;
  description: string;
  icon: LucideIcon;
};

const features: Feature[] = [
  {
    title: "Clinical records",
    description: "Keep patient information organized",
    icon: ClipboardList,
  },
  {
    title: "Smart scheduling",
    description: "Coordinate visits and availability",
    icon: Calendar,
  },
  {
    title: "Patient management",
    description: "See every patient in context",
    icon: Users,
  },
  {
    title: "Care coordination",
    description: "Bring orders and results together",
    icon: Network,
  },
];

export function LandingFeaturesBar() {
  return (
    <section id="features" className="px-6 pb-14">
      <motion.div
        className="mx-auto grid max-w-[var(--max-width-page)] gap-8 rounded-lg border border-border bg-medicore-white p-8 shadow-[0_4px_24px_color-mix(in_srgb,var(--color-medicore-navy)_8%,transparent)] md:grid-cols-2 lg:grid-cols-4"
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 0.4 }}
      >
        {features.map((item) => (
          <article key={item.title} className="flex gap-4">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-md bg-[color-mix(in_srgb,var(--color-medicore-teal)_12%,white)] text-medicore-teal">
              <item.icon className="size-[22px]" />
            </span>
            <div>
              <h2 className="mb-1 text-[0.9375rem] font-bold text-medicore-navy">
                {item.title}
              </h2>
              <p className="text-[0.8125rem] leading-snug text-muted-foreground">
                {item.description}
              </p>
            </div>
          </article>
        ))}
      </motion.div>
    </section>
  );
}